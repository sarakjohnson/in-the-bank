---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.3
- recipes
- work
depends_on:
- '029'
parent: '026'
created_at: 2026-12-20T21:22:43.987578Z
updated_at: 2026-12-20T21:22:43.987578Z
---

# Apply a complete recipe variation everywhere

## Overview

A protein swap can change quantities, technique, timing and dietary notes. A text-only suggestion currently leaves shopping ambiguous.

## Requirements

- [ ] Version a named variant as validated edits to ingredients, components, instructions, step mappings, time and notes. Resolve it once before scaling. Keep source and adaptation details.
- [ ] Preview the difference before save. Label original note-only variants as manual until explicitly converted. Never infer missing quantities or change ingredient state silently.
- [ ] Use the same resolved version in the plan, dinner moves, next lunch, both cooking layouts, copy, Cookup and shopping. Keep checklist keys distinct across variants and versions.

## Non-goals

Automatically generating substitutions, safety guarantees or rating-based decisions.

## Acceptance criteria

- [ ] A measured shrimp-to-tofu variant changes the shopping row and cooking instructions together. Switching back restores the original quantities. An unchanged manual note remains clearly identified.
- [ ] A variation referencing a deleted ingredient, invalid step or component cycle fails before any record changes.

## Reference

`engine.js` (`expand`, `moveDinner`, `stepReferences`), `app.js` (`getVariant`, `showRecipe`, `recipeText`), `data.js` (`tacos`, `moroccan`). Version both validators with 027.