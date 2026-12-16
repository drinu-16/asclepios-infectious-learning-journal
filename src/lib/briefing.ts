import type { SpotlightContent } from "./mentor-schemas";

/** The briefing is planned to this length: narration runs at roughly this pace. */
export const TARGET_MINUTES = 20;
export const WORDS_PER_MINUTE = 140;

export interface BriefingItem {
  source: string;
  region: string;
  kind: string;
  title: string;
  summary: string;
  published_at: string;
}

export interface PlannedSegment {
  title: string;
  material: string;
  target_words: number;
}

export interface BriefingSegment {
  id: string;
  position: number;
  title: string;
  script: string | null;
  duration_seconds: number | null;
  audioUrl: string | null;
}

export interface BriefingState {
  id: string;
  date: string;
  status: "preparing" | "ready" | "failed";
  error: string | null;
  segments: BriefingSegment[];
}

const WEEK_MS = 7 * 86_400_000;

function line(i: BriefingItem): string {
  const day = new Date(i.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `- [${i.source}; ${i.region}; ${day}] ${i.title}${i.summary ? ` — ${i.summary.slice(0, 400)}` : ""}`;
}

/**
 * Lays out the day's episode from what Today, News and Outbreak watch show, plus the topic spotlight.
 * Sections with nothing to report are dropped and their time is shared among the rest, so the
 * episode still runs to about TARGET_MINUTES.
 */
export function planSegments(all: BriefingItem[], spotlight: { topic: string; content: SpotlightContent }, now: Date): PlannedSegment[] {
  const sorted = [...all].sort((a, b) => b.published_at.localeCompare(a.published_at));
  const recent = sorted.filter((i) => now.getTime() - Date.parse(i.published_at) <= WEEK_MS);
  const items = recent.length >= 6 ? recent : sorted.slice(0, 30);

  const pick = (test: (i: BriefingItem) => boolean, max = 8) => items.filter(test).slice(0, max);
  const research = pick((i) => i.kind === "research", 14);
  const half = Math.ceil(research.length / 2);
  const c = spotlight.content;

  const draft: { title: string; items?: BriefingItem[]; text?: string; weight: number }[] = [
    { title: "Welcome and today's headlines", items: pick((i) => i.kind !== "outbreak", 6), weight: 220 },
    { title: "Public health news: United Kingdom", items: pick((i) => i.kind === "news" && i.region === "UK"), weight: 280 },
    { title: "Public health news: Europe and worldwide", items: pick((i) => i.kind === "news" && (i.region === "Europe" || i.region === "Global")), weight: 260 },
    { title: "Public health news: United States", items: pick((i) => i.kind === "news" && i.region === "USA"), weight: 240 },
    { title: "From the journals, part one", items: research.slice(0, half), weight: 290 },
    { title: "From the journals, part two", items: research.length > 1 ? research.slice(half) : [], weight: 280 },
    { title: "Outbreak watch: United Kingdom and Europe", items: pick((i) => i.kind === "outbreak" && (i.region === "UK" || i.region === "Europe")), weight: 280 },
    { title: "Outbreak watch: United States and worldwide", items: pick((i) => i.kind === "outbreak" && (i.region === "USA" || i.region === "Global")), weight: 270 },
    {
      title: `Topic spotlight: ${spotlight.topic}`,
      text: `Topic: ${spotlight.topic}\nOverview: ${c.overview}\nClinical features: ${c.clinical_features}\nInvestigation: ${c.investigation}`,
      weight: 280,
    },
    {
      title: "Spotlight: management and how practice differs",
      text: `Topic: ${spotlight.topic}\nManagement: ${c.management}\nUK practice: ${c.uk_practice}\nEuropean practice: ${c.europe_practice}\nUS practice: ${c.usa_practice}\nPitfalls: ${c.pitfalls.join("; ")}`,
      weight: 250,
    },
    { title: "Take-home points and sign-off", text: `Spotlight key points: ${c.key_points.join("; ")}`, weight: 150 },
  ];

  const kept = draft.filter((d) => d.text !== undefined || (d.items?.length ?? 0) > 0);
  const totalWeight = kept.reduce((n, d) => n + d.weight, 0);
  const totalWords = TARGET_MINUTES * WORDS_PER_MINUTE;
  return kept.map((d) => ({
    title: d.title,
    material: d.text ?? (d.items ?? []).map(line).join("\n"),
    target_words: Math.round((d.weight / totalWeight) * totalWords),
  }));
}
