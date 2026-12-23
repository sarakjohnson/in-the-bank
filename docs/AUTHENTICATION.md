# Authentication and household storage

The user chose a public sign-in page with all account records protected. GitHub Pages hosts the public shell; Supabase authenticates users and authorizes database access. The static source, recipe seed catalog, artwork and publishable configuration are public. A GitHub Actions secret cannot make a static website private.

## Configured project

- Supabase project: **In the Bank**, Font&Flame organization, Free plan, Oregon.
- Project reference: `ditbimtqldbduofknpzd`.
- Dashboard: <https://supabase.com/dashboard/project/ditbimtqldbduofknpzd>.
- GitHub Actions secrets created: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- Site URL: <https://sarakjohnson.github.io/in-the-bank/>.
- Exact allowed return URLs: the Pages URL, `http://localhost:8080/in-the-bank/` and `http://localhost:8080/`.
- Email sign-in is enabled; email confirmation remains required.

`supabase/migrations/202611290001_household_auth.sql` was applied successfully to this project on November 29, 2026. Do not rerun it against the same schema; subsequent changes need a new migration. It owns only `itb_` tables/functions, and migrates no existing device data. Automatic RLS for new tables is enabled at project level. Explicit grants and policies are still required for every new application table.

`20261130010726_harden_automatic_rls_function.sql`, generated with the official Supabase CLI, was also applied (UTC filename; November 29 locally). It revokes client execution of the Dashboard-created automatic-RLS event function while retaining administrator operation. A live query verified anonymous/client denial and RLS on all five app tables. Advisor review showed no security errors and no performance errors/warnings. Authenticated-callable security-definer warnings for the four intentional checked APIs were reviewed; leaked-password protection remains disabled in project settings. No paid plan or Auth protection setting was changed.

`20261130012748_completion_driven_plan.sql` was applied to the hosted project on November 30, 2026, with explicit user authorization. It extends the existing snapshot check to accept both unchanged v1 records and v2 records with a strictly validated shared `completed` map. It changes no memberships, policies, table grants or private data and does not rewrite existing rows. All four live checks in `supabase/tests/completion-driven-plan.sql` passed: both members' completion access, outsider denial, private isolation, revision guards and malformed completion. Its synthetic identities and records were rolled back; this does not claim real two-device acceptance.

`20261130014202_shopping_status.sql` was applied immediately after the completion migration on November 30, 2026. It accepts unchanged v1/v2 snapshots and strict v3 snapshots containing per-week shopping status and a shared grocery signature. It changes no memberships, grants, RLS policies or private schema. All four live checks in `supabase/tests/shopping-status.sql` passed: compatible versions, malformed/unknown fields, owner/member updates, outsider denial and private context isolation in a rollback transaction. The migrations fix the server's v1-only validator that rejected current shared writes with check-constraint error `23514`. Existing device queues remain available for normal retry or Settings → Sync now; do not clear them to resolve this error.

### Hosted migration history

The original local filenames are preserved. MCP assigned these versions when the reviewed SQL was applied:

| Local migration | Hosted version / name |
| --- | --- |
| `20261130033342_household_recipe_content.sql` | `20261130033533` / `household_recipe_content` |
| `20261130012748_completion_driven_plan.sql` | `20261130142011` / `completion_driven_plan` |
| `20261130014202_shopping_status.sql` | `20261130142020` / `shopping_status` |

The initial household/auth and automatic-RLS hardening SQL were previously applied outside this tracked history. Do not run a blanket CLI migration push or replay the baseline against this project. Reconcile verified schema definitions and history with the database owner before adopting bulk CLI deployment; marking a migration applied is not a substitute for executing it. See [CONTRIBUTING.md](../CONTRIBUTING.md) for the required workflow on future functionality changes.

## Dinner moves persistence review — December 1, 2026

No database migration is needed. Dinner moves exchange two existing `meals[date].dinner` overrides and their `variations[date].dinner` values in one validated household snapshot. Defaults, supported v1/v2/v3 formats, strict client validation, the household export whitelist, server validator/check constraints, tables, functions, triggers, grants, RLS and recipe-content records are unchanged. Existing cached clients already understand these overrides. No private progress, journal or experiments are added to shared data. Drag/picker state is transient and is not a new persisted format.

