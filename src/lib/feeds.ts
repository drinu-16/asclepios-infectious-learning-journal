// Approved sources and the pure rules for turning their feeds into news items.

export type Region = "UK" | "Europe" | "USA" | "Global";
export type SourceType = "journal" | "agency";
export type Kind = "research" | "news" | "outbreak";

export interface Source {
  name: string;
  type: SourceType;
  region: Region;
  url: string;
  format: "xml" | "who-don" | "pubmed";
  /** General feeds only keep infection-related items. */
  infectionOnly: boolean;
  /** Feeds that are always outbreak reporting. */
  alwaysOutbreak?: boolean;
}

export const SOURCES: Source[] = [
  // The Lancet's own feeds refuse requests from the hosted app, so its journals are read through PubMed (url = journal name).
  { name: "The Lancet Infectious Diseases", type: "journal", region: "UK", url: "Lancet Infect Dis", format: "pubmed", infectionOnly: false },
  { name: "The Lancet Microbe", type: "journal", region: "UK", url: "Lancet Microbe", format: "pubmed", infectionOnly: false },
  { name: "The Lancet", type: "journal", region: "UK", url: "Lancet", format: "pubmed", infectionOnly: true },
  { name: "Clinical Infectious Diseases", type: "journal", region: "USA", url: "Clin Infect Dis", format: "pubmed", infectionOnly: false },
  { name: "The BMJ", type: "journal", region: "UK", url: "https://www.bmj.com/rss/recent.xml", format: "xml", infectionOnly: true },
  { name: "NEJM", type: "journal", region: "USA", url: "https://onesearch-rss.nejm.org/api/specialty/rss?context=nejm&specialty=infectious-disease", format: "xml", infectionOnly: false },
  { name: "JAMA", type: "journal", region: "USA", url: "https://jamanetwork.com/rss/site_3/67.xml", format: "xml", infectionOnly: true },
  { name: "Emerging Infectious Diseases", type: "journal", region: "USA", url: "https://wwwnc.cdc.gov/eid/rss/ahead-of-print.xml", format: "xml", infectionOnly: false },
  { name: "CDC MMWR", type: "agency", region: "USA", url: "https://tools.cdc.gov/api/v2/resources/media/342778.rss", format: "xml", infectionOnly: true },
  { name: "UKHSA", type: "agency", region: "UK", url: "https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=uk-health-security-agency", format: "xml", infectionOnly: true },
  { name: "ECDC", type: "agency", region: "Europe", url: "https://www.ecdc.europa.eu/en/taxonomy/term/1307/feed", format: "xml", infectionOnly: false },
  { name: "ECDC Threats Report", type: "agency", region: "Europe", url: "https://www.ecdc.europa.eu/en/taxonomy/term/1505/feed", format: "xml", infectionOnly: false, alwaysOutbreak: true },
  { name: "ECDC Epidemiological Update", type: "agency", region: "Europe", url: "https://www.ecdc.europa.eu/en/taxonomy/term/1310/feed", format: "xml", infectionOnly: false, alwaysOutbreak: true },
  { name: "WHO Disease Outbreak News", type: "agency", region: "Global", url: "https://www.who.int/api/news/diseaseoutbreaknews?$top=20&$orderby=PublicationDate%20desc&$select=Title,UrlName,PublicationDate,Summary", format: "who-don", infectionOnly: false, alwaysOutbreak: true },
  { name: "WHO", type: "agency", region: "Global", url: "https://www.who.int/rss-feeds/news-english.xml", format: "xml", infectionOnly: true },
];

export interface ParsedItem {
  title: string;
  url: string;
  summary: string;
  publishedAt: string | null;
  doi: string | null;
}

