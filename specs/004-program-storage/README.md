---
status: complete
created: 2026-12-20
priority: high
tags:
- v0.3.0
- storage
- work
depends_on:
- '002'
parent: '001'
created_at: 2026-12-20T21:19:25.958761Z
updated_at: 2026-12-20T22:28:24.844582Z
completed_at: 2026-12-20T22:28:24.844582Z
transitions:
- status: in-progress
  at: 2026-12-20T22:13:40.441038Z
- status: complete
  at: 2026-12-20T22:28:24.844582Z
---
# Persist runs and protect legacy records

## Overview

The current snapshot validator rejects Day 27 and Week 5. Run history must survive without putting an ever-growing plan inside the existing 1 MiB record.

## Requirements

- [x] Define the next version of household and private records with explicit field lists and matching browser and database validators. Keep v1–v3 and original private records readable. Introduce an active-run reference, revisioned run metadata and bounded week records. Partition long private histories by user and run.
- [x] Add a forward migration for new tables, checks, grants and policies. Enforce membership for household rows, user ownership for private rows and a single active run per household. Reject stale writes and invalid cross-run references atomically.
- [x] Attach existing data on first explicit upgrade using the identities from 002. Preserve original week groups, checks, portions, manual items, ratings, pantry, overrides, signatures and completion. Never turn banked days into shared completion. Prevent a legacy writer from downgrading an upgraded run.
- [x] Support revision-checked append, activation and archival as all-or-nothing operations. Specify request IDs for safe retries and how each new record is read, exported and recovered.

## Non-goals

Publishing the client, destructive backfill or sending old device journals to the server.

## Acceptance criteria

- [x] Rollback SQL fixtures verify legacy reads, week five, duplicate runs, bad IDs, unknown fields, oversize records, stale revisions and retry. Anonymous, unrelated and removed users cannot access the rows. A member can edit the plan but cannot read another journal.
- [x] Two simultaneous upgrade requests create one run. A simulated failure leaves the original usable. A long program spanning multiple records loads its current week without loading full history.

## Reference

`state.js`, `engine.js` (`validImport`, `householdSnapshot`), `supabase/migrations/` (`itb_valid_snapshot`, `itb_bootstrap`), `supabase/tests/`. Follow the migration order in `CONTRIBUTING.md`.

## Implementation and verification

The [storage contract](../../docs/PROGRAM_STORAGE.md) documents the proposed forward migration, v4 household and v2 private headers, bounded week records, request IDs, backups and recovery. [Browser codecs](../../program-storage.js) and [rollback fixtures](../../supabase/tests/program-storage.sql) cover legacy projection, access boundaries, validation and failed transactions. There is no automatic upgrade or client rollout.

## Handoff

On [PR #6](https://github.com/sarakjohnson/in-the-bank/pull/6), [PostgreSQL 17](https://github.com/sarakjohnson/in-the-bank/actions/runs/50688332854) passed five rollback suites, 62 validator comparisons, three legacy projections and the two-session race. Exactly one run committed. [CI](https://github.com/sarakjohnson/in-the-bank/actions/runs/50688332784) passed 71 Node tests, artwork, build, Chromium and WebKit. Verify role ownership and real Supabase Auth on staging before enabling writes in 005.