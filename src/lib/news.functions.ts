import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { refreshNewsIfStale } from "./news.server";

/** Checks the approved sources for new items when the last check is stale. Signed-in users only. */
export const refreshNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ force: z.boolean().default(false) }).parse(d ?? {}))
  .handler(async ({ data }) => refreshNewsIfStale(data.force));
