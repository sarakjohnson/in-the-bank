# Contributing to In the Bank

Keep the vanilla HTML/CSS/JavaScript PWA and follow [AGENTS.md](AGENTS.md), the [design system](docs/DESIGN_SYSTEM.md) and [UX patterns](docs/UX_PATTERNS.md). Before changing behavior, read [requirements](docs/REQUIREMENTS.md), [roadmap](docs/ROADMAP.md) and [review](docs/REVIEW.md). The user's current request takes priority over reference documents.

## Start and verify a change

Pull the latest work before starting, coordinate with anyone using the same checkout/database, and preserve uncommitted changes. Use a `codex/` branch for new work. Do not reset, stash or overwrite someone else's active work to make a pull succeed.

Keep each change on its own branch and open a pull request targeting `main`. Do not push commits directly to `main`; merge changes through their PRs. When a checkout contains other active work, use an isolated checkout or worktree and include only the files and changes intended for that PR.

Use Node 22 or later and the pinned dependencies in `package-lock.json`:

```sh
npm ci --ignore-scripts
npm test
npm run build
npx playwright install chromium webkit
npm run test:browser
```

Configure only the public Supabase URL and publishable key in ignored `.env.local`; see [authentication setup](docs/AUTHENTICATION.md). `npm start` serves the built allowlisted files on port 8080. Rebuild after source changes. Check both `/` and `/in-the-bank/`, all four plan weeks and five tabs at narrow phone widths. Run `npm run test:artwork` for painting/catalog changes. Keep the physical-device checks in [validation](docs/VALIDATION.md); browser emulation does not establish iPhone installation or two-person acceptance.

The preview runs in Node watch mode so server/build-allowlist changes restart it automatically. Before handing off a local build, verify newly added shell files return 200 and match `dist/` on the actual running preview, then reload it in a disposable browser profile and check for startup errors. Rebuilding files and testing a separate server do not establish that an older process on port 8080 has the current allowlist. Restart a pre-watch server explicitly; a browser hard refresh cannot restart it. Preserve site data, private records and pending edits during recovery.

## Show visible changes with a GIF

For every new or changed user-facing interaction, record a short GIF of the implemented application and include it in the handoff and PR description. Show the starting state, the actual clicks/taps or drag, and the resulting state. Include dependent updates where relevant, such as a moved dinner and both following lunches. Keep the pointer visible, pause long enough to read the result, and use a narrow phone viewport for phone-first flows. Captions may explain the action; they must not replace or fabricate application behavior.

Use a disposable browser profile and synthetic data with the existing Playwright setup. Keep the production sign-in and authorization behavior intact; an isolated local demo fixture can follow the browser tests' synthetic-data approach. Never record real accounts, credentials, private records or browser/desktop notifications. GIF capture supplements the required tests and does not establish physical-device or live-sync acceptance.

Save recordings and temporary frames in ignored `test-results/` (for example, `test-results/dinner-moves-demo.gif`), visually review the completed animation, and embed or link the GIF in the final response. Attach it to the PR when PR publication is authorized. Keep browser artifacts out of commits and the public-shell allowlist; do not publish a recording merely to obtain a shareable URL. Documentation-only or nonvisual changes do not need a GIF; briefly state when no visible workflow applies.

## Review persistence whenever functionality changes

Every feature or behavior change needs a persistence review before it is considered complete. State explicitly in the review whether it needs a database migration and why. A purely visual change may need none. A new field inside an existing JSON record can require a migration even when no table or column changes.

Review the entire path together:

- `engine.js` / `state.js`: defaults, accepted versions, validation, imports and the explicit household-export whitelist.
- `sync.js` / `auth.js`: account-scoped offline queues, optimistic revisions, conflicts and authorized loading.
- Supabase: JSON validators such as `public.itb_valid_snapshot`, check constraints, tables, functions, triggers, grants and RLS policies.
- Other persisted formats, including the separately validated recipe-content records and device-only UI state.
- Tests, deployment order, older cached clients and recovery of pending edits.

Completion and shopping previously failed because the browser wrote v2/v3 snapshots while the server still accepted only v1. A feature is not ready for release merely because device-local saves or fake-SDK browser tests pass.

## Make a schema change

