# Program storage · spec 004

This is a proposed forward migration. It does not run during a build or at sign-in. No production change is part of this PR. Continue using the current client and validators until the migration has been reviewed and verified in the target environment. Coordinate upgraded clients and offline recovery in spec 005 before enabling upgrades.

## Reading a plan

Use the existing authenticated bootstrap with a legacy initial household. Read the returned household and wellness revisions independently. Validate every fetched record with `BankProgramStorage.createStorage({ recipes, dinners, reviewed }).valid(kind, data, context)`. The new module is for the next client and is outside the current shell.

| Record | Read and recovery contract |
| --- | --- |
| Household state | Versions 1–3 keep their existing contract. Version 4 contains only `activeRunId`, portions, pantry, ratings and the version. A null pointer means all runs are archived. Its revision guards every shared command. |
| Program runs | Filter `itb_program_runs` by household and run. Preserve `meta`, `revision` and `week_count`. The only active run is the one referenced by the household. All others are read-only. |
| Program weeks | Filter `itb_program_weeks` by household and run, then order by zero-based `position`. For current progress request `is_open=true` with limit one. If empty, load the last week for the finish view. Read adjacent weeks as needed for leftovers. |
| Recipe pins | Load `itb_program_recipes` for the same household and run. Apply these immutable reviewed rows to seed revision 1. Keep the original seed release available for replay. |
| Wellness state | Legacy records have bank, journal and experiments. Version 2 stores experiments and unresolved bank and journal keys. Its revision guards only this user's private commands. |
| Private weeks | Read `itb_private_weeks` for the signed-in user and run. Keep the week ID, data and revision. Missing rows mean no logs. Account history survives household changes and is never joined into a shared export. |

The validator context names `householdId`, `runId` and, for a personal week, its validated shared `week`. A week has 1–8 days. IDs are scoped by household and run as in spec 002. Local ID segments use up to 96 ASCII letters, digits, underscores or hyphens and begin with a letter or digit. Titles and themes allow 120 UTF-16 code units. Records are capped at 1 MiB of PostgreSQL JSONB text. Long runs add rows. They never enlarge an array on the household header.

## Atomic commands

Call `itb_program_write(household, expected_revision, request_id, command)` as an authenticated member. Supply the **header** revision for the affected stream. A successful command returns the next revision. Refresh the header and changed rows. Per-run and per-week revisions help detect out-of-date reads. A single household revision covers swaps across multiple weeks.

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

## Export and recovery

For a consistent shared backup, read the household header, page through its runs, pinned recipe rows and ordered weeks, then recheck the header revision. Restart the read if it changed. Whitelist the shared fields listed above and validate scope, IDs, revisions, counts and record shapes. The first `templateWeeks` definitions reconstruct the pinned template. Appended weeks follow it. The pure `project` helper keeps private records separate. Export wellness and private weeks independently for the current account, checking its own header revision. Preserve unresolved keys even when the original household is unavailable. Internal slot keys and request receipts are server bookkeeping and must stay out of backups.

If a fetch, upgrade, validation or save fails, retain the original and pending copies. A failed transaction rolls back its rows and receipt. Retry lost responses with the same request UUID. Preserve backups before an explicit restore. A compatible client must revalidate the complete backup before restoring shared and private streams separately. Spec 005 implements transport, offline conflict handling and backup UI. Never downgrade upgraded records to make a cached client work.

## Verification and release

Run `npm test` and `bash scripts/test-program-storage.sh` from the repository root with Docker available. The latter starts a disposable network-isolated PostgreSQL 17 database and installs a minimal Auth fixture. It checks historical migrations, rollback tests, client/SQL parity and two concurrent upgrade sessions. Never run the support bootstrap on a real project.

The new migration creates a non-login, RLS-bound writer role. Only the guarded function in the unexposed `itb_program` schema runs as that role. The public RPC uses caller privileges. Verify role creation and ownership transfer on staging. Keep the internal schema outside the Data API. Follow [the deployment order](../CONTRIBUTING.md) and [recorded migration mappings](AUTHENTICATION.md) before applying only the new migration with separate authorization. Verify actual Supabase Auth, grants, RLS, client compatibility and rollback fixtures before rollout.
