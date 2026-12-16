import type { ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight } from "lucide-react";
import { lookupFreeCopy } from "@/lib/news.functions";
import type { NewsItem } from "@/hooks/use-news";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

function FreeCopy({ doi }: { doi: string }) {
  const lookup = useServerFn(lookupFreeCopy);
  const find = useMutation({ mutationFn: () => lookup({ data: { doi } }) });
  const res = find.data;

  if (res?.ok && res.result.found) {
    return (
      <a href={res.result.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-primary underline underline-offset-4">
        Free full text on {res.result.where}
      </a>
    );
  }
  if (res?.ok) return <p className="mt-2 text-sm text-muted-foreground" role="status">No free copy available yet.</p>;
  return (
    <div className="mt-2 text-sm">
      <button type="button" onClick={() => find.mutate()} disabled={find.isPending} className="text-primary underline underline-offset-4 hover:no-underline disabled:opacity-60">
        {find.isPending ? "Looking…" : "Find free full text"}
      </button>
      {res && !res.ok ? <span className="ml-2 text-muted-foreground" role="status">The lookup did not work. Try again.</span> : null}
    </div>
  );
}

export function NewsRow({ item, compact = false }: { item: NewsItem; compact?: boolean }) {
  const outbreak = item.kind === "outbreak";
  return (
    <article className={cn("group border-b border-border py-4 first:pt-0 last:border-b-0", outbreak && "pl-3 border-l-2 border-l-alert")}>
      <div className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
        <span className={cn("font-medium", outbreak ? "text-alert" : "text-primary")}>{item.source}</span>
        <span aria-hidden="true">·</span>
        <span>{item.region}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={item.published_at}>{timeAgo(item.published_at)}</time>
      </div>
      <h3 className={cn("mt-1.5 font-medium leading-snug text-foreground", compact ? "text-lg" : "text-xl")}>
        <a href={item.url} target="_blank" rel="noreferrer" className="decoration-primary/40 underline-offset-4 hover:underline">
          {item.title}
          <ArrowUpRight className="ml-1 inline size-4 text-muted-foreground transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:hover)]:opacity-0" aria-hidden="true" />
        </a>
      </h3>
      {item.summary && !compact ? <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted-foreground">{item.summary}</p> : null}
      {item.doi && item.source_type === "journal" ? <FreeCopy doi={item.doi} /> : null}
    </article>
  );
}

export function NewsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-3 w-40 animate-pulse rounded bg-muted" />
          <div className="h-5 w-4/5 animate-pulse rounded bg-muted" />
          <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="rule-top mb-8 pt-4">
      <p className="eyebrow text-muted-foreground">{eyebrow}</p>
      <div className="mt-1 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <h1 className="text-3xl font-medium leading-tight sm:text-5xl">{title}</h1>
        {children ? <div className="shrink-0">{children}</div> : null}
      </div>
    </header>
  );
}
