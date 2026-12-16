import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SOURCES, parseFeed, parsePubmed, parseWhoDon, toRows, type NewsRow, type Source } from "./feeds";

const STALE_MS = 6 * 60 * 60 * 1000;
const MIN_FORCE_MS = 10 * 60 * 1000;

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

async function ncbi(path: string, params: Record<string, string>): Promise<unknown> {
  const res = await fetch(`${EUTILS}/${path}?${new URLSearchParams({ ...params, retmode: "json", tool: "asclepios" })}`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`PubMed: HTTP ${res.status}`);
  return res.json();
}

async function fetchPubmed(source: Source, now: Date): Promise<NewsRow[]> {
  const search = (await ncbi("esearch.fcgi", { db: "pubmed", term: `"${source.url}"[jour]`, retmax: source.infectionOnly ? "120" : "30", sort: "date", datetype: "edat", reldate: "60" })) as {
    esearchresult?: { idlist?: string[] };
  };
  const ids = search.esearchresult?.idlist ?? [];
  if (ids.length === 0) return [];
  return toRows(source, parsePubmed(await ncbi("esummary.fcgi", { db: "pubmed", id: ids.join(",") })), now);
}

/** Is there a free, legal full text for this DOI? Checks PubMed's free-full-text flag, then PubMed Central. */
export async function findFreeCopy(doi: string): Promise<{ found: true; url: string; where: string } | { found: false }> {
  const search = (await ncbi("esearch.fcgi", { db: "pubmed", term: `"${doi}"[doi] AND free full text[sb]`, retmax: "1" })) as { esearchresult?: { idlist?: string[] } };
  if (!search.esearchresult?.idlist?.length) return { found: false };
  try {
    const res = await fetch(`https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/?format=json&tool=asclepios&ids=${encodeURIComponent(doi)}`, { signal: AbortSignal.timeout(15_000) });
    const pmcid = res.ok ? ((await res.json()) as { records?: { pmcid?: string }[] }).records?.[0]?.pmcid : undefined;
    if (pmcid) return { found: true, url: `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/`, where: "PubMed Central" };
  } catch (e) {
    console.error("[free-copy] PMC lookup failed", e);
  }
  return { found: true, url: `https://doi.org/${doi}`, where: "the journal's site" };
}

async function fetchSource(source: Source, now: Date): Promise<NewsRow[]> {
  if (source.format === "pubmed") return fetchPubmed(source, now);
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

  // PubMed allows three requests a second, so its journals are read one after another while the feeds load together.
  const pubmed = (async () => {
    const out: PromiseSettledResult<NewsRow[]>[] = [];
    for (const s of SOURCES.filter((x) => x.format === "pubmed")) {
      out.push(...(await Promise.allSettled([fetchSource(s, now)])));
      await new Promise((r) => setTimeout(r, 400));
    }
    return out;
  })();
  const feeds = Promise.allSettled(SOURCES.filter((x) => x.format !== "pubmed").map((s) => fetchSource(s, now)));
  const ordered = [...SOURCES.filter((x) => x.format === "pubmed"), ...SOURCES.filter((x) => x.format !== "pubmed")];
  const results = [...(await pubmed), ...(await feeds)];
  const rows: NewsRow[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    const name = ordered[i]?.name ?? "Unknown";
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
