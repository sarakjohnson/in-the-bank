---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.0
- programs
- work
depends_on:
- '006'
parent: '001'
created_at: 2026-12-20T21:19:26.046120Z
updated_at: 2026-12-20T21:19:26.046120Z
---

# Append days without changing meals already cooked

## Overview

A household nearing the finish should be able to plan the next shop. A household that already finished should be able to resume without inventing leftovers.

## Requirements

- [ ] Offer Extend from Plan and the finish screen. Copy a selected week or choose a sequence from the catalog, including a partial week. Show the added days, lunch assumptions and affected grocery lists before confirmation.
- [ ] If the previous dinner is complete, default the first added lunch to a backup. Permit an explicit confirmation of available leftovers without inflating historical portions. For an open dinner, preview any new reserve and flag changed shopping lists.
- [ ] Append under the expected revision with fresh IDs. Preserve every existing slot, manual override, purchase, prep task, bank entry and journal. A retry must not duplicate the extension.

## Non-goals

Switching programs or silently rolling into another week.

## Acceptance criteria

- [ ] Extend the original run by seven before and after completing Day 26. An unfinished earlier day stays current. A finished run resumes on Day 27 with Week 4 preserved.
- [ ] Verify preview cancellation, a double tap, another member editing the boundary and reconnect after a lost response. Exactly one approved extension appears on both devices.

## Reference

`app.js` (`plan`, `dashboard`, `shoppingControls`), `engine.js` (`servings`, `shoppingSignature`), `tests/browser.cjs`. Use 004’s append transaction.