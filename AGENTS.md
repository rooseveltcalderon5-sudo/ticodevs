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

## Project rules
- Private data (applications, participants, memberships, events) is readable only via RLS `has_role(auth.uid(),'admin')`; no table write grants to clients — why: browser requests can't be trusted.
- All writes go through SECURITY DEFINER RPCs: `submit_application_v2` (public, validated), `decide_application_project`, `confirm_membership_entry` and `remove_membership` (admin-checked); application and membership triggers enforce return and age eligibility — why: clients cannot bypass business validation.
- Admin role is granted by a trigger on auth.users from the `authorized_admins` email list (verified emails only) — why: no client-side email checks.
- Acceptance inserts a membership with null joined_at; confirm_membership_entry starts actual entry. Both decisions and confirmation lock the participant row and check prior joined_at — why: approval must not start permanence or permit concurrent bypasses. src/lib/permanence.ts mirrors the rule for display only.
- Expelling sets `memberships.left_at` (soft delete) — why: keeps permanence history.
- Brand images are Lovable assets in src/assets/*.asset.json, imported via src/components/site/brand-assets.ts.
