import { z } from "zod";

export const spotlightContentSchema = z.object({
  overview: z.string(),
  clinical_features: z.string(),
  investigation: z.string(),
  management: z.string(),
  uk_practice: z.string(),
  europe_practice: z.string(),
  usa_practice: z.string(),
  key_points: z.array(z.string()),
  pitfalls: z.array(z.string()),
  further_reading: z.array(z.string()),
});
export type SpotlightContent = z.infer<typeof spotlightContentSchema>;

export interface Spotlight {
  id: string;
  spotlight_date: string | null;
  topic: string;
  content: SpotlightContent;
  created_at: string;
}

export const questionSchema = z.object({
  stem: z.string(),
  options: z.array(z.string()).min(2),
  answer_index: z.number().int().min(0),
  explanation: z.string(),
  reference: z.string(),
});
export const questionSetSchema = z.object({ questions: z.array(questionSchema).min(1) });
export type PracticeQuestion = z.infer<typeof questionSchema>;

export interface IssuedQuestion {
  id: string;
  stem: string;
  options: string[];
}

export const submitAnswerSchema = z.object({
  questionId: z.uuid(),
  selectedIndex: z.number().int().min(0).max(4),
}).strict();

export const answerResultSchema = z.object({
  selected_index: z.number().int().min(0),
  is_correct: z.boolean(),
  answer_index: z.number().int().min(0),
  explanation: z.string(),
  reference: z.string(),
});
export type AnswerResult = z.infer<typeof answerResultSchema>;

export type MentorResult<T> = { ok: true; data: T } | { ok: false; error: string };
