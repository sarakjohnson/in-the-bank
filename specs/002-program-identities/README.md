---
status: complete
created: 2026-12-20
priority: high
tags:
- v0.3.0
- programs
- work
parent: '001'
created_at: 2026-12-20T21:17:57.738400Z
updated_at: 2026-12-20T21:50:32.844473Z
completed_at: 2026-12-20T21:50:32.844473Z
transitions:
- status: in-progress
  at: 2026-12-20T21:41:04.915561Z
- status: complete
  at: 2026-12-20T21:50:32.844473Z
---

# Define templates, active runs and stable day IDs

## Overview

Changing dates, adding weeks or repeating a plan must never redirect a journal entry or a shopping check to a different meal. Establish a single internal model first.

## Requirements

- [x] Define a versioned template with ID, revision, title, finite or rolling mode and ordered, nonempty weeks of day definitions. Days resolve breakfast, lunch policy, dinner, variations and optional theme. Use array order for display.
- [x] Give every run its own stable ID and immutable week and day IDs. Key shared edits by run and slot. Scope personal bank and journal entries by user and run/day. Preserve the original date keys as legacy aliases, including unresolved private history after a household switch.
- [x] Add a pure adapter for the seed catalog and v1–v3 snapshots. Separate template defaults from actual overrides. Pin template and recipe versions so replay does not rewrite history.
- [x] Provide small synthetic fixtures for one day, a short final week, the original 26, 33 and two runs of the same template. Reject duplicate IDs, dangling references, empty weeks and unknown fields.

## Non-goals

Storage writes, data migration, calendar scheduling or a new user interface.

## Acceptance criteria

- [x] The adapted reset resolves exactly the same 26 days, four shopping groups and default meals. Two reads of the same legacy data give identical identities on two devices.
- [x] Appending seven days preserves every existing ID. A repeat shares no mutable state or day IDs. Legacy private keys resolve once without creating household completion.

## Reference

`data.js` defines `DINNERS` and `RECIPES`. Inspect `engine.js` (`key`, `createEngine`, `validImport`), `state.js` and `tests/helpers.cjs`. No migration for this adapter.

## Implementation and verification

[programs.js](../../programs.js) pins the template, seed catalog and reviewed recipe revisions in memory. Legacy IDs depend only on the household and original slot. New runs take a fresh caller-supplied key. Only the original run has date aliases. Private history stays unresolved without a confirmed matching source household.

[Program tests](../../tests/programs.test.cjs) compare every reset meal with the existing engine, simulate independent readers and check extensions, repeats, private isolation and invalid input. `npm test` and `npm run build` passed. No migration or shell change is needed. The adapter reads copies and never writes to either store.

## Handoff

[PR #4](https://github.com/sarakjohnson/in-the-bank/pull/4) passed [CI](https://github.com/sarakjohnson/in-the-bank/actions/runs/50684340786) on the implementation commit, including Chromium and WebKit. Spec 003 can use `resolveWeeks` for the ordered menu. Spec 004 owns persisted run IDs, revisions and upgrade transactions.
