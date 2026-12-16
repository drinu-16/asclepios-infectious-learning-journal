import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { practiceQuestions } from "./mentor.server";
import type { IssuedQuestion, MentorResult } from "./mentor-schemas";

export async function issueQuestions(topic: string, focus: string, userId: string): Promise<MentorResult<IssuedQuestion[]>> {
  const result = await practiceQuestions(topic, focus);
  if (!result.ok) return result;
  const rows = result.data.map((question) => ({ id: crypto.randomUUID(), user_id: userId, topic, question }));
  const saved = await supabaseAdmin.from("practice_question_keys").insert(rows);
  if (saved.error) return { ok: false, error: "The questions could not be saved. Please try again." };
  // Never reveal the answer key or explanation until the first answer is saved.
  return { ok: true, data: rows.map(({ id, question }) => ({ id, stem: question.stem, options: question.options })) };
}