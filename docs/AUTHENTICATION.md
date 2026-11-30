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

## Local configuration and deployment

Install packages with `npm ci --ignore-scripts`. Copy `.env.example` to ignored `.env.local`, then set the project's HTTPS URL and **publishable** `sb_publishable_…` key. The configured working copy already has this ignored file. Never put a database password, `sb_secret_…`, service-role key or personal access token there for the browser build. `scripts/config.cjs` rejects privileged keys and inappropriate project URLs.

`npm run build` produces an unconfigured, locked page when no configuration exists. `npm run build:pages` requires configuration and fails if it is missing. The workflow supplies the two GitHub Actions secrets only to the production build on `main`; PR tests use synthetic configuration. The generated `config.js` contains public client configuration. The official Supabase JS SDK is bundled locally with esbuild, retaining its MIT license; no runtime CDN is needed.

No push or Pages publication has been performed by this task. Deployment still requires authorized review/merge/publication as described in `DEPLOYMENT.md`.

## Data boundaries

| Table | Access |
| --- | --- |
| `itb_households` | Authenticated user can read their current household. |
| `itb_memberships` | User can read their own membership; membership writes require checked functions. |
| `itb_household_state` | Current members read/update only their household's shared plan, portions, variations, pantry, groceries, prep and ratings. |
| `itb_wellness_state` | User reads/updates only their own progress, journal and experiment selections. Household membership never grants wellness access. |
| `itb_household_invites` | No direct client access. Owner can create a hashed, one-use invitation, expiring in seven days; authenticated recipient can redeem the code. |

Anonymous users have no application table privileges and cannot bootstrap accounts. Security-definer functions use an empty search path and derive identity from `auth.uid()`. A new confirmed account bootstraps its own household with public seed defaults and blank private data. Signup never grants access to another household. Joining requires an invitation code and explicit user confirmation; private data stays with the user's account. An owner with other members cannot switch households. Invitation codes confer household access: share them deliberately and never commit them.

The database whitelists snapshot fields/types and limits each record to 1 MiB. The recipe engine additionally validates specific recipe IDs, dates, variations and nested content before applying client data. Household export always projects the shared whitelist. Server revisions must advance by exactly one; writes include the expected previous revision, preventing silent replacement of another device's update.

## Sync, offline use and conflicts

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
