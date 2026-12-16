import { describe, expect, it } from "vitest";
import { SOURCES, classify, isInfectionRelated, parseFeed, parseWhoDon, toRows, type Source } from "@/lib/feeds";
import { SPOTLIGHT_TOPICS, spotlightTopicForDay } from "@/lib/curriculum";

const now = new Date("2026-12-16T12:00:00Z");
const src = (name: string): Source => {
  const s = SOURCES.find((x) => x.name === name);
  if (!s) throw new Error(name);
  return s;
};

describe("approved sources", () => {
  it("only draws from the approved journals and agencies", () => {
    const hosts = SOURCES.map((s) => new URL(s.url).hostname.replace(/^(www|wwwnc|tools|onesearch-rss)\./, ""));
    const approved = ["thelancet.com", "bmj.com", "nejm.org", "jamanetwork.com", "cdc.gov", "gov.uk", "ecdc.europa.eu", "who.int"];
    for (const h of hosts) expect(approved).toContain(h);
  });

  it("covers UK, European, US and global practice", () => {
    expect(new Set(SOURCES.map((s) => s.region))).toEqual(new Set(["UK", "Europe", "USA", "Global"]));
  });
});

describe("feed parsing", () => {
  it("reads RSS items and strips tracking and markup", () => {
    const xml = `<rss><channel><items><x/></items><item><title><![CDATA[Azithromycin &amp; cholera]]></title><link>http://www.bmj.com/content/1.short?rss=1</link><description>&lt;p&gt;A trial.&lt;/p&gt;</description><pubDate>Tue, 15 Dec 2026 05:00:00 GMT</pubDate></item></channel></rss>`;
    expect(parseFeed(xml)).toEqual([
      { title: "Azithromycin & cholera", url: "https://www.bmj.com/content/1.short", summary: "A trial.", publishedAt: "2026-12-15T05:00:00.000Z" },
    ]);
  });

  it("reads Atom entries", () => {
    const xml = `<feed><entry><updated>2026-12-10T14:00:04+00:00</updated><link rel="alternate" type="text/html" href="https://www.gov.uk/government/news/x"/><title>Measles cases rise</title><summary type="html">Report.</summary></entry></feed>`;
    const [item] = parseFeed(xml);
    expect(item?.url).toBe("https://www.gov.uk/government/news/x");
    expect(item?.publishedAt).toBe("2026-12-10T14:00:04.000Z");
  });

  it("reads WHO Disease Outbreak News", () => {
    const items = parseWhoDon({ value: [{ Title: "Marburg virus disease – Ethiopia", UrlName: "2026-DON600", PublicationDate: "2026-12-01T10:00:00Z", Summary: "x" }] });
    expect(items[0]?.url).toBe("https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON600");
  });
});

describe("what gets shown", () => {
  it("keeps only infection-related items from general feeds", () => {
    expect(isInfectionRelated("Cannabis prescribing: UK patients are being given unproven products", "")).toBe(false);
    expect(isInfectionRelated("Record number of hepatitis B diagnoses in 2025", "")).toBe(true);
    const rows = toRows(src("The BMJ"), [
      { title: "Cannabis prescribing warning", url: "https://www.bmj.com/a", summary: "", publishedAt: "2026-12-15T00:00:00Z" },
      { title: "Measles outbreak in London schools", url: "https://www.bmj.com/b", summary: "", publishedAt: "2026-12-15T00:00:00Z" },
    ], now);
    expect(rows.map((r) => r.url)).toEqual(["https://www.bmj.com/b"]);
  });

  it("drops items older than 60 days and shows newest first", () => {
    const rows = toRows(src("NEJM"), [
      { title: "Old", url: "https://www.nejm.org/old", summary: "", publishedAt: "2019-03-21T00:00:00Z" },
      { title: "Earlier", url: "https://www.nejm.org/1", summary: "", publishedAt: "2026-12-01T00:00:00Z" },
      { title: "Latest", url: "https://www.nejm.org/2", summary: "", publishedAt: "2026-12-14T00:00:00Z" },
    ], now);
    expect(rows.map((r) => r.title)).toEqual(["Latest", "Earlier"]);
  });

  it("puts outbreak reporting on the outbreak watch", () => {
    expect(classify(src("WHO Disease Outbreak News"), "Anything", "")).toBe("outbreak");
    expect(classify(src("ECDC Threats Report"), "Communicable disease threats report, week 42", "")).toBe("outbreak");
    expect(classify(src("UKHSA"), "Measles outbreak declared in Birmingham", "")).toBe("outbreak");
    expect(classify(src("UKHSA"), "New vaccination programme announced", "")).toBe("news");
    expect(classify(src("NEJM"), "Outbreak of cholera: a trial", "")).toBe("research");
  });
});

describe("daily spotlight", () => {
  it("moves to a new topic each day and cycles through the list", () => {
    expect(spotlightTopicForDay(0)).toBe(SPOTLIGHT_TOPICS[0]);
    expect(spotlightTopicForDay(1)).not.toBe(spotlightTopicForDay(0));
    expect(spotlightTopicForDay(SPOTLIGHT_TOPICS.length)).toBe(SPOTLIGHT_TOPICS[0]);
  });
});
