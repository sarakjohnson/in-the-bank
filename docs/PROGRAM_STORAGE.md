# Program storage · spec 004

These forward migrations remain separate from app publication. No build or sign-in runs them. The [Spec 005 client](../program-client.js) reads both generations of data. Upgrades remain paused. Never open the gate as part of an app update.

## Upgrade hold and historical replay

After the actor binding migration, `20261221195228_guard_upgrades_and_preserve_run_settings.sql` blocks both shared and private upgrade transitions on the server. SQLSTATE `55000` rolls back the whole request. No client flag can enable upgrades. Legacy edits still work. Keep program migrations off production while legacy readers are in use. Where earlier program migrations already exist, this guard takes effect only once the new migration has been separately applied and verified.

Only a future reviewed migration should open the gate after spec 005 has demonstrated compatible readers, pending-edit recovery and mixed-client behavior. The trigger overrides in the rollback tests and disposable concurrency cluster are test fixtures only. Never disable the guards on a live project to run a test.

The same migration adds `archived_household` to each run. Switching active runs or explicitly archiving saves the previous validated v4 header in the same transaction. Active runs continue to use the live header. A historical row without a saved header cannot be replayed exactly. Never substitute current portions or pantry items. The snapshot describes the settings at retirement. It does not reconstruct individual serving changes made earlier in that run.

For an archive, pass the following shared fields to `restoreArchive(run, weeks, pins)` in `program-storage.js`. Fetch all pages and check the enclosing household revision before and after the read. Preserve these fields in the shared backup. Use the original seed catalog and the archived recipe pins, including an empty array for runs without revisions.

| Source | Selected columns |
| --- | --- |
| `itb_program_runs` | `household_id, run_id, meta, revision, week_count, archived_household` |
| `itb_program_weeks` | `household_id, run_id, position, revision, data` ordered by position |
| `itb_program_recipes` | `household_id, run_id, recipe_id, revision, content` |

The result is an immutable program for `createProgramEngine`. Missing weeks, a mismatched pointer or scope, unexpected fields and invalid records stop replay. Private records stay outside this path.

## Reading a plan

Use the existing authenticated bootstrap with a legacy initial household. Read the returned household and wellness revisions independently. Validate every fetched record with `BankProgramStorage.createStorage({ recipes, dinners, reviewed }).valid(kind, data, context)`. The public shell includes the codecs. Only the authenticated client loads program rows. On a current-week read, fetch the first open position or the last position when complete, then load that week and available neighbors, pinned recipes and the viewer's corresponding private records. Recheck both header revisions before caching. On a mixed-version account, keep the shared plan on its current contract and offer a separate private export. Do not infer links to legacy journal entries.

| Record | Read and recovery contract |
| --- | --- |
| Household state | Versions 1–3 keep their existing contract. Version 4 contains only `activeRunId`, portions, pantry, ratings and the version. A null pointer means all runs are archived. Its revision guards every shared command. |
| Program runs | Filter `itb_program_runs` by household and run. Preserve `meta`, `revision` and `week_count`. The only active run is the one referenced by the household. All others are read-only. |
| Program weeks | Filter `itb_program_weeks` by household and run, then order by zero-based `position`. For current progress request `is_open=true` with limit one. If empty, load the last week for the finish view. Read adjacent weeks as needed for leftovers. |
| Recipe pins | Load `itb_program_recipes` for the same household and run. Apply these immutable reviewed rows to seed revision 1. Keep the original seed release available for replay. |
| Wellness state | Legacy records have bank, journal and experiments. Version 2 stores experiments and unresolved bank and journal keys. Its revision guards only this user's private commands. |
| Private weeks | Read `itb_private_weeks` for the signed-in user and run. Keep the week ID, data and revision. Missing rows mean no logs. Account history survives household changes and is never joined into a shared export. |

