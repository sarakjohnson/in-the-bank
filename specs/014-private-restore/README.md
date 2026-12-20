---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.2
- privacy
- work
parent: '011'
created_at: 2026-12-20T21:20:17.452710Z
updated_at: 2026-12-20T21:20:17.452710Z
---

# Restore an account’s private backup independently

## Overview

Settings offers a private export. A user replacing a device needs a matching restore path that cannot affect the household.

## Requirements

- [ ] Add a distinct private file picker. Parse and validate the complete supported backup locally. Identify the destination account, record counts, current data to replace and local-only data that would be uploaded.
- [ ] Require explicit confirmation, offer export of the current copy and honor pending edits and revision conflicts. Queue only the private write. Retain unreadable originals and legacy device records.
- [ ] Keep legacy dates and missing measurements intact. When run IDs exist, preserve unmatched history separately and never infer a match from the same day number.

## Non-goals

Implicit merging, household replacement or treating private files as meal plans.

## Acceptance criteria

- [ ] Round-trip synthetic bank entries, journal notes, empty scores and experiment selections. Household export and revision are unchanged.
- [ ] Wrong file type, unknown fields, corrupt or oversize data, cancellation and stale revision leave the current recoverable copy intact.

## Reference

`app.js` (`settings`, `exportJSON`, `importLegacy`), `state.js` (`validPrivate`), `sync.js`, `tests/sync.test.cjs`. Existing private format needs no migration. Coordinate new formats with 004–005.