---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.3
- engine
- work
depends_on:
- '020'
- '028'
parent: '026'
created_at: 2026-12-20T21:22:43.957561Z
updated_at: 2026-12-20T21:22:43.957561Z
---

# Compose meals from recipes and reusable components

## Overview

A dinner can include a main and sides. A sauce or spice blend can be used in several places, each requiring part of its own yield.

## Requirements

- [ ] Allow component authoring with a measured yield and required amount per parent yield. Support several ordered dishes per meal with portion ratios and a designated leftover selection. Keep single-recipe slots compatible.
- [ ] Resolve graphs along each path, reject cycles, missing versions, incompatible units and nonpositive quantities. Sum reused components across branches. Keep dry and cooked states separate.
- [ ] Scale every selected dish for eaters and only reserved dishes for the next lunch. Show component links, amounts and attribution in cooking and copy. Feed the same breakdown into prep and shopping.

## Non-goals

Inventory deductions or inferring unit conversions from ingredient names.

## Acceptance criteria

- [ ] Two dishes request 2 and 3 portions of a 10-portion sauce. The engine expands half a batch exactly once across the meal. A cycle through either branch fails with its path.
- [ ] Test a leftover main with a dinner-only side and a moved multi-dish dinner. The next lunch and grocery totals update once, and both cooking layouts return to the parent step.

## Reference

`engine.js` (`expand`, `servings`, `aggregate`), `app.js` (`showRecipe`, `recipeText`), `tests/engine.test.cjs`. Extend run and meal validation with a compatible migration.