The subsequent floating recipe preview is also transient DOM presentation. It copies only the already displayed dinner name, day and variation, writes no storage, and is removed on drop/cancel/re-render. It changes no calculation or persistence contract and needs no migration. A fresh public-shell cache version distributes the updated drag module and CSS; the existing public-file allowlist and private-cache exclusions remain unchanged.

The existing account-scoped pending queue and optimistic revision check carry both dinner changes together; offline restores and conflicts retain the complete local move. Automatic lunches and portions remain derived, so no stored lunch is rewritten. Explicit lunch overrides remain in their original slots. Grocery signatures flag affected shopping lists for review without deleting their saved status or purchase/prep checks. The public shell adds allowlisted `plan-drag.js` and a fresh scoped cache version, retaining the existing public-only cache policy.

Read-only checks on the configured hosted project confirmed its current v1/v2/v3 validator and enabled household RLS. Synthetic moved-dinner snapshots were accepted in all three versions and an added private `journal` field was rejected in each. No production schema or record writes were performed. These validator checks do not establish live household sync or two-device acceptance; local sync/browser evidence is recorded in `VALIDATION.md`.

## Local configuration and deployment

Install packages with `npm ci --ignore-scripts`. Copy `.env.example` to ignored `.env.local`, then set the project's HTTPS URL and **publishable** `sb_publishable_…` key. The configured working copy already has this ignored file. Never put a database password, `sb_secret_…`, service-role key or personal access token there for the browser build. `scripts/config.cjs` rejects privileged keys and inappropriate project URLs.

`npm run build` produces an unconfigured, locked page when no configuration exists. `npm run build:pages` requires configuration and fails if it is missing. The workflow supplies the two GitHub Actions secrets only to the production build on `main`; PR tests use synthetic configuration. The generated `config.js` contains public client configuration. The official Supabase JS SDK is bundled locally with esbuild, retaining its MIT license; no runtime CDN is needed.

No push or Pages publication has been performed by this task. Deployment still requires authorized review/merge/publication as described in `DEPLOYMENT.md`.

## Data boundaries

Cooking revisions are stored separately in `itb_recipe_content`, keyed by household and recipe ID. The `household_recipe_content` migration was applied to the hosted project for the November 29 recipe review. Its strict content whitelist allows instructions, time, notes, explicit step references and measured on-hand ingredients; it cannot change purchased ingredients, component yields, source metadata, household plans or wellness records. Members can read only their current household's revisions. Anonymous access and client writes are denied; reviewed revisions are written administratively with an advancing revision. The 15 reviewed payloads are maintained in `recipes/week-1-content.json`, outside the public build allowlist.

The updated client reads these revisions after authorized bootstrap and before loading the application. Reload to receive newly published recipe content. Validated copies are stored in an account-and-household-scoped device key for offline use under an unexpired session. Authorization failures never use cached permission; malformed content is rejected before replacing recipes. A corrupt previous cache is retained in a recovery copy before a valid server refresh. Pantry measurements appear in both cooking layouts and copied recipes but are excluded from purchased-ingredient expansion. The household snapshot/export remains its existing explicit whitelist; database recipe revisions are separate and are not included in that JSON export.

The recipe database change was separate from the completion/shopping migrations, which were subsequently applied as recorded above. Neither operation publishes a new Pages shell. `supabase/tests/recipe-content.sql` exercises synthetic owner/member/outsider and revoked-member reads, anonymous/client-write denial, payload validation and revision guards in a rollback transaction.

| Table | Access |
| --- | --- |
| `itb_households` | Authenticated user can read their current household. |
| `itb_memberships` | User can read their own membership; membership writes require checked functions. |
| `itb_household_state` | Current members read/update only their household's shared plan, meal-day completion, portions, variations, pantry, groceries, weekly shopping status, prep and ratings. |
| `itb_wellness_state` | User reads/updates only their own progress, journal and experiment selections. Household membership never grants wellness access. |
| `itb_household_invites` | No direct client access. Owner can create a hashed, one-use invitation, expiring in seven days; authenticated recipient can redeem the code. |
| `itb_recipe_content` | Current household members can read reviewed cooking revisions; anonymous users, other households and revoked members cannot. Clients cannot insert, update or delete recipes. |

Anonymous users have no application table privileges and cannot bootstrap accounts. Security-definer functions use an empty search path and derive identity from `auth.uid()`. A new confirmed account bootstraps its own household with public seed defaults and blank private data. Signup never grants access to another household. Joining requires an invitation code and explicit user confirmation; private data stays with the user's account. An owner with other members cannot switch households. Invitation codes confer household access: share them deliberately and never commit them.

