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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Frontend structure
- Reuse LinkrNavigation on landing and secret screens, with home section links routed to `/`; this keeps navigation connected without touching message storage or consuming secrets.
- Keep the landing page and its presentation-only interactions in `frontend/`, imported by the index route; this honors the requested folder while preserving the supported TanStack React application.
- Define Linkr visual styles and motion in `src/styles.css` and use shared Button variants; this keeps the landing page consistent and theme-aware.
- Use a two-column hero grid, with mobile copy and scene wrappers exposing their children to named grid areas; this keeps the headline beside the scene while controls and security cards remain full-width on narrow screens.
- The landing-page phone is an in-memory simulation labelled as a demonstration; real sharing lives in `frontend/linkr/secret/` behind the `/create` and `/s/$id` routes, so decorative code never touches real messages.
- Secrets are encrypted in the browser (`secret/crypto.ts`); the link key stays in the URL fragment and the server stores only ciphertext and SHA-256 fingerprints, so the server can never read a message.
- All secret storage goes through the service-role-only SQL functions (`create_secret`, `peek_secret`, `consume_secret`, `revoke_secret`) called from `src/lib/secrets.functions.ts`; `consume_secret` deletes and returns in one statement, which is what makes a read single-use under concurrency.
- `/s/$id` has no loader and reads nothing until the reveal button; keeps link previews and scanners from consuming a message.
- Limits and countdown rules live in the React-free `secret/rules.ts`, shared by pages, server validation and tests; one source for server-enforced limits.
- Animations for real messages (`DigitalDisintegration`) receive only a rectangle, never message text; removal of the message must not wait for an animation.
- Keep the 3D hero in `frontend/linkr/scene/`, lazy-loaded and client-only, with demo rules in the React-free `frontend/linkr/demoMachine.ts`; keeps SSR safe and the rules testable.
- Scene parts read per-frame values from `scene/sceneBus.ts`, never React state; avoids re-rendering every frame.
- Pin the phone interface with the single flat `matrix3d` in `ScreenAnchor`, not drei `<Html transform>`; nested perspective layers made taps miss the buttons.
- Fit the complete scene assembly to narrow canvas proportions and explicitly reset security-card slot offsets in the mobile grid; prevents globe clipping and cards covering later sections.
- Earth textures are CDN pointers in `src/assets/*.asset.json` (NASA Blue Marble, public domain; Solar System Scope maps, CC BY 4.0); keep the footer credit.
