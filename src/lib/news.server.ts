import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SOURCES, parseFeed, parseWhoDon, toRows, type NewsRow, type Source } from "./feeds";

const STALE_MS = 6 * 60 * 60 * 1000;
const MIN_FORCE_MS = 10 * 60 * 1000;

async function fetchSource(source: Source, now: Date): Promise<NewsRow[]> {
  const res = await fetch(source.url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; AsclepiosReader/1.0)",
      Accept: "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml, */*",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${source.name}: HTTP ${res.status}`);
  const items = source.format === "who-don" ? parseWhoDon(await res.json()) : parseFeed(await res.text());
  return toRows(source, items, now);
}

export interface RefreshResult {
  refreshed: boolean;
  lastChecked: string;
  failedSources: string[];
}

export async function refreshNewsIfStale(force: boolean): Promise<RefreshResult> {
  const now = new Date();
  const { data: state } = await supabaseAdmin.from("app_state").select("updated_at, value").eq("key", "news_refresh").maybeSingle();
  if (state) {
    const age = now.getTime() - Date.parse(state.updated_at);
    if (age < (force ? MIN_FORCE_MS : STALE_MS)) {
      const failed = (state.value as { failed?: string[] } | null)?.failed ?? [];
      return { refreshed: false, lastChecked: state.updated_at, failedSources: failed };
    }
  }

  const results = await Promise.allSettled(SOURCES.map((s) => fetchSource(s, now)));
  const rows: NewsRow[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    const name = SOURCES[i]?.name ?? "Unknown";
    if (r.status === "fulfilled") rows.push(...r.value);
    else {
      failed.push(name);
      console.error("[news] source failed:", r.reason);
    }
  });

  const byUrl = new Map(rows.map((r) => [r.url, r]));
  const unique = [...byUrl.values()];
  for (let i = 0; i < unique.length; i += 100) {
    const { error } = await supabaseAdmin
      .from("news_items")
      .upsert(unique.slice(i, i + 100).map((r) => ({ ...r, fetched_at: now.toISOString() })), { onConflict: "url" });
    if (error) throw new Error(`Saving news failed: ${error.message}`);
  }
  await supabaseAdmin.from("news_items").delete().lt("published_at", new Date(now.getTime() - 120 * 86_400_000).toISOString());
  await supabaseAdmin.from("app_state").upsert({ key: "news_refresh", value: { failed }, updated_at: now.toISOString() });

  return { refreshed: true, lastChecked: now.toISOString(), failedSources: failed };
}