The validator context names `householdId`, `runId` and, for a personal week, its validated shared `week`. A week has 1–8 days. IDs are scoped by household and run as in spec 002. Local ID segments use up to 96 ASCII letters, digits, underscores or hyphens and begin with a letter or digit. Titles and themes allow 120 UTF-16 code units. Records are capped at 1 MiB of PostgreSQL JSONB text. Long runs add rows. They never enlarge an array on the household header.

## Week navigation and offline use

Spec 006 adds no database fields or migration. The authenticated reader pages through the active run’s week IDs, day definitions, overrides and completion flags. This index supplies global day numbers, meal previews and cross-week lunch calculations. The signed-in user’s bank flags are read separately, including their original painting when available. The index scales with the menu. It excludes grocery and prep details, journal text and archived meal plans.

Load full rows for the current week and its immediate neighbors, visible weeks and weeks referenced by pending edits. Before opening a distant week or swapping with one, fetch and validate the complete destination and check both header revisions again. Never save an index entry as a week. Cross-week swaps send both complete records in one `edit`. Portions, ratings and pantry changes use the existing `settings` command. Private check-ins and tiles use `private-save` with the signed-in user’s own week. Household restore still excludes all private records.

An offline session can edit fully cached weeks. Opening another week requires a connection. A device with only an older 005 window keeps its recovery options and needs a successful refresh to build the index. The client reads the original queue keys and revalidates pending operations, including weeks edited in another tab. If a picker or week request goes stale, sync before retrying. Keep any device recovery export private.

## Atomic commands

Once upgrades are enabled, call `itb_program_write(household, expected_revision, request_id, command)` as an authenticated member. Supply the **header** revision for the affected stream. A successful command returns the next revision. Refresh the header and changed rows. Per-run and per-week revisions help detect out-of-date reads. A single household revision covers swaps across multiple weeks.

Generate one request UUID per intent before sending. Retain it with the exact payload, account, household and original revision through retries. An identical retry returns the first revision even after later writes. Reusing the UUID with different arguments fails. A stale revision (SQLSTATE `40001`) requires review of the pending changes before a new command. Never retry as another account. Limit a command to 8 MiB of JSONB text.

| Action | Remaining command fields | Effect |
| --- | --- | --- |
| `upgrade` | None | Explicitly derive the four original weeks and aliases from the locked legacy household, pin reviewed recipes and write v4. No private data is read. |
| `append` | `runId`, `weeks` | Add fresh weeks in order to the active run. Reject duplicate slots across the entire run. |
| `edit` | `runId`, `weeks` | Replace complete affected weeks together. Preserve original day definitions and IDs. Store swaps in overrides. |
| `settings` | `household` | Replace validated v4 settings with the same active pointer. |
| `activate` | `runId`, `meta`, `weeks` | Create a fresh run, freeze its recipe revisions and archive the prior run in the same transaction. |
| `archive` | `runId` | Clear the pointer to the named active run and retain history. |
| `private-upgrade` | `sourceHouseholdId` | Link the caller's existing **server** records only with confirmed provenance. Pass null if unknown. Preserve unmatched keys. No device journal is uploaded. |
| `private-save` | `runId`, `week` | Replace one personal week for the caller and active run. Use the wellness revision. |
| `restore` | `backup` | Restore an approved household backup under the current household revision. Requires the forward migration below. |

## Export and recovery

Apply `20261221201710_restore_shared_program_backup.sql` only after the actor binding and archive guard migrations, with separate authorization for the target. Follow it with `20261221203411_match_program_label_validation.sql` so titles and themes follow the same whitespace rules in the app and the database. It preserves existing rows. An older record with an unreadable title needs review before use.

The restore command uses the existing membership check, writer, revision lock and retry receipt. It accepts only an already-upgraded target and never converts a legacy household. The server preserves existing archives, identities, program structure and reviewed recipe pins. Missing runs may be reconstructed under their original IDs. A backup cannot overwrite a different active run, remove later weeks, republish unreviewed recipes, or alter any private row.

