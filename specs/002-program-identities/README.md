---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.0
- programs
- work
parent: '001'
created_at: 2026-12-20T21:17:57.738400Z
updated_at: 2026-12-20T21:17:57.738400Z
---

# Define templates, active runs and stable day IDs

## Overview

Changing dates, adding weeks or repeating a plan must never redirect a journal entry or a shopping check to a different meal. Establish a single internal model first.

## Requirements

- [ ] Define a versioned template with ID, revision, title, finite or rolling mode and ordered, nonempty weeks of day definitions. Days resolve breakfast, lunch policy, dinner, variations and optional theme. Use array order for display.
- [ ] Give every run its own stable ID and immutable week and day IDs. Key shared edits by run and slot. Scope personal bank and journal entries by user and run/day. Preserve the original date keys as legacy aliases, including unresolved private history after a household switch.
- [ ] Add a pure adapter for the seed catalog and v1–v3 snapshots. Separate template defaults from actual overrides. Pin template and recipe versions so replay does not rewrite history.
- [ ] Provide small synthetic fixtures for one day, a short final week, the original 26, 33 and two runs of the same template. Reject duplicate IDs, dangling references, empty weeks and unknown fields.

## Non-goals

Storage writes, data migration, calendar scheduling or a new user interface.

## Acceptance criteria

- [ ] The adapted reset resolves exactly the same 26 days, four shopping groups and default meals. Two reads of the same legacy data give identical identities on two devices.
- [ ] Appending seven days preserves every existing ID. A repeat shares no mutable state or day IDs. Legacy private keys resolve once without creating household completion.

## Reference

`data.js` defines `DINNERS` and `RECIPES`. Inspect `engine.js` (`key`, `createEngine`, `validImport`), `state.js` and `tests/helpers.cjs`. No migration for this adapter.