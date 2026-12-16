import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/news-item";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDailySpotlight } from "@/hooks/use-spotlight";
import { supabase } from "@/integrations/supabase/client";
import { shortDate } from "@/lib/format";
import { requestSpotlight } from "@/lib/mentor.functions";
import { spotlightContentSchema, type Spotlight } from "@/lib/mentor-schemas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/spotlight")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => {
    const id = s["id"];
    return typeof id === "string" && id ? { id } : {};
  },
  head: () => ({ meta: [{ title: "Topic spotlight — Asclepios" }, { name: "description", content: "A daily infectious diseases topic, with UK, European and US practice side by side." }] }),
  component: SpotlightPage,
});

function Prose({ title, body }: { title: string; body: string }) {
  return (
    <section>
      <h2 className="text-2xl font-medium">{title}</h2>
      <p className="mt-2 leading-relaxed text-foreground/85">{body}</p>
    </section>
  );
}

function SpotlightArticle({ s }: { s: Spotlight }) {
  const c = s.content;
  return (
    <article>
      <p className="eyebrow text-muted-foreground">{s.spotlight_date ? `Daily spotlight · ${shortDate(s.spotlight_date)}` : `Requested · ${shortDate(s.created_at)}`}</p>
      <h2 className="mt-1 text-4xl font-medium leading-tight">{s.topic}</h2>
      <p className="mt-4 text-lg leading-relaxed">{c.overview}</p>

      <div className="mt-8 space-y-7">
        <Prose title="Clinical features" body={c.clinical_features} />
        <Prose title="Investigation" body={c.investigation} />
        <Prose title="Management" body={c.management} />
      </div>

      <section className="mt-10">
        <h2 className="border-b border-foreground pb-2 text-2xl font-medium">Practice compared</h2>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {[
            { label: "UK", body: c.uk_practice },
            { label: "Europe", body: c.europe_practice },
            { label: "USA", body: c.usa_practice },
          ].map((p) => (
            <div key={p.label}>
              <h3 className="eyebrow text-primary">{p.label}</h3>
              <p className="mt-2 text-sm leading-relaxed text-foreground/85">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="rounded-md bg-accent p-5">
          <h2 className="text-xl font-medium">Take-home points</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
            {c.key_points.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </section>
        <section className="rounded-md bg-alert-soft p-5">
          <h2 className="text-xl font-medium">Pitfalls</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
            {c.pitfalls.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-medium">Read next</h2>
        <ul className="mt-3 space-y-1.5 text-sm text-foreground/85">
          {c.further_reading.map((k) => (
            <li key={k} className="border-l-2 border-highlight pl-3">{k}</li>
          ))}
        </ul>
      </section>

      <p className="mt-10 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        Written by your AI mentor as a teaching summary. Check doses, durations and recommendations against the named guidance before relying on them.
      </p>
    </article>
  );
}

function SpotlightPage() {
  const { id } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const daily = useDailySpotlight();
  const request = useServerFn(requestSpotlight);
  const [topic, setTopic] = useState("");

  const archive = useQuery({
    queryKey: ["spotlight", "archive"],
    queryFn: async () => {
      const { data, error } = await supabase.from("spotlights").select("id, spotlight_date, topic, content, created_at").order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      return data.map((r): Spotlight => ({ ...r, content: spotlightContentSchema.parse(r.content) }));
    },
  });

  const create = useMutation({
    mutationFn: (t: string) => request({ data: { topic: t } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setTopic("");
      void queryClient.invalidateQueries({ queryKey: ["spotlight", "archive"] });
      void navigate({ to: ".", search: { id: res.data.id } });
    },
    onError: () => toast.error("The spotlight could not be prepared. Please try again."),
  });

  const selected = id ? archive.data?.find((s) => s.id === id) : daily.data?.ok ? daily.data.data : undefined;
  const waiting = id ? archive.isLoading : daily.isLoading;

  return (
    <div>
      <PageHeader eyebrow="One topic, properly" title="Topic spotlight" />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="min-w-0">
          {waiting ? (
            <p role="status" className="text-muted-foreground">Your mentor is preparing this spotlight. It takes about half a minute.</p>
          ) : selected ? (
            <SpotlightArticle s={selected} />
          ) : (
            <div>
              <p className="text-muted-foreground">{daily.data && !daily.data.ok ? daily.data.error : "This spotlight could not be found."}</p>
              {!id ? (
                <Button className="mt-4" variant="outline" onClick={() => void daily.refetch()}>
                  Try again
                </Button>
              ) : null}
            </div>
          )}
        </div>

        <aside className="space-y-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (topic.trim().length >= 3) create.mutate(topic.trim());
            }}
          >
            <h2 className="eyebrow border-b border-foreground pb-2">Request a spotlight</h2>
            <label htmlFor="spotlight-topic" className="mt-3 block text-sm text-muted-foreground">Any topic you want covered</label>
            <Input id="spotlight-topic" className="mt-2 bg-card" placeholder="e.g. Nocardiosis" value={topic} maxLength={140} onChange={(e) => setTopic(e.target.value)} />
            <Button type="submit" className="mt-3 w-full" disabled={create.isPending || topic.trim().length < 3}>
              {create.isPending ? "Preparing…" : "Write it"}
            </Button>
          </form>

          <nav aria-label="Earlier spotlights">
            <h2 className="eyebrow border-b border-foreground pb-2">Earlier spotlights</h2>
            <ul className="mt-2">
              {(archive.data ?? []).map((s) => {
                const isDaily = daily.data?.ok && daily.data.data.id === s.id;
                const active = id ? id === s.id : isDaily;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => void navigate({ to: ".", search: isDaily ? {} : { id: s.id } })}
                      className={cn("w-full border-b border-border py-2 text-left text-sm hover:text-primary", active && "font-medium text-primary")}
                    >
                      {s.topic}
                      <span className="block text-xs text-muted-foreground">{shortDate(s.spotlight_date ?? s.created_at)}</span>
                    </button>
                  </li>
                );
              })}
              {archive.data?.length === 0 ? <li className="py-2 text-sm text-muted-foreground">Nothing yet.</li> : null}
            </ul>
          </nav>
        </aside>
      </div>
    </div>
  );
}
