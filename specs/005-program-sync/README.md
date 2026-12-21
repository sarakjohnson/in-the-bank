---
status: complete
created: 2026-12-20
priority: high
tags:
- v0.3.0
- sync
- work
depends_on:
- '003'
- '004'
parent: '001'
created_at: 2026-12-20T21:19:25.988031Z
updated_at: 2026-12-21T20:36:46.891885Z
completed_at: 2026-12-21T20:36:46.891885Z
transitions:
- status: in-progress
  at: 2026-12-21T20:16:10.640960Z
- status: complete
  at: 2026-12-21T20:36:46.891885Z
---

# Upgrade clients, offline edits and household backups safely

## Overview

An older cached client once failed at sign-in after the server accepted a newer record. A household must be able to upgrade without losing a partner’s pending edit.

## Requirements

- [x] Load the active run and required adjacent weeks before use. Validate remote, cached and imported records before replacing any copy. Preserve legacy readers, recovery exports and independent saves for private and shared data.
- [x] Scope cached records and operations by account, household where shared, run and revision. Restore unexpired offline sessions only on network failure. Block unauthorized reads and surface out-of-date client, quota and save errors.
- [x] On reconnect, detect concurrent or archived-run edits, show the affected run and preserve local work for explicit resolution. Never replay an old change into a new plan.
- [x] Version the full household backup with a positive field list, all required shared references and no personal data. Preview scope and require confirmation for restore. Keep program interchange separate.

## Non-goals

Automatic conflict merges or storing authenticated responses in the service worker.

## Acceptance criteria

- [x] Simulate v1, v2 and v3 pending copies, an old cached shell, a second-device edit and revoked access in `tests/sync.test.cjs` and `tests/auth.browser.cjs`. Verify no lost edits or downgrade.
- [x] Round-trip a 33-day household with history. Malformed or private fields fail before writes. Verify authorized SQL and client compatibility before enabling upgraded writes.

## Reference

`auth.js` (`start`), `sync.js` (`Store`, `flush`, `pull`, `useServer`), `app.js` (`save`, `importLegacy`), `pwa.js`, `sw.js`. Uses 004. Recheck schema changes against `docs/AUTHENTICATION.md`.

## Handoff

The [assessment](../../docs/release-reviews/2026-12-21-5ee9c86.md) records the compatibility, recovery, rollback and signed-in restore tests. [Program storage](../../docs/PROGRAM_STORAGE.md) covers the required restore and label migrations. No hosted migrations or deployment were performed. Both upgrade guards stay closed. Spec 006 should build on the authenticated current-week reader and independent operation queues in `program-client.js`.
