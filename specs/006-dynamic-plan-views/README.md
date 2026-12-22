---
status: complete
created: 2026-12-20
priority: high
tags:
- v0.3.0
- ui
- work
depends_on:
- '005'
parent: '001'
created_at: 2026-12-20T21:19:26.015865Z
updated_at: 2026-12-22T20:00:11.813444Z
completed_at: 2026-12-22T20:00:11.813444Z
transitions:
- status: in-progress
  at: 2026-12-22T19:38:29.391171Z
- status: complete
  at: 2026-12-22T20:00:11.813444Z
---
# Navigate short, long and finished programs on a phone

## Overview

Several views still display four weeks, a holiday lunch or a fixed Day 26 finish even if the plan changes.

## Requirements

- [x] Drive Today, Plan, Shop, Cook and Bank from run state. Render real week lengths and day ranges, day pickers, move destinations, check-in selection, finish and review actions. Use neutral end copy outside the reset.
- [x] Keep preview independent of the current day. Preserve a separately browsed week when a partner advances the plan. Move keyboard focus appropriately and retain drag and picker behavior.
- [x] Constrain long lists to the active or selected week with a week jump. Keep the daily quote tied to the local calendar and the original painting accessible.

## Non-goals

New artwork or changes to cooking step gestures. Additional paintings belong to 010.

## Acceptance criteria

- [x] At 320px and 390px, navigate a one-day plan, every original week, Week 5 and the final short week on every tab. Keyboard and touch work without horizontal overflow at both URL paths.
- [x] Preview leaves progress unchanged. After completing or reopening Day 27 the header, meal, next lunch and selected shopping week agree on reload. Finish review returns to the actual last day.

## Reference

`app.js` (`render`, `weekHeader`, `hero`, `dashboard`, `chooseDinnerDay`, `progress`), `plan-drag.js`, `checkin.js`, `index.html`, `style.css`. No new schema beyond 004.

## Handoff

The [assessment](../../docs/release-reviews/2026-12-22-e358136.md) records the baseline, five-tab checks and remaining holds. [Program navigation](../../docs/PROGRAM_STORAGE.md#week-navigation-and-offline-use) uses existing week edits, settings and private saves. No new migration is needed. [Browser tests](../../tests/support/program-views.cjs) cover short plans, a final partial week, separate previews and the Day 27 reload cycle. [Sync tests](../../tests/sync.test.cjs) cover sparse reads and drafts arriving from another tab. Both conversion guards remain closed. Spec 007 should preserve the last completed dinner’s portions when appending new days.
