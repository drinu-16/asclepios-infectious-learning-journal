import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowRight } from "lucide-react";
import { BriefingCard } from "@/components/briefing";
import { NewsRow, NewsSkeleton } from "@/components/news-item";
import { useNews } from "@/hooks/use-news";
import { useDailySpotlight } from "@/hooks/use-spotlight";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/today")({
  head: () => ({ meta: [{ title: "Today — Asclepios" }, { name: "description", content: "Today's infectious diseases round: headlines, outbreaks and the topic spotlight." }] }),
  component: Today,
});

async function journalStats() {
  const head = { count: "exact", head: true } as const;
  const [cases, achievements, answered, correct] = await Promise.all([
    supabase.from("cases").select("id", head),
    supabase.from("achievements").select("id", head),
    supabase.from("question_attempts").select("id", head),
    supabase.from("question_attempts").select("id", head).eq("is_correct", true),
  ]);
  const failed = [cases, achievements, answered, correct].find((r) => r.error);
  if (failed?.error) throw failed.error;
  return { cases: cases.count ?? 0, achievements: achievements.count ?? 0, answered: answered.count ?? 0, correct: correct.count ?? 0 };
}

function SectionTitle({ children, to, linkLabel }: { children: string; to: "/news" | "/outbreaks" | "/spotlight" | "/journal"; linkLabel: string }) {
  return (
    <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-foreground pb-2">
      <h2 className="text-2xl font-medium">{children}</h2>
      <Link to={to} className="eyebrow inline-flex items-center gap-1 text-primary hover:underline">
        {linkLabel} <ArrowRight className="size-3" aria-hidden="true" />
      </Link>
    </div>
  );
}

function Today() {
  const news = useNews();
  const spotlight = useDailySpotlight();
  const stats = useQuery({
    queryKey: ["journal-stats"],
    queryFn: journalStats,
  });

  const headlines = news.items.filter((i) => i.kind !== "outbreak").slice(0, 6);
  const outbreaks = news.items.filter((i) => i.kind === "outbreak").slice(0, 5);
  const s = stats.data;

  return (
    <div>
      <header className="rule-top pt-4">
        <p className="eyebrow text-muted-foreground">{format(new Date(), "EEEE d MMMM yyyy")}</p>
        <h1 className="mt-1 text-5xl font-medium leading-tight sm:text-6xl">Today's round</h1>
      </header>

      <BriefingCard />

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
        {[
          { label: "Cases logged", value: s?.cases },
          { label: "Achievements", value: s?.achievements },
          { label: "Questions answered", value: s?.answered },
          { label: "Answered correctly", value: s && s.answered > 0 ? `${Math.round((s.correct / s.answered) * 100)}%` : s ? "—" : undefined },
        ].map((x) => (
          <div key={x.label} className="bg-card px-4 py-3">
            <dt className="eyebrow text-muted-foreground">{x.label}</dt>
            <dd className="mt-1 font-display text-3xl">{x.value ?? "·"}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="headlines">
          <SectionTitle to="/news" linkLabel="All news">Headlines</SectionTitle>
          {news.loading ? <NewsSkeleton /> : null}
          {!news.loading && news.error ? <p className="text-sm text-muted-foreground">The news could not be loaded. Reload the page to try again.</p> : null}
          {!news.loading && !news.error && headlines.length === 0 ? <p className="text-sm text-muted-foreground">No new articles yet. Check back later today.</p> : null}
          {headlines.map((i) => (
            <NewsRow key={i.id} item={i} />
          ))}
        </section>

        <div className="space-y-10">
          <section>
            <SectionTitle to="/outbreaks" linkLabel="Full watch">Outbreak watch</SectionTitle>
            {news.loading ? <NewsSkeleton rows={3} /> : null}
            {!news.loading && outbreaks.length === 0 ? <p className="text-sm text-muted-foreground">No current alerts.</p> : null}
            {outbreaks.map((i) => (
              <NewsRow key={i.id} item={i} compact />
            ))}
          </section>

          <section className="rounded-md bg-primary p-6 text-primary-foreground">
            <p className="eyebrow text-highlight">Today's spotlight</p>
            {spotlight.isLoading ? (
              <p className="mt-3 text-sm text-primary-foreground/80" role="status">Your mentor is preparing today's topic. This takes up to a minute.</p>
            ) : spotlight.data?.ok ? (
              <>
                <h2 className="mt-2 text-3xl font-medium leading-tight">{spotlight.data.data.topic}</h2>
                <p className="mt-3 line-clamp-5 text-sm leading-relaxed text-primary-foreground/85">{spotlight.data.data.content.overview}</p>
                <Link to="/spotlight" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-highlight hover:underline">
                  Read the spotlight <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <p className="mt-3 text-sm text-primary-foreground/85">{spotlight.data && !spotlight.data.ok ? spotlight.data.error : "Today's spotlight could not be prepared. Open the Spotlight page to try again."}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