The database whitelists snapshot fields/types and limits each record to 1 MiB. The recipe engine additionally validates specific recipe IDs, dates, variations and nested content before applying client data. Household export always projects the shared whitelist. Server revisions must advance by exactly one; writes include the expected previous revision, preventing silent replacement of another device's update.

## Sign-in blocked by an older cached app

For a **blank local preview showing only the logo**, first check startup-file responses. On December 1, the long-running preview on port 8080 returned 404 for `pwa.js` and `plan-drag.js` while serving the rebuilt HTML and auth script. This produced `BankShell is not defined` before sign-in could render. A browser hard refresh cannot update a Node process's imported allowlist. Restarting the preview restored both files to 200; `npm start` now uses Node watch mode so later allowlist changes restart it automatically. Rebuild browser sources as usual. Do not clear local storage or site data for this failure. No database migration is needed; snapshot formats, validation, authorization, queues and private records are unchanged.

The message **“The server returned an invalid household record. Existing local data has been kept.”** is raised by `sync.js` after authentication and bootstrap, before any household/private device snapshots are replaced. An older v1-only client rejects a valid v2/v3 household after another device saves completion or shopping status. The December 1 investigation confirmed that the hosted household uses v3, the server accepts it, its field/type checks pass, and the current public `engine.js` matches the local compatible reader. Synthetic data reproduces rejection by the historical reader and acceptance by the current reader. This supports a stale client diagnosis for a previously used browser; the affected browser's own cache was not inspected.

Previously, worker registration and the update prompt lived in `app.js`, which loads only after household validation. A stale reader could therefore block access to its own update controls. `pwa.js` now handles public-shell registration, update notices and failures before sign-in, and the auth screen preserves those notices. The separate modern mobile-app meta tag addresses the console deprecation warning; it does not affect authentication.

**Persistence review: no database migration is needed.** Snapshot versions, defaults, strict client/server validators, household export fields, recipe records, grants, RLS, revision checks and account-scoped pending queues are unchanged. Only the public shell/update lifecycle changes, with a new allowlisted module and scoped cache version. An accepted update replaces public caches and reloads; local records, recovery copies and pending edits remain subject to the existing validation/conflict rules. No production database writes or shell publication were performed for this fix.

For an already stuck Chrome tab, open DevTools → **Application → Service workers**, find the registration scoped to `/in-the-bank/`, click **Update**, wait for installation, then **skipWaiting** if shown and reload. Alternatively, after an online visit has checked for the new worker, close every site tab and installed-app window, then reopen. Do not use **Clear site data**, delete local storage, or reset household data to dismiss this error. Once the revised shell is published/loaded, the **reload to update** link is also available while signed out or after a failed household load.

## Sync, offline use and conflicts

The queue fix is client-only. Each pending edit gets a unique device key under the existing account and household prefix, separated by household or wellness stream. The two-part snapshot remains readable for offline startup and older cached builds. A clean poll never rewrites it. The app saves a replacement draft before removing its predecessor and clears the acknowledged draft after saving the server revision. A valid dirty legacy snapshot is still recoverable.

Competing drafts for the same stream stop automatic upload. Use **Export device recovery copy** in Settings before explicitly loading the server version. Treat this file as private because it can include this account’s unsynced check-ins. The household export remains separately whitelisted. If a draft or backup cannot be saved, keep the editing tab open and export the affected data. An older build cannot see the new draft keys. Sync open tabs before updating. If a save fails, keep the tab open and export the pending work. Reload every tab and installed app before resuming edits.

An older tab can write the pending snapshot after the updated app has started. Before replacing that snapshot or retrying a save, the updated client checks for an older edit without a draft key. It preserves a different edit separately, stops the affected upload and offers both versions for recovery. A matching edit at the same revision needs only one save. If a conditional update finds no row, a fresh authorized read can confirm that the exact payload is already saved at the next revision. A different value or a later revision still requires review. Loading the server copy stops if another edit arrives during confirmation. When storage cannot hold both versions, leave the page open and export the recovery copy. Two tabs that both still run the old code can overwrite one another before the new app sees either edit.

Successful registration replaces the credential form with a focused **Check your email** screen, showing the confirmation next step and a return-to-sign-in button. The password field is removed. Registration failures retain a usable form and visibly focus the error. Password recovery uses the same clear confirmation pattern without revealing whether an address has an account.

