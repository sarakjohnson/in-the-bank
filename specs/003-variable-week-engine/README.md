---
status: complete
created: 2026-12-20
priority: high
tags:
- v0.3.0
- engine
- work
depends_on:
- '002'
parent: '001'
created_at: 2026-12-20T21:19:25.928319Z
updated_at: 2026-12-20T22:13:15.674808Z
completed_at: 2026-12-20T22:13:15.674808Z
transitions:
- status: in-progress
  at: 2026-12-20T22:07:08.782118Z
- status: complete
  at: 2026-12-20T22:13:15.674808Z
---

# Calculate meals and progress for any week sequence

## Overview

The fixed offsets and final-day cutoff disagree about Day 27. In a trial extension, lunch used leftovers while the last dinner reserved none.

## Requirements

- [x] Derive indexes, total days, week boundaries, breakfast defaults and themes from resolved slots. Keep calendar dates out of advancement. Complete only the current day and reopen any completed day without deleting later work.
- [x] Make meal lookup, portions, dinner moves, prep inputs, purchases and shopping signatures operate on actual weeks. Moves keep variations with dinner and leave manual lunches and private entries in place.
- [x] Reserve lunch only when the next scheduled slot uses that dinner. Respect takeout, explicit lunches, zero reserves and the true last day. Recalculate both affected weeks without counting the same lunch twice.

## Non-goals

Rendering, database changes or inferring whether yesterday’s dinner was physically cooked.

## Acceptance criteria

- [x] Compare the four original weeks against existing engine tests. Check 1, 7, 8, 26, 27, 33 and 365 days, including a one-day last week and an invalid destination.
- [x] Two dinner portions plus one automatic lunch yields three on an open Day 26 when Day 27 is added. Substituting a manual lunch yields two. Swapping across weeks flags only changed lists.

## Reference

`engine.js` (`whichWeek`, `planProgress`, `meal`, `servings`, `moveDinner`, `aggregate`, `shoppingStatus`), `tests/engine.test.cjs`. Pure calculations only.

## Implementation and verification

`BankEngine.createProgramEngine(program)` reads one immutable 002 program. Indexes follow the resolved weeks. Each edit returns a new program, so recreate the engine for the next calculation. Dinner moves explicitly clear a destination variant when the arriving dinner has none. The next resolved lunch determines the only reserve.

[Engine tests](../../tests/engine.test.cjs) cover reset parity, custom weeks through 365 days, undo, the Day 26 boundary, prep and purchase checks, and list changes across weeks. No migration is needed. The existing shell keeps its legacy record contract and has a new cache version.

## Handoff

All 67 unit tests, the build and [Chromium and WebKit checks](https://github.com/sarakjohnson/in-the-bank/actions/runs/50686727069) passed on [PR #5](https://github.com/sarakjohnson/in-the-bank/pull/5). All 2,028 reset dinner swaps across three lunch settings matched legacy signatures and portions. Spec 004 can use the stable run and week IDs.
