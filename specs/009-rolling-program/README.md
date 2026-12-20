---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.0
- programs
- work
depends_on:
- '007'
- '008'
parent: '001'
created_at: 2026-12-20T21:19:26.105443Z
updated_at: 2026-12-20T21:19:26.105443Z
---

# Plan one week at a time without a finish date

## Overview

Weekly maintenance needs an accurate stopping point for groceries even when the household has no target end date.

## Requirements

- [ ] Offer rolling mode at program start or after a finite run. Show completed count and planned-through day without a fictional percentage or deadline.
- [ ] Offer to choose or repeat the next week as the last scheduled week approaches. At the boundary show Plan next week and keep completed days reviewable. Do not auto-fill or advance.
- [ ] Allow explicit finish or conversion to a fixed end at the last scheduled day. Preserve all weeks and resolve boundary lunches through 007. Load history in pages.

## Non-goals

Infinite pre-generation, calendar-driven recurrence or automatic ordering.

## Acceptance criteria

- [ ] Complete a partial week, wait across midnight and reconnect. No phantom shopping or reserve appears. Confirm one extension and see the first new day exactly once.
- [ ] Exercise more than 52 weeks, a midweek reopen, a partner appending and explicit finish. Only required weeks and neighboring lunch inputs load for Today.

## Reference

`engine.js` (`planProgress`, `servings`), `app.js` (`weekHeader`, `dashboard`), `sync.js`. Mode is part of 004.