Household and private snapshots save and retry independently. Pending edits are persisted immediately; saves are debounced and other-device changes are checked about every 15 seconds while visible, or using Settings → Sync now. This is polling, not a realtime subscription. A conflicting revision keeps the device's edits, pauses that record's writes and displays recovery instructions. Export the device copy before explicitly choosing **Load server version**. There is no automatic field merge.

Device cache keys include the user ID, and shared cache keys also include the household ID. Previous `in-the-bank:v1` and `in-the-bank:private:v1` records remain untouched. Settings offers separate, confirmed imports when those records exist in the same browser origin. Private check-ins are never automatically uploaded. Household import replaces the shared plan and therefore affects members. Private JSON file import remains future work.

An installed/cached shell can reopen with a previously signed-in, unexpired session and validated account-scoped snapshots when the network is unavailable. First sign-in, confirmation, recovery and session refresh require internet. Expired sessions lock the UI. Authorization/database errors do not fall back to cached permissions. Unsynced records stay on the device for retry after sign-in. Malformed pending copies are preserved separately with an export action; storage failures remain visible.

The service worker caches only public allowlisted files, including the SDK/configuration. Supabase API responses, sessions and private records never enter its cache. Device local storage, including the SDK session and offline records, is unencrypted. Sign-out locks the UI and removes the active SDK session; account-scoped records are retained for offline retry after signing back in. Anyone with access to that browser profile can inspect its local storage. Revoking server access cannot erase previously downloaded copies.

## Evidence and remaining work

`supabase/tests/access-control.sql` passed six live checks using three synthetic identities in a transaction that ends with `ROLLBACK`. It exercises anonymous denial, independent households, cross-user wellness denial, membership escalation denial, owner/member invitations, invite replay denial, shared updates, snapshot constraints and revision guards. No test accounts/records remain. Anonymous HTTP requests using only the publishable key also returned 401 for all five application tables. Email settings were checked without changing them.

Node tests cover account-scoped queues, offline retries, independent failures, conflicts, edits during saves, remote refresh and malformed-data recovery. Chromium/WebKit auth tests run the real auth/app/sync code against a fake SDK transport, without sending email or creating real credentials. One confirmed real-account sign-in was also observed in the local preview. Two-person acceptance and real password-recovery delivery remain separate checks.

Before calling v0.2 complete: exercise two confirmed accounts on separate devices, add owner-facing member removal/invite revocation, provide account/data deletion and complete backup restoration. Use a new SQL migration for each server change. Do not weaken email confirmation or RLS to simplify testing.

References: [Supabase publishable keys](https://supabase.com/docs/guides/getting-started/api-keys), [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Auth return URLs](https://supabase.com/docs/guides/auth/redirect-urls), [sessions](https://supabase.com/docs/guides/auth/sessions), [GitHub Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).

## Program sync and recovery

The [program client](../program-client.js) keeps original households on their existing 26-day contract. [Spec 006](../specs/006-dynamic-plan-views/README.md) gives active programs the same five tabs with run-specific week and day controls. When only one header has upgraded, shared changes use the household’s current format and the private history remains unlinked and exportable. The app never initiates a conversion. The [storage contract](PROGRAM_STORAGE.md) covers the separate migration order and the limits of same-household restore.

The new queue records the exact command, request UUID, account, household, original run and expected revision before sending. Shared and private changes retry independently. A failed response keeps the operation for retry with its original ID. Concurrent edits, changed program IDs and pending copies from earlier app versions remain on the device for review. The app never assigns a previous journal to a new plan by date alone.

For an active program, open **Settings → Backups, sync & sign out**. An account with no active program opens directly in recovery. Export the device recovery copy before choosing **Load server version**. Keep this export private. It can contain personal records and competing drafts. Loading the server copy checks for new edits before removing the reviewed copies. A full household backup is separately validated and cannot contain check-ins. Export private progress separately.

Only a network failure with an unexpired signed-in session allows cached startup. An access denial invalidates the offline identity and locks the view. Signing out, denial or expiry leaves pending data scoped to the original account. Browser storage remains unencrypted. If a save fails, keep the page open and export before closing it.

## Release candidate testing

See [hosted staging](PROGRAM_STORAGE.md#hosted-staging) for the isolated project's migration history and [Level 2](VALIDATION.md#hosted-level-2) for the synthetic-account checks. The production migration history above does not apply to that project.
