<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- News comes only from the allow-list in `src/lib/feeds.ts` (RSS/Atom/JSON feeds of approved journals and public health bodies); add sources there, never scrape ad hoc. Why: the owner requires reputable sources only.
- News is refreshed lazily by the `refreshNews` server function when the last check is stale, and cached in `news_items`. Why: no scheduler needed for a single-user app.
- AI text goes through `src/lib/mentor.server.ts` (streamed Responses calls, strict JSON schema, zod-validated). Why: one place for the mentor prompt and error handling.
- Cases, achievements and mentor answers use owner-only RLS; practice attempts are written only by the authenticated, atomic scoring function against private server-issued answer keys. Why: preserve journal privacy without trusting client-supplied scores.
- Journals whose own feed blocks the hosted server (The Lancet family returns 403) are read through PubMed E-utilities (`format: "pubmed"` in `src/lib/feeds.ts`); full-text lookup uses PubMed's free-full-text flag and PubMed Central by DOI. Why: these work from the published app and stay legal.
- The daily audio briefing is prepared only when the listener asks, one chapter step per server call (`src/lib/briefing.server.ts`: script, then narration), and saved as per-chapter audio files in the private `briefings` bucket, played through signed links. Why: keeps each request and its memory small and never spends AI credits unattended.