1. **Inspect the target first.** Confirm the project/environment, latest Git changes, live schema and migration history. Read relevant logs and security/performance/health advisors. Consult current Supabase docs and changelog. Coordinate database writers so another change cannot replace the same function concurrently.
2. **Prepare the smallest compatible migration.** Use the Supabase CLI's `supabase migration new descriptive_name` to create a migration in `supabase/migrations/`; inspect `supabase --version` and the relevant `--help` first. The CLI is a separate developer prerequisite, not an app dependency. Develop against a disposable local/staging database. With MCP, use raw SQL for local iteration and `apply_migration` for the reviewed hosted DDL; never experiment on production.
3. **Update the client and server contract together.** When adding a household snapshot version, preserve existing supported versions, require the new fields only for that version and reject unknown/malformed fields. Keep stable record identifiers and saved recipes. Do not copy private journals, banking or experiments into household records or exports. If a backfill is necessary, make its scope, preservation rules and recovery explicit in a separate reviewed operation.
4. **Keep authorization intact.** Enable RLS on new exposed tables and grant only the required operations. Check household membership for shared records and `auth.uid()` ownership for private records. Update policies need both `USING` and `WITH CHECK`, plus the necessary read policy. Preserve revision guards. Do not add `SECURITY DEFINER` to work around a permission error or expose privileged keys in the browser.
5. **Add meaningful SQL checks.** Put synthetic tests in `supabase/tests/`. Cover old/new formats, missing/unknown fields, invalid values, authorized owner/member writes, anonymous/outsider denial, private isolation and stale revisions. Use a transaction ending in `ROLLBACK` so no test identities or records persist. Keep these checks separate from Node and browser tests, which do not run against the live database.
6. **Review the SQL and recovery plan.** Inspect generated diffs, grants, function privileges and search paths. Keep migrations forward-only after application; corrections get a new migration. Prefer additive changes, and retain readers for data that has already been written. Never remove new fields or downgrade the validator simply to make an old shell work.

The current repository has SQL migrations/tests but no checked-in local Supabase stack configuration. Set up a disposable development stack following the current CLI documentation before running resets. Run SQL tests against a confirmed test database, for example:

```sh
psql "$ITB_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/access-control.sql
psql "$ITB_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/completion-driven-plan.sql
psql "$ITB_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/shopping-status.sql
psql "$ITB_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/recipe-content.sql
```

Never reset the hosted database. Never include credentials, real journal data, exports or private backups in migrations, fixtures or logs.

## Apply and release in order

Production schema changes and website publication are separate actions. Prepare and test the migration first; apply it when the user's request or release authorization covers that environment. Do not ask again for an already authorized change. A request for local implementation, a commit or deployment preparation alone does not authorize a production migration or publication.

Before applying anything, compare local migrations with the target's history. This project has legacy changes applied outside migration tracking, and hosted MCP timestamps differ from some original local filenames. See the recorded mappings in [authentication/storage documentation](docs/AUTHENTICATION.md). **Do not run a blanket `db push`, replay the baseline or repair migration history blindly.** Reconcile definitions and versions with the database owner before adopting bulk CLI deployment. A history repair records an already verified change; it does not apply SQL. Preserve reviewed migration SQL and record any filename/history mapping.

For an authorized deployment:

1. Apply each reviewed migration in dependency order to the intended environment, recording its actual remote version. Stop on failure; inspect the error rather than retrying unrelated operations.
2. Verify old/new record acceptance and real database writes using synthetic rollback fixtures with the appropriate roles. Check grants, RLS, revision guards and advisors again. Document pre-existing advisory findings separately from new ones. Do not claim live household sync or two-device acceptance from a validator-only query.
3. Run `npm test`, `npm run build` and `npm run test:browser` for persistence, PWA or primary UI changes. Include offline/reconnect/conflict checks, not just the happy path.
4. Update [authentication/storage](docs/AUTHENTICATION.md), [validation evidence](docs/VALIDATION.md) and release instructions with what was actually applied, tested and still pending. Include the migration, client contract changes and tests in the same review.
5. Release the compatible public shell only after the database accepts its writes and publication is authorized. Bump the current cache version in `sw.js` for public-shell changes. Build only the explicit public-file allowlist; migrations, recipes under review, documentation and private artifacts are not website assets.
6. Verify the authorized hosted release and reconnect behavior. Pending device changes must remain recoverable until successfully synced or explicitly resolved. Never clear storage or load the server copy merely to dismiss a sync error.

CLI targeting and consent flags vary by major version. In v3, database commands default to local and hosted operations require an explicit remote target and confirmation. Inspect installed-version help and name the intended project; do not copy an old deployment command or add unattended consent flags without an authorized release.

For rollback, release a compatible client with a fresh worker cache version. Once v2/v3 data exists, an older v1-only shell/validator is not a safe rollback. Preserve records and ship a corrective migration when needed.

## Keep the review safe and useful

Stage explicit paths, review the staged diff and exclude `.env*`, tokens, medical records, journal entries, household exports, browser artifacts and `design/private-reference/`. Explain the user-visible result, migration requirements, verification and remaining limits. Do not push or publish without authorization.

References: [Supabase migration workflow](https://supabase.com/docs/guides/deployment/managing-environments), [local development](https://supabase.com/docs/guides/local-development/overview), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [CLI v3 targeting changes](https://supabase.com/changelog/supabase-cli-v3).
