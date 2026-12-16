import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { findFreeCopy, refreshNewsIfStale } from "./news.server";

/** Checks the approved sources for new items when the last check is stale. Signed-in users only. */
export const refreshNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ force: z.boolean().default(false) }).parse(d ?? {}))
  .handler(async ({ data }) => refreshNewsIfStale(data.force));

/** Looks for a free, legal full text of an article by its DOI. */
export const lookupFreeCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ doi: z.string().trim().regex(/^10\.\d{4,9}\/\S+$/).max(200) }).parse(d))
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, result: await findFreeCopy(data.doi) };
    } catch (e) {
      console.error("[free-copy] lookup failed", e);
      return { ok: false as const };
    }
  });