export interface NewsRow {
  source: string;
  source_type: SourceType;
  region: Region;
  kind: Kind;
  title: string;
  url: string;
  summary: string;
  published_at: string;
  doi: string | null;
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e.startsWith("#x") || e.startsWith("#X")) return String.fromCodePoint(parseInt(e.slice(2), 16) || 32);
    if (e.startsWith("#")) return String.fromCodePoint(parseInt(e.slice(1), 10) || 32);
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function cleanText(raw: string, max = 420): string {
  let s = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  s = decodeEntities(s).replace(/<[^>]+>/g, " ");
  s = decodeEntities(s).replace(/\{pound\}/g, "£").replace(/\s+/g, " ").trim();
  if (s.length > max) s = s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return s;
}

function tag(block: string, names: string[]): string {
  for (const n of names) {
    const m = new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, "i").exec(block);
    if (m?.[1]?.trim()) return m[1];
  }
  return "";
}

function linkOf(block: string): string {
  const text = tag(block, ["link"]);
  if (text) return cleanText(text, 2000);
  const alt = /<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(block) ?? /<link\b[^>]*href=["']([^"']+)["']/i.exec(block);
  return alt?.[1] ? decodeEntities(alt[1]) : "";
}

export function normaliseUrl(url: string): string {
  let u = url.trim().replace(/^http:\/\//i, "https://");
  u = u.replace(/[?&]rss=[^&#]*/i, "").replace(/\?$/, "");
  return u;
}

function parseDate(raw: string): string | null {
  const s = cleanText(raw, 80);
  if (!s) return null;
  let t = Date.parse(s);
  if (Number.isNaN(t)) t = Date.parse(s.slice(0, 10));
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export function extractDoi(...candidates: string[]): string | null {
  for (const c of candidates) {
    const m = /10\.\d{4,9}\/[^\s"<>?#]+/.exec(decodeEntities(c));
    if (m) return m[0].replace(/[.,;]+$/, "");
  }
  return null;
}

/** Parses RSS 2.0, RSS 1.0 (RDF) and Atom. */
export function parseFeed(xml: string): ParsedItem[] {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  const out: ParsedItem[] = [];
  for (const b of blocks) {
    const title = cleanText(tag(b, ["title"]), 300);
    const url = normaliseUrl(linkOf(b));
    if (!title || !/^https:\/\//.test(url)) continue;
    out.push({
      title,
      url,
      summary: cleanText(tag(b, ["description", "summary", "content:encoded", "content"])),
      publishedAt: parseDate(tag(b, ["pubDate", "dc:date", "published", "updated", "prism:publicationDate"])),
      doi: extractDoi(tag(b, ["prism:doi"]), tag(b, ["dc:identifier"]), url),
    });
  }
  return out;
}

export function parseWhoDon(json: unknown): ParsedItem[] {
  const value = (json as { value?: unknown } | null)?.value;
  if (!Array.isArray(value)) return [];
  const out: ParsedItem[] = [];
  for (const v of value as Record<string, unknown>[]) {
    const title = typeof v["Title"] === "string" ? cleanText(v["Title"], 300) : "";
    const slug = typeof v["UrlName"] === "string" ? v["UrlName"] : "";
    if (!title || !slug) continue;
    out.push({
      title,
      url: `https://www.who.int/emergencies/disease-outbreak-news/item/${slug}`,
      summary: typeof v["Summary"] === "string" ? cleanText(v["Summary"]) : "",
      publishedAt: typeof v["PublicationDate"] === "string" ? parseDate(v["PublicationDate"]) : null,
      doi: null,
    });
  }
  return out;
}

/** Reads a PubMed summary response (titles, authors, dates and DOIs; PubMed summaries carry no abstract). */
export function parsePubmed(json: unknown): ParsedItem[] {
  const result = (json as { result?: Record<string, unknown> } | null)?.result;
  const uids = result?.["uids"];
  if (!result || !Array.isArray(uids)) return [];
  const out: ParsedItem[] = [];
  for (const uid of uids as string[]) {
    const r = result[uid] as Record<string, unknown> | undefined;
    const title = typeof r?.["title"] === "string" ? cleanText(r["title"], 300).replace(/\.$/, "") : "";
    if (!r || !title) continue;
    const ids = Array.isArray(r["articleids"]) ? (r["articleids"] as { idtype?: string; value?: string }[]) : [];
    const doi = ids.find((i) => i.idtype === "doi")?.value ?? null;
    const authors = Array.isArray(r["authors"]) ? (r["authors"] as { name?: string }[]).map((a) => a.name ?? "").filter(Boolean) : [];
    const types = Array.isArray(r["pubtype"]) ? (r["pubtype"] as string[]).filter((t) => t !== "Journal Article") : [];
    const byline = authors.length > 2 ? `${authors[0]} et al.` : authors.join(" and ");
    const date = typeof r["sortpubdate"] === "string" ? r["sortpubdate"].slice(0, 10).replace(/\//g, "-") : "";
    out.push({
      title,
      url: doi ? `https://doi.org/${doi}` : `https://pubmed.ncbi.nlm.nih.gov/${uid}/`,
      summary: [byline, types.join(", ")].filter(Boolean).join(" · "),
      publishedAt: parseDate(date),
      doi,
    });
  }
  return out;
}

const INFECTION_RE =
  /infect|sepsis|septic|antimicrob|antibiotic|antiviral|antifungal|antiretroviral|vaccin|immunis|immuniz|\bvirus|viral|bacter|fungal|parasit|pathogen|outbreak|epidemic|pandemic|\bHIV\b|\bAIDS\b|tubercul|\bTB\b|malaria|hepatitis|influenza|\bflu\b|covid|sars-cov|mpox|measles|pertussis|whooping|cholera|ebola|marburg|dengue|zika|chikungunya|polio|mening|pneumonia|endocarditis|osteomyelitis|cellulitis|clostridi|c\. ?diff|MRSA|staphyl|streptoc|e\. ?coli|salmonell|shigell|campylobacter|legionell|listeri|candida|aspergill|syphilis|gonorrh|chlamydia|\bSTIs?\b|\bRSV\b|norovirus|rabies|typhoid|plague|anthrax|\blyme\b|tick-?borne|drug-resistan|\bAMR\b|H5N1|avian|diphtheria|mumps|rubella|scabies|zoono|microbio|hantavirus|cryptosporid|respiratory virus|winter virus/i;

const OUTBREAK_RE =
  /outbreak|cluster|epidemic|pandemic|health alert|confirmed cases?|cases? (?:reported|detected|confirmed|identified|rise|rising|increase)|threats? report|epidemiological update|public health emergency|surveillance|H5N1|avian influenza|rapid risk assessment/i;

export function isInfectionRelated(title: string, summary: string): boolean {
  return INFECTION_RE.test(`${title} ${summary}`);
}

export function classify(source: Source, title: string, summary: string): Kind {
  if (source.alwaysOutbreak) return "outbreak";
  if (source.type === "journal") return "research";
  return OUTBREAK_RE.test(`${title} ${summary}`) ? "outbreak" : "news";
}

/** Applies the source rules: recent items only, infection filter, newest first, capped per source. */
export function toRows(source: Source, items: ParsedItem[], now: Date, maxAgeDays = 60, cap = 25): NewsRow[] {
  const cutoff = now.getTime() - maxAgeDays * 86_400_000;
  const rows: NewsRow[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    let published = it.publishedAt ?? now.toISOString();
    // Journals date articles by issue, which can be a few weeks ahead: show those as new today.
    if (Date.parse(published) > now.getTime()) published = now.toISOString();
    if (Date.parse(published) < cutoff) continue;
    if (source.infectionOnly && !isInfectionRelated(it.title, it.summary)) continue;
    if (seen.has(it.url)) continue;
    seen.add(it.url);
    rows.push({
      source: source.name,
      source_type: source.type,
      region: source.region,
      kind: classify(source, it.title, it.summary),
      title: it.title,
      url: it.url,
      summary: it.summary,
      published_at: published,
      doi: it.doi,
    });
  }
  rows.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  return rows.slice(0, cap);
}