The shared format `in-the-bank.household` version 1 contains only the household ID, source revision, validated household header and runs. Each run includes its ID, revision, metadata, saved archive header or null, week count, ordered week data and pinned recipe content with revisions. The receiver validates the entire graph before previewing counts and the active run. Explicit confirmation downloads the previous household before queuing a restore. Keep that download. Atomic restores are subject to the 8 MiB command limit and available local storage. Export remains possible above that limit. A rejected restore never partially updates the server.

The separate `in-the-bank.private` file is for the signed-in user. Neither private backups nor device recovery files are household restore inputs. Portable menu interchange is a separate feature.

For a consistent shared backup, read the household header, page through its runs, pinned recipe rows and ordered weeks, then recheck the header revision. Restart the read if it changed. Whitelist the shared fields listed above and validate scope, IDs, revisions, counts and record shapes. The first `templateWeeks` definitions reconstruct the pinned template. Appended weeks follow it. The pure `project` helper keeps private records separate. Export wellness and private weeks independently for the current account, checking its own header revision. Preserve unresolved keys even when the original household is unavailable. Internal slot keys and request receipts are server bookkeeping and must stay out of backups.

If a fetch, upgrade, validation or save fails, retain the original and pending copies. A failed transaction rolls back its rows and receipt. Retry lost responses with the same request UUID. Preserve backups before an explicit restore. A compatible client must revalidate the complete backup before restoring shared and private streams separately. Spec 005 implements transport, offline conflict handling and backup UI. Never downgrade upgraded records to make a cached client work.

## Verification and release

Run `npm test` and `bash scripts/test-program-storage.sh` from the repository root with Docker available. The latter starts a disposable network-isolated PostgreSQL 17 database and installs a minimal Auth fixture. It checks historical migrations, rollback tests, client/SQL parity and two concurrent upgrade sessions. Never run the support bootstrap on a real project.

The new migration creates a non-login, RLS-bound writer role. Only the guarded function in the unexposed `itb_program` schema runs as that role. The public RPC uses caller privileges. Verify role creation and ownership transfer on staging. Keep the internal schema outside the Data API. Follow [the deployment order](../CONTRIBUTING.md) and [recorded migration mappings](AUTHENTICATION.md) before applying only the new migration with separate authorization. Verify actual Supabase Auth, grants, RLS, client compatibility and rollback fixtures before rollout.

## Hosted staging

The isolated In the Bank Staging database was initialized from an empty project. The first six migrations ran in order. Its managed Auth schema does not grant postgres the right to grant USAGE to the program writer. The original writer failed during its first call to `auth.uid()` despite the requested grant. The new forward migration binds that lookup at definition time in a SQL-standard, security-invoker helper. The non-login writer still runs with RLS and cannot look up objects in the Auth schema by name. No historical migration or client format changed.

For a new rollout, apply `20261221183214_bind_program_actor.sql` after `20261220221423_program_storage.sql` before enabling any program writes. The former requires the original writer definition and aborts on an unexpected declaration. The disposable PostgreSQL test now revokes writer access to the Auth schema before running the rollback suites. Staging passed the program rollback suite after this fix. Production remains separate.

| Repository migration | Hosted staging version |
| --- | --- |
| 202611290001_household_auth | 20261221181300 |
| 20261130010726_harden_automatic_rls_function | 20261221181304 |
| 20261130012748_completion_driven_plan | 20261221181307 |
| 20261130014202_shopping_status | 20261221181310 |
| 20261130033342_household_recipe_content | 20261221181314 |
| 20261220221423_program_storage | 20261221181319 |
| 20261221183214_bind_program_actor | 20261221183233 |

The security advisor flagged authenticated execution of the existing bootstrap, household lookup, invite and join functions. These are intentional entry points. The rollback checks cover anonymous denial, membership, isolation and invitation replay. The invite table deliberately has no direct client policy. Index recommendations remain for review as data grows. The actor helper is outside public and unavailable to the anonymous and authenticated roles.
