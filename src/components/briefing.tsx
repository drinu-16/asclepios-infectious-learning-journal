import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Headphones, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TARGET_MINUTES, type BriefingSegment, type BriefingState } from "@/lib/briefing";
import { beginBriefing, continueBriefing, getBriefing } from "@/lib/briefing.functions";
import { cn } from "@/lib/utils";

const RATES = [1, 1.25, 1.5] as const;

interface BriefingContext {
  briefing: BriefingState | null;
  loading: boolean;
  preparing: boolean;
  problem: string | null;
  prepare: () => void;
  current: BriefingSegment | null;
  playing: boolean;
  time: number;
  length: number;
  rate: number;
  playChapter: (position: number) => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  cycleRate: () => void;
  cardShown: boolean;
  setCardShown: (shown: boolean) => void;
}

const Ctx = createContext<BriefingContext | null>(null);

export function useBriefing(): BriefingContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBriefing must be used inside BriefingProvider");
  return ctx;
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Holds the audio element and the preparation loop above the pages, so listening continues while moving around the app. */
export function BriefingProvider({ children }: { children: ReactNode }) {
  const load = useServerFn(getBriefing);
  const begin = useServerFn(beginBriefing);
  const advance = useServerFn(continueBriefing);
  const queryClient = useQueryClient();
  const key = useMemo(() => ["briefing", new Date().toISOString().slice(0, 10)], []);
  const query = useQuery({ queryKey: key, queryFn: () => load(), staleTime: Infinity, retry: false });
  const briefing = query.data ?? null;

  const audio = useRef<HTMLAudioElement | null>(null);
  const urls = useRef(new Map<string, string>());
  const running = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [rate, setRate] = useState<number>(1);
  const [cardShown, setCardShown] = useState(false);

  // Preparation only ever starts from the listener's button press; each step is one bounded request.
  const prepare = useCallback(() => {
    if (running.current) return;
    running.current = true;
    setPreparing(true);
    setProblem(null);
    void (async () => {
      try {
        const started = await begin();
        if (!started.ok) {
          setProblem(started.error);
          return;
        }
        let state: BriefingState = started.data;
        queryClient.setQueryData(key, state);
        let waits = 0;
        while (state.status !== "ready") {
          const step = await advance({ data: { id: state.id } });
          if (!step.state) break;
          state = step.state;
          queryClient.setQueryData(key, state);
          if (state.status === "failed") break;
          if (step.busy) {
            if (++waits > 40) break;
            await pause(6000);
          } else waits = 0;
        }
      } catch (e) {
        console.error("[briefing] preparation stopped", e);
        setProblem("Preparing the briefing was interrupted. Check your connection and continue.");
      } finally {
        running.current = false;
        setPreparing(false);
      }
    })();
  }, [advance, begin, key, queryClient]);

  const segments = briefing?.segments;
  const current = position === null ? null : (segments?.find((s) => s.position === position) ?? null);

  const playChapter = useCallback(
    (p: number) => {
      const el = audio.current;
      const seg = segments?.find((s) => s.position === p);
      if (!el || !seg?.audioUrl) return;
      // Keep the first link seen for a chapter so a refresh of the list never restarts playback.
      const url = urls.current.get(seg.id) ?? seg.audioUrl;
      urls.current.set(seg.id, url);
      setWaiting(false);
      setPosition(p);
      setTime(0);
      setLength(seg.duration_seconds ?? 0);
      el.src = url;
      el.playbackRate = rate;
      void el.play().catch(() => setPlaying(false));
    },
    [rate, segments],
  );

  const toggle = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    if (position === null) {
      playChapter(0);
      return;
    }
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  }, [playChapter, position]);

  const seek = useCallback((seconds: number) => {
    const el = audio.current;
    if (!el) return;
    el.currentTime = Math.max(0, seconds);
    setTime(el.currentTime);
  }, []);

  const cycleRate = useCallback(() => {
    setRate((r) => {
      const next = RATES[(RATES.findIndex((x) => x === r) + 1) % RATES.length] ?? 1;
      if (audio.current) audio.current.playbackRate = next;
      return next;
    });
  }, []);

  const onEnded = useCallback(() => {
    if (position === null || !segments) return;
    const next = segments.find((s) => s.position === position + 1);
    if (next?.audioUrl) playChapter(next.position);
    else if (next) setWaiting(true);
    else setPlaying(false);
  }, [playChapter, position, segments]);

  // The listener caught up with preparation: carry on as soon as the next chapter is narrated.
  useEffect(() => {
    if (!waiting || position === null) return;
    const next = segments?.find((s) => s.position === position + 1);
    if (next?.audioUrl) playChapter(next.position);
  }, [waiting, position, segments, playChapter]);

  // Lock-screen and headphone controls.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !current) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({ title: current.title, artist: "The Asclepios Round", album: "Daily briefing" });
    ms.setActionHandler("play", () => void audio.current?.play());
    ms.setActionHandler("pause", () => audio.current?.pause());
    ms.setActionHandler("nexttrack", () => playChapter(current.position + 1));
    ms.setActionHandler("previoustrack", () => playChapter(Math.max(0, current.position - 1)));
  }, [current, playChapter]);

  const value: BriefingContext = {
    briefing,
    loading: query.isLoading,
    preparing,
    problem: problem ?? (query.isError ? "The briefing could not be loaded. Reload the page to try again." : null),
    prepare,
    current,
    playing,
    time,
    length,
    rate,
    playChapter,
    toggle,
    seek,
    cycleRate,
    cardShown,
    setCardShown,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      <audio
        ref={audio}
        preload="none"
        className="hidden"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration);
        }}
        onEnded={onEnded}
        onError={() => {
          // An expired link: fetch fresh ones for the next press of play.
          urls.current.clear();
          setPlaying(false);
          void queryClient.invalidateQueries({ queryKey: key });
        }}
      />
    </Ctx.Provider>
  );
}

