import { createFileRoute } from "@tanstack/react-router";
import { NewsRow, NewsSkeleton, PageHeader } from "@/components/news-item";
import { useNews } from "@/hooks/use-news";
import { timeAgo } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/outbreaks")({
  head: () => ({ meta: [{ title: "Outbreak watch — Asclepios" }, { name: "description", content: "Current outbreaks and alerts from UKHSA, ECDC, CDC and WHO." }] }),
  component: Outbreaks,
});

const COLUMNS = [
  { region: "UK", title: "United Kingdom", body: "UKHSA" },
  { region: "Europe", title: "Europe", body: "ECDC" },
  { region: "USA", title: "United States", body: "CDC" },
  { region: "Global", title: "Worldwide", body: "WHO" },
];

function Outbreaks() {
  const news = useNews();
  const outbreaks = news.items.filter((i) => i.kind === "outbreak");

  return (
    <div>
      <PageHeader eyebrow="UKHSA · ECDC · CDC · WHO" title="Outbreak watch" />
      <p className="-mt-4 mb-8 text-xs text-muted-foreground" role="status">
        {news.checking ? "Checking for new alerts…" : news.lastChecked ? `Last checked ${timeAgo(news.lastChecked)}.` : ""}
      </p>
      {news.loading ? <NewsSkeleton rows={6} /> : null}
      {!news.loading && news.error ? <p className="text-muted-foreground">Alerts could not be loaded. Reload the page to try again.</p> : null}
      <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
        {!news.loading &&
          COLUMNS.map((c) => {
            const items = outbreaks.filter((i) => i.region === c.region).slice(0, 12);
            return (
              <section key={c.region}>
                <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-foreground pb-2">
                  <h2 className="text-2xl font-medium">{c.title}</h2>
                  <span className="eyebrow text-alert">{c.body}</span>
                </div>
                {items.length === 0 ? <p className="text-sm text-muted-foreground">No current alerts from {c.body}.</p> : null}
                {items.map((i) => (
                  <NewsRow key={i.id} item={i} compact />
                ))}
              </section>
            );
          })}
      </div>
    </div>
  );
}
