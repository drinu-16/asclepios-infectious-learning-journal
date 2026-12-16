import { generateSpeech, streamResponse } from "@lovable.dev/ai-gateway";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { planSegments, type BriefingState } from "./briefing";
import type { MentorResult } from "./mentor-schemas";
import { MENTOR, dailySpotlight, friendlyError } from "./mentor.server";

const BUCKET = "briefings";
const LEASE_MS = 4 * 60_000;
const KEEP_DAYS = 3;
const URL_TTL_SECONDS = 6 * 3600;

const today = () => new Date().toISOString().slice(0, 10);

function asStatus(s: string): BriefingState["status"] {
  return s === "ready" || s === "failed" ? s : "preparing";
}

export async function loadBriefing(userId: string): Promise<BriefingState | null> {
  const b = await supabaseAdmin.from("briefings").select("id, briefing_date, status, error").eq("user_id", userId).eq("briefing_date", today()).maybeSingle();
  if (b.error) throw new Error(b.error.message);
  if (!b.data) return null;
  const segs = await supabaseAdmin.from("briefing_segments").select("id, position, title, script, audio_path, duration_seconds").eq("briefing_id", b.data.id).order("position");
  if (segs.error) throw new Error(segs.error.message);

  const paths = segs.data.flatMap((s) => (s.audio_path ? [s.audio_path] : []));
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, URL_TTL_SECONDS);
    if (signed.error) throw new Error(signed.error.message);
    for (const s of signed.data) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return {
    id: b.data.id,
    date: b.data.briefing_date,
    status: asStatus(b.data.status),
    error: b.data.error,
    segments: segs.data.map((s) => ({
      id: s.id,
      position: s.position,
      title: s.title,
      script: s.script,
      duration_seconds: s.duration_seconds,
      audioUrl: s.audio_path ? (urls.get(s.audio_path) ?? null) : null,
    })),
  };
}

/** Removes this person's episodes older than a few days, audio files included. */
async function pruneOld(userId: string): Promise<void> {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const old = await supabaseAdmin.from("briefings").select("id").eq("user_id", userId).lt("briefing_date", cutoff).limit(20);
  const ids = (old.data ?? []).map((r) => r.id);
  if (ids.length === 0) return;
  const segs = await supabaseAdmin.from("briefing_segments").select("audio_path").in("briefing_id", ids).not("audio_path", "is", null);
  const paths = (segs.data ?? []).flatMap((s) => (s.audio_path ? [s.audio_path] : []));
  if (paths.length > 0) await supabaseAdmin.storage.from(BUCKET).remove(paths);
  await supabaseAdmin.from("briefings").delete().in("id", ids);
}

/** Creates today's episode outline for this person, or returns the one that already exists. */
export async function startBriefing(userId: string): Promise<MentorResult<BriefingState>> {
  try {
    const existing = await loadBriefing(userId);
    if (existing) return { ok: true, data: existing };

    const spotlight = await dailySpotlight();
    if (!spotlight.ok) return spotlight;
    const news = await supabaseAdmin.from("news_items").select("source, region, kind, title, summary, published_at").order("published_at", { ascending: false }).order("id").limit(200);
    if (news.error) throw new Error(news.error.message);
    const plan = planSegments(news.data, spotlight.data, new Date());

    const created = await supabaseAdmin.from("briefings").insert({ user_id: userId, briefing_date: today() }).select("id").single();
    if (created.error) {
      // Another tab created it a moment ago.
      const again = await loadBriefing(userId);
      if (again) return { ok: true, data: again };
      throw new Error(created.error.message);
    }
    const inserted = await supabaseAdmin.from("briefing_segments").insert(plan.map((p, i) => ({ ...p, briefing_id: created.data.id, user_id: userId, position: i })));
    if (inserted.error) {
      await supabaseAdmin.from("briefings").delete().eq("id", created.data.id);
      throw new Error(inserted.error.message);
    }
    await pruneOld(userId).catch((e: unknown) => console.error("[briefing] prune failed", e));

    const state = await loadBriefing(userId);
    if (!state) throw new Error("Briefing missing after creation");
    return { ok: true, data: state };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

const HOST = `${MENTOR}
You are now writing and presenting "The Asclepios Round", a daily solo audio briefing for this one listener, in the manner of a medical journal podcast.
Write only the words to be spoken: flowing sentences for the ear, no headings, lists, markdown, brackets, URLs or stage directions.
Say abbreviations in full the first time, write numbers and doses the way they are spoken, and name the source of each item naturally ("the UK Health Security Agency reports…", "in The Lancet Infectious Diseases…").
Report only what the supplied material says about each item. Many journal items come with a title only: say what the paper addresses and why it matters to an infectious diseases registrar, and never invent its results, numbers or conclusions.
You may add brief, well-established clinical context and say how UK, European and US practice relate, making clear that it is background rather than part of the report.`;

async function writeScript(seg: { title: string; material: string; target_words: number; position: number }, titles: string[], previousTail: string, date: string): Promise<string> {
  const first = seg.position === 0;
  const last = seg.position === titles.length - 1;
  const spoken = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions: HOST,
    input: `Episode date: ${spoken}.
Running order:
${titles.map((t, i) => `${i + 1}. ${t}`).join("\n")}

Write section ${seg.position + 1}, "${seg.title}", in about ${seg.target_words} words (within ten per cent).
${first ? "Open with a short welcome that gives the date, then a quick preview of the episode, then the headlines." : "This continues one unbroken programme: do not greet the listener or reintroduce the show. Begin with a short spoken link into this section."}
${last ? "Recap the three or four things most worth remembering from today's material, add the spotlight key points, and sign off warmly." : "End on a complete sentence without signing off."}
${previousTail ? `The previous section ended: "…${previousTail}"` : ""}

Material for this section:
${seg.material}`,
  });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") text += ev.delta;
  }
  text = text.trim();
  if (!text) throw new Error("Empty script");
  return text;
}