function PlayButton({ className }: { className?: string }) {
  const b = useBriefing();
  return (
    <button
      type="button"
      onClick={b.toggle}
      aria-label={b.playing ? "Pause briefing" : "Play briefing"}
      className={cn("inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90", className)}
    >
      {b.playing ? <Pause className="size-6" aria-hidden="true" /> : <Play className="size-6 translate-x-0.5" aria-hidden="true" />}
    </button>
  );
}

/** The briefing on the Today page: ask for it, watch it being prepared, and listen chapter by chapter. */
export function BriefingCard() {
  const b = useBriefing();
  const { setCardShown } = b;
  useEffect(() => {
    setCardShown(true);
    return () => setCardShown(false);
  }, [setCardShown]);
  const segs = b.briefing?.segments ?? [];
  const ready = segs.filter((s) => s.audioUrl);
  const total = ready.reduce((n, s) => n + (s.duration_seconds ?? 0), 0);
  const status = b.briefing?.status;
  const unfinished = !b.briefing || status !== "ready";
  const message = b.problem ?? (status === "failed" ? b.briefing?.error : null);

  return (
    <section aria-labelledby="briefing-title" className="mt-8 rounded-md border border-border bg-card p-5 sm:p-6">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-highlight/25 text-primary">
          <Headphones className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="eyebrow text-muted-foreground">Daily audio briefing</p>
          <h2 id="briefing-title" className="mt-1 text-2xl font-medium leading-tight">The Asclepios Round</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {status === "ready"
              ? `Today's episode is ready: ${segs.length} chapters, ${clock(total)} in all.`
              : `About ${TARGET_MINUTES} minutes on today's headlines, news, outbreak watch and the topic spotlight, read aloud. It takes several minutes to prepare, and you can start listening as soon as the first chapter is ready.`}
          </p>
        </div>
      </div>

      {b.loading ? <p className="mt-4 text-sm text-muted-foreground" role="status">Checking for today's episode…</p> : null}

      {!b.loading && unfinished ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {b.preparing ? (
            <p className="text-sm font-medium text-primary" role="status">
              {segs.length > 0 ? `Preparing chapter ${Math.min(ready.length + 1, segs.length)} of ${segs.length}…` : "Gathering today's material…"} Keep the app open.
            </p>
          ) : (
            <Button onClick={b.prepare} className="min-h-11">
              {message ? <RotateCcw className="size-4" aria-hidden="true" /> : null}
              {!b.briefing ? "Prepare today's briefing" : message ? "Try again" : "Continue preparing"}
            </Button>
          )}
          {!b.preparing && message ? <p className="text-sm text-alert" role="alert">{message}</p> : null}
        </div>
      ) : null}

      {ready.length > 0 ? (
        <div className="mt-5 border-t border-border pt-5">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
            <PlayButton />
            <div className="min-w-0">
              <p className="truncate font-medium">{b.current?.title ?? ready[0]?.title}</p>
              <input
                type="range"
                aria-label="Position in this chapter"
                min={0}
                max={Math.max(1, Math.floor(b.length))}
                value={Math.min(Math.floor(b.time), Math.max(1, Math.floor(b.length)))}
                onChange={(e) => b.seek(Number(e.target.value))}
                disabled={!b.current}
                className="mt-2 h-6 w-full accent-primary"
              />
              <div className="flex items-center justify-between gap-3 font-mono text-xs text-muted-foreground">
                <span>{clock(b.time)} / {clock(b.length)}</span>
                <span className="flex items-center gap-1">
                  <button type="button" onClick={() => b.seek(b.time - 15)} disabled={!b.current} className="rounded-md px-2 hover:bg-muted disabled:opacity-50" aria-label="Back 15 seconds">−15s</button>
                  <button type="button" onClick={b.cycleRate} className="rounded-md px-2 hover:bg-muted" aria-label={`Playback speed ${b.rate}×. Change speed`}>{b.rate}×</button>
                  <button type="button" onClick={() => b.current && b.playChapter(b.current.position + 1)} disabled={!b.current || !segs.find((s) => s.position === (b.current?.position ?? 0) + 1)?.audioUrl} className="inline-flex items-center rounded-md px-2 hover:bg-muted disabled:opacity-50" aria-label="Next chapter">
                    <SkipForward className="size-4" aria-hidden="true" />
                  </button>
                </span>
              </div>
            </div>
          </div>

          <ol className="mt-4 divide-y divide-border border-t border-border" aria-label="Chapters">
            {segs.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => b.playChapter(s.position)}
                  disabled={!s.audioUrl}
                  aria-current={b.current?.id === s.id ? "true" : undefined}
                  className={cn("grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2 text-left text-sm hover:bg-muted/60 disabled:opacity-50", b.current?.id === s.id && "font-medium text-primary")}
                >
                  <span className="font-mono text-xs text-muted-foreground">{s.position + 1}</span>
                  <span className="min-w-0">{s.title}</span>
                  <span className="font-mono text-xs text-muted-foreground">{s.audioUrl ? clock(s.duration_seconds ?? 0) : "soon"}</span>
                </button>
              </li>
            ))}
          </ol>

          {b.current?.script ? (
            <details className="mt-4 text-sm">
              <summary className="min-h-11 cursor-pointer py-2 font-medium text-primary">Read this chapter</summary>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-foreground/85">{b.current.script}</p>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** A small player that stays in reach on the other pages while an episode is loaded. */
export function MiniPlayer() {
  const b = useBriefing();
  if (!b.current || b.cardShown) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-30 mx-auto grid max-w-md grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-5 shadow-lg sm:bottom-4">
      <PlayButton className="size-11" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{b.current.title}</p>
        <p className="font-mono text-xs text-muted-foreground">{clock(b.time)} / {clock(b.length)}</p>
      </div>
    </div>
  );
}
