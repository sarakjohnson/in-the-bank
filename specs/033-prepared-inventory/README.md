---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- release
created_at: 2026-12-20T21:23:53.079888Z
updated_at: 2026-12-20T21:28:15.677708Z
---

# v0.4 · Use prepared inventory across cooking and shopping

## Overview

Checking a task does not tell anyone how much sauce is left. A shared, measured balance should change both upcoming prep and raw groceries.

## Requirements

- [ ] Deliver AC-11 from measured batches through allocation, weekly prep, shopping, cooking guidance, confirmed use and suggestions.
- [ ] Use one calculation for all surfaces and preserve storage warnings. Maintain household permissions and conflict handling.

## Non-goals

Automated checkout, health advice and inferring actual consumption from viewing or banking a day.

## Acceptance criteria

- [ ] A measured partial batch used by two dishes across different weeks reduces prep and raw ingredients once. Confirmation on one device updates the other.
- [ ] All children have evidence for missing, partial, ready, frozen, expired and conflicting stock. Any displayed time savings have a documented basis.

## Reference

AC-06 and the full AC-11 in `docs/REQUIREMENTS.md`, `docs/UX_PATTERNS.md` and `docs/DESIGN_SYSTEM.md`.

## Deliverables

- [034 · Record measured batches and storage changes](../034-prep-batches/README.md)
- [035 · Allocate usable stock once across upcoming meals](../035-stock-allocation/README.md)
- [036 · Generate a measured Cookup and refresh schedule](../036-weekly-cookup/README.md)
- [037 · Reduce groceries by the prep actually covered](../037-stock-groceries/README.md)
- [038 · Show prep status and retrieval steps in both cook layouts](../038-cook-stock-status/README.md)
- [039 · Confirm actual component use and reconcile reservations](../039-confirm-consumption/README.md)
- [040 · Suggest Hot Plates from available components](../040-hot-plate-suggestions/README.md)
