---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- inventory
- work
depends_on:
- '035'
parent: '033'
created_at: 2026-12-20T21:23:53.171355Z
updated_at: 2026-12-20T21:23:53.171355Z
---

# Generate a measured Cookup and refresh schedule

## Overview

The existing prep checklist uses ingredient keywords and selected recipe IDs. New household recipes need quantities and a reason for every task.

## Requirements

- [ ] Generate consolidated component tasks from missing demand, with dependencies, linked meals, required amount, usable stock, recommended batch rounding and expected surplus. Order prerequisite tasks before their dependents.
- [ ] Support Friday planning, Saturday shopping, Sunday prep and a Wednesday refresh as optional checkpoints independent of plan advancement. Keep storage guidance visible and let the user adjust replenishment.
- [ ] Recalculate after edits. Record measured completion via 034. Estimate saved minutes only from documented prep times, counting shared work once. Label estimates and omit unknown values.

## Non-goals

Advancing the program on a weekday, manufacturing inventory from predicted surplus or asserting an unmeasured time target.

## Acceptance criteria

- [ ] Two meals needing five servings with three ready show one task for two missing. A four-serving batch recommendation discloses two surplus. Recording an actual yield of three updates both meals.
- [ ] Verify time calculations with a measured fixture and no estimate for missing durations. Test refresh, plan moves and serving changes without losing completed task history.

## Reference

`app.js` (`prepTasks`, `prep`, `dashboard`), `engine.js` (`weekDays`, `expand`), AC-06 and AC-11. Reuse batch storage. Version any saved scheduling preferences.