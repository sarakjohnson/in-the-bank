---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.3
- recipes
- work
depends_on:
- '027'
parent: '026'
created_at: 2026-12-20T21:22:43.927773Z
updated_at: 2026-12-20T21:22:43.927773Z
---

# Create, edit and copy a recipe with attribution

## Overview

Households need a phone-friendly way to add measured recipes or adapt an existing recipe without changing what everyone else receives.

## Requirements

- [ ] Add New, Duplicate, Edit and Archive in Recipes. Edit title, kind, time, yield, purchased ingredients, pantry amounts, directions, dietary notes and available source details. Preserve original author, URL and adaptation history on forks.
- [ ] Let the author map each step to ingredient, pantry and component rows. Preserve references through reorder. Warn on removal and block invalid saves, nonpositive amounts, incompatible units and unsafe source links.
- [ ] Preview both cooking layouts and copied text. Keep the reviewed selection, completion, drawer and scrolling behaviors. Invalidate stale device step checks when directions change. Label untested adaptations accurately.

## Non-goals

Reproducing cookbook instructions, modifying published seed recipes in place or marking generated meals as kitchen-tested.

## Acceptance criteria

- [ ] Create a recipe with an on-hand spice and purchased dry grain. Scale it to two yields. Only purchased rows reach groceries. Pantry measurements and attribution appear in both layouts and copied text.
- [ ] Reordering and deleting rows never silently remap a highlighted step. Cancel or a revision conflict preserves the prior recipe and current draft.

## Reference

`app.js` (`library`, `showRecipe`, `recipeText`, `cookingView`), `engine.js` (`stepReferences`), `docs/UX_PATTERNS.md`. Uses 027.