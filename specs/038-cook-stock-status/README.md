---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- ui
- work
depends_on:
- '035'
parent: '033'
created_at: 2026-12-20T21:23:53.231482Z
updated_at: 2026-12-20T21:23:53.231482Z
---

# Show prep status and retrieval steps in both cook layouts

## Overview

The cook needs to know whether to make, measure or check a component without losing their place in the recipe.

## Requirements

- [ ] Show icons plus readable labels for Not prepared (neutral), Partial (butter yellow), Ready (sea glass), Frozen and Check storage (dusty coral for concerns). Include quantities and storage information. Do not rely on color alone.
- [ ] For covered portions show retrieval and measuring directions. For partial coverage scale only missing preparation. Let the cook ignore a batch or request fresh prep and preview the downstream effect.
- [ ] Retain original instructions and attribution, ingredient order, matching step highlights, the separate step checkbox, drawer state and compact close bar. Views, step checks and recipe copies never consume stock.

## Non-goals

Changing painting colors, unrelated cooking redesign or consumption without confirmation.

## Acceptance criteria

- [ ] In split and drawer modes test all five statuses, component return, keyboard focus, touch and narrow phones. The amount to prepare agrees with allocation.
- [ ] Opening, selecting, checking, copying and closing a recipe leaves batch quantities unchanged. A stale or expired batch prompts review in place of a Ready label.

## Reference

`app.js` (`showRecipe`, `cookingStepMarkup`, `updateCookingSelection`), `style.css`, `docs/UX_PATTERNS.md`. No new schema for transient overrides.