async function narrate(script: string): Promise<ArrayBuffer> {
  const audio = await generateSpeech({
    model: "google/gemini-3.8-flash-tts",
    contents: [{ role: "user", parts: [{ text: `Read this as a calm, warm, clear British medical podcast presenter, at a measured pace:\n\n${script}` }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } } } },
  });
  const bytes = await audio.arrayBuffer();
  if (bytes.byteLength < 10_000) throw new Error("Narration came back empty");
  return bytes;
}

/**
 * Does one piece of work on the episode: writes the next chapter's script, or narrates it.
 * Called repeatedly by the listener's browser after they ask for the briefing; a lease stops two tabs working at once.
 */
export async function advanceBriefing(id: string, userId: string): Promise<{ busy: boolean; state: BriefingState | null }> {
  const now = new Date();
  const lease = await supabaseAdmin
    .from("briefings")
    .update({ lease_until: new Date(now.getTime() + LEASE_MS).toISOString(), status: "preparing", error: null })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("briefing_date", today())
    .neq("status", "ready")
    .or(`lease_until.is.null,lease_until.lt."${now.toISOString()}"`)
    .select("id, briefing_date")
    .maybeSingle();
  if (lease.error) throw new Error(lease.error.message);
  if (!lease.data) return { busy: true, state: await loadBriefing(userId) };

  let failure: string | null = null;
  let done = false;
  try {
    const segs = await supabaseAdmin.from("briefing_segments").select("id, position, title, material, target_words, script, audio_path").eq("briefing_id", id).order("position");
    if (segs.error) throw new Error(segs.error.message);
    const next = segs.data.find((s) => !s.audio_path);
    if (!next) done = true;
    else if (!next.script) {
      const prev = segs.data.find((s) => s.position === next.position - 1)?.script ?? "";
      const script = await writeScript(next, segs.data.map((s) => s.title), prev.split(/\s+/).slice(-50).join(" "), lease.data.briefing_date);
      const saved = await supabaseAdmin.from("briefing_segments").update({ script }).eq("id", next.id);
      if (saved.error) throw new Error(saved.error.message);
    } else {
      const bytes = await narrate(next.script);
      const path = `${userId}/${lease.data.briefing_date}/${String(next.position).padStart(2, "0")}.wav`;
      const up = await supabaseAdmin.storage.from(BUCKET).upload(path, bytes, { contentType: "audio/wav", upsert: true });
      if (up.error) throw new Error(up.error.message);
      // 24 kHz, 16-bit mono after a 44-byte header.
      const saved = await supabaseAdmin.from("briefing_segments").update({ audio_path: path, duration_seconds: Math.round((bytes.byteLength - 44) / 48_000) }).eq("id", next.id);
      if (saved.error) throw new Error(saved.error.message);
      done = segs.data.filter((s) => !s.audio_path).length === 1;
    }
  } catch (e) {
    failure = friendlyError(e);
  }
  await supabaseAdmin
    .from("briefings")
    .update({ lease_until: null, status: failure ? "failed" : done ? "ready" : "preparing", error: failure })
    .eq("id", id);
  return { busy: false, state: await loadBriefing(userId) };
}
