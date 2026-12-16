import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { customSpotlight, dailySpotlight, mentorAnswer, practiceQuestions } from "./mentor.server";
import type { MentorResult } from "./mentor-schemas";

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
  .handler(async ({ data }) => practiceQuestions(data.topic, data.focus));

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
