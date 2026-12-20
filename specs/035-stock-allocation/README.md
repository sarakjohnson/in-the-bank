---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- engine
- work
depends_on:
- '003'
- '034'
parent: '033'
created_at: 2026-12-20T21:23:53.141239Z
updated_at: 2026-12-20T21:23:53.141239Z
---

# Allocate usable stock once across upcoming meals

## Overview

Two meals can both appear covered by the same three portions unless demand is evaluated in order across weeks.

## Requirements

- [ ] Build a pure allocation pass by run/day, meal, component revision and compatible unit. Account for explicit reservations first. Allocate remaining eligible batches in earliest use-by order with a stable tie break. Exclude unusable, expired, discarded and still-frozen amounts.
- [ ] Expose required, assigned, missing and affected meals per component. Resolve covered parents before expanding missing nested ingredients. Carry unallocated usable quantities across weeks without mutating batch balances.
- [ ] Recompute on swaps, manual lunches, servings, variations, storage changes, replenishment and overrides. Use an explicit assessment date. Never derive freshness from the reset’s legacy day keys.

## Non-goals

Writing consumption, forecasting a calendar deadline from day number or silently breaking an existing reservation.

## Acceptance criteria

- [ ] For demand 2 then 3 and usable stock 3, assign 2 and 1, leaving 2 to prep in the second week. Run twice and get identical results and unchanged stock.
- [ ] Test multiple batches, an earlier reservation, expiry, freeze/thaw, incompatible units, nested shared components and a meal move. Sum of assignments never exceeds usable supply.

## Reference

`engine.js` (`expand`, `aggregate`, `servings`, `moveDinner`), `tests/engine.test.cjs`. Pure logic against 034.