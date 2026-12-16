import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { advanceBriefing, loadBriefing, startBriefing } from "./briefing.server";

/** Today's audio briefing for the signed-in person, if one has been started. */
export const getBriefing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadBriefing(context.userId));

/** Starts today's briefing. Only ever called from the listener's own button press. */
export const beginBriefing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => startBriefing(context.userId));

/** Prepares the next chapter (script, then narration) of the listener's own briefing. */
export const continueBriefing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.uuid() }).parse(d))
  .handler(async ({ data, context }) => advanceBriefing(data.id, context.userId));
