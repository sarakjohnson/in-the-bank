---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- inventory
- work
depends_on:
- '027'
parent: '033'
created_at: 2026-12-20T21:23:53.111505Z
updated_at: 2026-12-20T21:23:53.111505Z
---

# Record measured batches and storage changes

## Overview

Multiple batches of the same component may have different yields, storage locations and use-by dates. Legacy Cookup checks have none of that evidence.

## Requirements

- [ ] Let a user record actual yield, compatible unit, preparation date, recommended use-by date, storage location and component revision on prep completion. Allow multiple traceable batches. Leave old checkboxes as task history.
- [ ] Support corrections, freeze, thaw, discard and replenishment as revision-checked events. Distinguish available, reserved, consumed and discarded quantities. Preserve storage history and never extend a date by assumption.
- [ ] Persist only household-owned rows. Add strict browser and SQL validation, scoped grants and policies, explicit export fields and pending/recovery support. Disallow impossible balances, invalid date order and incompatible units.

## Non-goals

Creating stock from unchecked measurements, automatic consumption or generating food safety rules.

## Acceptance criteria

- [ ] Record two batches, freeze one, partially discard another and reconcile every quantity after reload. A correction below reserved quantity needs explicit resolution.
- [ ] Test member and outsider access, concurrent changes, duplicate retries and a queued offline event after removal. Historical tasks create no stock.

## Reference

`app.js` (`prep`, `prepTasks`), `sync.js`, `engine.js` (`consolidate`), `supabase/tests/access-control.sql`. New batch and event migration required.