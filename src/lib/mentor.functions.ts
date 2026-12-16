import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { customSpotlight, dailySpotlight, mentorAnswer } from "./mentor.server";
import { answerResultSchema, submitAnswerSchema, type AnswerResult, type MentorResult } from "./mentor-schemas";

export const getDailySpotlight = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => dailySpotlight());

export const requestSpotlight = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ topic: z.string().trim().min(3).max(140) }).parse(d))
  .handler(async ({ data, context }) => customSpotlight(data.topic, context.userId));

export const generateQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ topic: z.string().trim().min(2).max(140), focus: z.string().trim().max(200).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    const { issueQuestions } = await import("./quiz.server");
    return issueQuestions(data.topic, data.focus, context.userId);
  });

export const submitAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => submitAnswerSchema.parse(d))
  .handler(async ({ data, context }): Promise<MentorResult<AnswerResult>> => {
    const result = await context.supabase.rpc("submit_practice_answer", {
      p_question_id: data.questionId,
      p_selected_index: data.selectedIndex,
    });
    if (result.error) return { ok: false, error: "Your answer could not be saved. Please try again." };
    const parsed = answerResultSchema.safeParse(result.data);
    if (!parsed.success) return { ok: false, error: "Your answer could not be checked. Please try again." };
    return { ok: true, data: parsed.data };
  });

export interface SavedAnswer {
  id: string;
  question: string;
  answer: string;
  created_at: string;
}

export const askMentor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ question: z.string().trim().min(5).max(1500) }).parse(d))
  .handler(async ({ data, context }): Promise<MentorResult<SavedAnswer>> => {
    const res = await mentorAnswer(data.question);
    if (!res.ok) return res;
    const saved = await context.supabase
      .from("mentor_answers")
      .insert({ question: data.question, answer: res.data, user_id: context.userId })
      .select("id, question, answer, created_at")
      .single();
    if (saved.error) return { ok: false, error: "The answer could not be saved. Please try again." };
    return { ok: true, data: saved.data };
  });
