import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@lovable.dev/ai-gateway", () => ({ GatewayError: class extends Error {}, PaymentRequiredError: class extends Error {}, RateLimitError: class extends Error {}, streamResponse: vi.fn() }));
import { dailySpotlight } from "@/lib/mentor.server";

describe("Daily spotlight privacy", () => {
  it("reads only shared daily content, never a personally requested row", async () => {
    const content = { overview: "Daily teaching", clinical_features: "", investigation: "", management: "", uk_practice: "", europe_practice: "", usa_practice: "", key_points: [], pitfalls: [], further_reading: [] };
    const row = { id: "daily-id", spotlight_date: new Date().toISOString().slice(0, 10), topic: "Daily topic", content, created_at: "2026-12-16T00:00:00Z" };
    mocks.from.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ is: mocks.is });
    mocks.is.mockReturnValue({ maybeSingle: mocks.maybeSingle });
    mocks.maybeSingle.mockResolvedValue({ data: row });
    expect(await dailySpotlight()).toEqual({ ok: true, data: row });
    expect(mocks.eq).toHaveBeenCalledWith("spotlight_date", row.spotlight_date);
    expect(mocks.is).toHaveBeenCalledWith("requested_by", null);
  });
});