---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.2
- ai
- work
depends_on:
- '018'
- '022'
parent: '021'
created_at: 2026-12-20T21:21:50.864130Z
updated_at: 2026-12-20T21:21:50.864130Z
---

# Generate a compact prompt from approved preferences

## Overview

Users should be able to ask their preferred assistant for a usable plan without exposing their whole account or understanding JSON.

## Requirements

- [ ] Start from the selected profile. Let the user review length, group sizes, portions, exclusions, budget, time, repetition, breakfast, lunch, takeout and any free text before copying. Explain exactly what leaves the app when they paste it elsewhere.
- [ ] Include only eligible recipe IDs, short names, meal kinds and needed constraint information. Include the v1 shape and an example. Default to dinner-only output. Never include private notes, account IDs, exports, tokens, checks or full recipe directions.
- [ ] Flag unsatisfiable choices before copying. Provide a selectable-text fallback and a compact correction prompt with just the validation errors and allowed substitutions. Keep the original editable.

## Example of copied text

> Plan seven dinners for two people. Use takeout on days 2 and 4 only. Use each listed ID once. Choose from cakes (salmon cakes), d2 (Sweetgreen takeout), tacos (shrimp bowls), d4 (Chipotle takeout), padthai (tofu Pad Thai), moroccan (chickpea Hot Plate) and chili (vegetarian chili). Return only JSON matching `{"version":1,"name":"Seven dinners","weeks":[{"dinners":["id"]}]}`. Replace the example array with seven IDs in day order. Omit shopping, servings, leftovers and instructions.

## Non-goals

Reading the clipboard without an explicit paste, automatically contacting an AI service, or guaranteeing dietary suitability or cost.

## Acceptance criteria

- [ ] A seven-day request with two takeout dinners produces a prompt that can return the example in 022. A no-takeout request excludes those options. Compare decoded results against required constraints.
- [ ] Synthetic secret markers in private and household records never appear in the copied text. Test denied clipboard access, long menus, offline use and narrow screens.

## Reference

`app.js` (`copy`, `settings`, `library`), `data.js`, `tests/browser.cjs`. No new persistence beyond the profile.