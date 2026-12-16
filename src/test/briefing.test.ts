import { describe, expect, it } from "vitest";
import { planSegments, WORDS_PER_MINUTE, type BriefingItem } from "@/lib/briefing";

const content = { overview: "o", clinical_features: "c", investigation: "i", management: "m", uk_practice: "uk", europe_practice: "eu", usa_practice: "us", key_points: ["k"], pitfalls: ["p"], further_reading: [] };
const now = new Date("2026-12-16T08:00:00Z");
const item = (kind: string, region: string, n: number): BriefingItem => ({ source: "S", region, kind, title: `${kind} ${region} ${n}`, summary: "", published_at: "2026-12-15T08:00:00Z" });
const minutes = (plan: { target_words: number }[]) => plan.reduce((n, p) => n + p.target_words, 0) / WORDS_PER_MINUTE;

describe("Daily audio briefing plan", () => {
  it("runs to about 20 minutes and covers headlines, news, outbreak watch and the spotlight", () => {
    const items = ["UK", "Europe", "USA", "Global"].flatMap((r) => ["news", "research", "outbreak"].flatMap((k) => [item(k, r, 1), item(k, r, 2)]));
    const plan = planSegments(items, { topic: "Malaria", content }, now);
    expect(minutes(plan)).toBeGreaterThan(19.5);
    expect(minutes(plan)).toBeLessThan(20.5);
    const titles = plan.map((p) => p.title).join(" | ");
    for (const part of ["headlines", "Public health news", "Outbreak watch", "Topic spotlight: Malaria"]) expect(titles).toContain(part);
  });

  it("still runs to about 20 minutes on a quiet day, dropping empty sections", () => {
    const plan = planSegments([item("research", "UK", 1)], { topic: "Malaria", content }, now);
    expect(plan.some((p) => p.title.startsWith("Outbreak watch"))).toBe(false);
    expect(minutes(plan)).toBeGreaterThan(19.5);
    expect(minutes(plan)).toBeLessThan(20.5);
  });
});
