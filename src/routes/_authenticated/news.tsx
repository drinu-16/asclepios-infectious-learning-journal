import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { NewsRow, NewsSkeleton, PageHeader } from "@/components/news-item";
import { Input } from "@/components/ui/input";
import { useNews } from "@/hooks/use-news";
import { dayLabel, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const REGIONS = ["All", "UK", "Europe", "USA", "Global"];
const TYPES = [
  { value: "all", label: "Everything" },
  { value: "journal", label: "Journals" },
  { value: "agency", label: "Public health bodies" },
];

export const Route = createFileRoute("/_authenticated/news")({
  validateSearch: (s: Record<string, unknown>): { region?: string; type?: string; q?: string } => {
    const out: { region?: string; type?: string; q?: string } = {};
    const region = s["region"];
    const type = s["type"];
    const q = s["q"];
    if (typeof region === "string" && region) out.region = region;
    if (typeof type === "string" && type) out.type = type;
    if (typeof q === "string" && q) out.q = q;
    return out;
  },
  head: () => ({ meta: [{ title: "News — Asclepios" }, { name: "description", content: "Infectious diseases news and research from approved journals and public health bodies." }] }),
  component: NewsPage,
});

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full border px-3 py-2 text-sm transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function NewsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const news = useNews();
  const region = search.region ?? "All";
  const type = search.type ?? "all";
  const q = (search.q ?? "").toLowerCase();

  const set = (patch: { region?: string; type?: string; q?: string }) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev, ...patch };
        const out: { region?: string; type?: string; q?: string } = {};
        if (next.region && next.region !== "All") out.region = next.region;
        if (next.type && next.type !== "all") out.type = next.type;
        if (next.q) out.q = next.q;
        return out;
      },
    });

  const items = news.items.filter(
    (i) =>
      (region === "All" || i.region === region) &&
      (type === "all" || i.source_type === type) &&
      (!q || `${i.title} ${i.summary} ${i.source}`.toLowerCase().includes(q)),
  );

  const groups: { day: string; items: typeof items }[] = [];
  for (const i of items) {
    const day = dayLabel(i.published_at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(i);
    else groups.push({ day, items: [i] });
  }

  return (
    <div>
      <PageHeader eyebrow="From approved sources" title="News" />
      <div className="mb-8 space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search news" placeholder="Search titles and summaries" className="bg-card pl-9" value={search.q ?? ""} onChange={(e) => set({ q: e.target.value })} />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Region">
          {REGIONS.map((r) => (
            <Chip key={r} active={region === r} onClick={() => set({ region: r })}>
              {r}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Source type">
          {TYPES.map((t) => (
            <Chip key={t.value} active={type === t.value} onClick={() => set({ type: t.value })}>
              {t.label}
            </Chip>
          ))}
        </div>
        <p className="text-xs text-muted-foreground" role="status">
          {news.checking ? "Checking sources for new items…" : news.lastChecked ? `Sources last checked ${timeAgo(news.lastChecked)}.` : ""}
          {news.failedSources.length > 0 ? ` Could not reach: ${news.failedSources.join(", ")}.` : ""}{" "}
          {!news.checking ? (
            <button type="button" onClick={news.checkNow} className="text-primary underline underline-offset-4 hover:no-underline">
              Check now
            </button>
          ) : null}
        </p>
      </div>

      {news.loading ? <NewsSkeleton rows={8} /> : null}
      {!news.loading && news.error ? <p className="text-muted-foreground">The news could not be loaded. Reload the page to try again.</p> : null}
      {!news.loading && !news.error && items.length === 0 ? <p className="text-muted-foreground">Nothing matches these filters.</p> : null}
      {groups.map((g) => (
        <section key={g.day} className="mb-10">
          <h2 className="eyebrow mb-4 border-b border-foreground pb-2 text-foreground">{g.day}</h2>
          {g.items.map((i) => (
            <NewsRow key={i.id} item={i} />
          ))}
        </section>
      ))}
    </div>
  );
}
