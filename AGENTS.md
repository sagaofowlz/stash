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

- The product is the Expo phone app in `expo/`; the web app in `src/` is its backend plus the pages that email links open. Why: the user asked for an iPhone and Android app.
- Phone screens read and write data only through operations in `src/routes/api/public/` via `expo/lib/api.gen.ts`; shared schemas live in `src/lib/api-schemas/`, database helpers in `src/lib/stash.server.ts`. Why: installed builds depend on that contract.
- Inventory is relational (items, item_photos, categories, locations with parent_id, qr_codes, tags, item_tags, favorites), every row owner-scoped by RLS. Why: private per-user inventories.
- Photos go to the private `item-photos` bucket under `<user id>/<item id>/`, shrunk on the phone first, and are shown through one-hour signed links. Why: privacy and mobile data use.
- Native modules added after the scaffold (camera, image picker, print, sharing) load through `hasNative()` in `expo/lib/native.ts`. Why: a missing module must not crash an older installed shell.
- Pure phone rules live in `expo/lib/stash.ts` with tests in `expo/lib/stash.test.ts` (`bun test` from `expo/`).
