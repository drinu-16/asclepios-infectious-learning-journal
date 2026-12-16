import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { spotlightTopicForDay } from "./curriculum";
import {
  questionSetSchema,
  spotlightContentSchema,
  type MentorResult,
  type PracticeQuestion,
  type Spotlight,
  type SpotlightContent,
} from "./mentor-schemas";

export const MENTOR = `You are a consultant in infectious diseases acting as mentor to a doctor in UK higher specialty training in infectious diseases.
Ground everything in current, reputable guidance and evidence: UK (NICE, UKHSA, BHIVA, BASHH, BSAC, British Infection Association), European (ESCMID, ECDC, EACS) and US (IDSA, CDC, DHHS), plus landmark trials in journals such as NEJM, The Lancet, The Lancet Infectious Diseases, BMJ, JAMA and Clinical Infectious Diseases.
Lead with UK practice, then say clearly where European and US practice differ.
Name the guideline or trial you rely on. Never invent a citation, a URL, a dose or a statistic; if you are not sure, say so and say what to check.
Write at registrar level: precise, practical, no padding. Use British spelling.
This is education for a clinician, not advice about an individual patient.`;

export function friendlyError(e: unknown): string {
  if (e instanceof PaymentRequiredError) return "The AI allowance for this workspace has run out. Add credits and try again.";
  if (e instanceof RateLimitError) return "The mentor is busy right now. Please try again in a minute.";
  if (e instanceof GatewayError) {
    console.error("[mentor] gateway error", JSON.stringify(e.toJSON()));
    return "The mentor could not answer just now. Please try again.";
  }
  console.error("[mentor] error", e);
  return "Something went wrong preparing this. Please try again.";
}

async function mentorText(input: string): Promise<string> {
  const stream = await streamResponse({ model: "openai/gpt-6-astra", instructions: MENTOR, input });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") text += ev.delta;
  }
  return text.trim();
}

async function mentorJson(input: string, name: string, schema: Record<string, unknown>): Promise<unknown> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions: MENTOR,
    input,
    text: { format: { type: "json_schema", name, schema, strict: true } },
  });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") text += ev.delta;
  }
  return JSON.parse(text);
}

const str = { type: "string" };
const strList = { type: "array", items: str };

const SPOTLIGHT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["overview", "clinical_features", "investigation", "management", "uk_practice", "europe_practice", "usa_practice", "key_points", "pitfalls", "further_reading"],
  properties: {
    overview: str,
    clinical_features: str,
    investigation: str,
    management: str,
    uk_practice: str,
    europe_practice: str,
    usa_practice: str,
    key_points: strList,
    pitfalls: strList,
    further_reading: strList,
  },
};

const QUESTIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["stem", "options", "answer_index", "explanation", "reference"],
        properties: { stem: str, options: strList, answer_index: { type: "integer" }, explanation: str, reference: str },
      },
    },
  },
};

async function writeSpotlight(topic: string): Promise<SpotlightContent> {
  const raw = await mentorJson(
    `Write a topic spotlight on: ${topic}.
Each prose field is 80-160 words of plain text (no markdown).
- overview: why it matters, epidemiology, microbiology.
- clinical_features: presentation and who is at risk.
- investigation: the work-up a registrar should order and how to interpret it.
- management: antimicrobial choice, duration, source control, follow-up.
- uk_practice / europe_practice / usa_practice: what the main guidance in each says, naming the body, and how they differ.
- key_points: 5 short take-home points.
- pitfalls: 3-4 common errors.
- further_reading: 4-6 named guidelines or landmark papers (body or journal, title, year if you are sure of it). No URLs.`,
    "topic_spotlight",
    SPOTLIGHT_SCHEMA,
  );
  return spotlightContentSchema.parse(raw);
}

function toSpotlight(row: { id: string; spotlight_date: string | null; topic: string; content: unknown; created_at: string }): Spotlight {
  return { id: row.id, spotlight_date: row.spotlight_date, topic: row.topic, content: spotlightContentSchema.parse(row.content), created_at: row.created_at };
}

const COLS = "id, spotlight_date, topic, content, created_at";

export async function dailySpotlight(): Promise<MentorResult<Spotlight>> {
  try {
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const existing = await supabaseAdmin.from("spotlights").select(COLS).eq("spotlight_date", date).is("requested_by", null).maybeSingle();
    if (existing.data) return { ok: true, data: toSpotlight(existing.data) };

    const topic = spotlightTopicForDay(Math.floor(now.getTime() / 86_400_000));
    const content = await writeSpotlight(topic);
    await supabaseAdmin.from("spotlights").upsert({ spotlight_date: date, topic, content }, { onConflict: "spotlight_date", ignoreDuplicates: true });
    const saved = await supabaseAdmin.from("spotlights").select(COLS).eq("spotlight_date", date).is("requested_by", null).single();
    if (saved.error) throw new Error(saved.error.message);
    return { ok: true, data: toSpotlight(saved.data) };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

export async function customSpotlight(topic: string, userId: string): Promise<MentorResult<Spotlight>> {
  try {
    const content = await writeSpotlight(topic);
    const saved = await supabaseAdmin.from("spotlights").insert({ topic, content, requested_by: userId }).select(COLS).single();
    if (saved.error) throw new Error(saved.error.message);
    return { ok: true, data: toSpotlight(saved.data) };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

export async function practiceQuestions(topic: string, focus: string): Promise<MentorResult<PracticeQuestion[]>> {
  try {
    const raw = await mentorJson(
      `Write 5 single-best-answer questions for a UK infectious diseases registrar on: ${topic}.${focus ? ` Focus on: ${focus}.` : ""}
Each has a clinical vignette stem (60-110 words) ending in one clear question, exactly 5 options, answer_index (0-4) for the single best answer, an explanation (70-130 words) saying why the answer is right and why the main distractors are wrong, and a reference naming the guideline or trial it rests on (no URL).
Vary the correct option's position. Test decisions, not trivia. Follow UK practice; mention in the explanation if European or US guidance differs.`,
      "practice_questions",
      QUESTIONS_SCHEMA,
    );
    const set = questionSetSchema.parse(raw);
    const valid = set.questions.filter((q) => q.answer_index < q.options.length);
    if (valid.length === 0) throw new Error("No valid questions returned");
    return { ok: true, data: valid };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

export async function mentorAnswer(question: string): Promise<MentorResult<string>> {
  try {
    const answer = await mentorText(
      `${question}\n\nAnswer in markdown, under 350 words: a direct answer first, then the reasoning, then "UK / Europe / USA" differences if any, then "Check" with the named guidance to read.`,
    );
    if (!answer) throw new Error("Empty answer");
    return { ok: true, data: answer };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}
