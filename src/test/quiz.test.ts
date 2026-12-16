import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitAnswerSchema } from "@/lib/mentor-schemas";

const mocks = vi.hoisted(() => ({ generate: vi.fn(), insert: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/mentor.server", () => ({ practiceQuestions: mocks.generate }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { issueQuestions } from "@/lib/quiz.server";

describe("Verified practice questions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.generate.mockResolvedValue({ ok: true, data: [{ stem: "Which treatment?", options: ["A", "B", "C", "D", "E"], answer_index: 2, explanation: "Why C is correct", reference: "UK guidance" }] });
  });

  it("saves the answer key for the authenticated owner without revealing it", async () => {
    const result = await issueQuestions("Infection", "", "owner-id");
    expect(mocks.from).toHaveBeenCalledWith("practice_question_keys");
    expect(mocks.insert).toHaveBeenCalledWith([expect.objectContaining({ user_id: "owner-id", topic: "Infection", question: expect.objectContaining({ answer_index: 2 }) })]);
    expect(result).toEqual({ ok: true, data: [{ id: expect.any(String), stem: "Which treatment?", options: ["A", "B", "C", "D", "E"] }] });
  });

  it("does not issue questions if the trusted key cannot be saved", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "private detail" } });
    expect(await issueQuestions("Infection", "", "owner-id")).toEqual({ ok: false, error: "The questions could not be saved. Please try again." });
  });

  it("rejects client-supplied correctness and question contents", () => {
    const input = { questionId: "00000000-0000-4000-8000-000000000001", selectedIndex: 0 };
    expect(submitAnswerSchema.safeParse(input).success).toBe(true);
    expect(submitAnswerSchema.safeParse({ ...input, is_correct: true }).success).toBe(false);
    expect(submitAnswerSchema.safeParse({ ...input, answer_index: 0 }).success).toBe(false);
    expect(submitAnswerSchema.safeParse({ ...input, selectedIndex: -1 }).success).toBe(false);
    expect(submitAnswerSchema.safeParse({ ...input, selectedIndex: 5 }).success).toBe(false);
  });
});