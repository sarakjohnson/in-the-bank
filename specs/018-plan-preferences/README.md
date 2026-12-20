---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.1
- preferences
- work
depends_on:
- '003'
- '004'
parent: '017'
created_at: 2026-12-20T21:20:48.687340Z
updated_at: 2026-12-20T21:20:48.687340Z
---

# Make serving rules, breakfasts and themes configurable

## Overview

Our current defaults assume a pescatarian reset, two dinner servings, one reserved lunch, specific breakfast rotations and two takeout slots. Another household may want none of those.

## Requirements

- [ ] Keep household portions and pantry as defaults. Add a versioned planning profile for food preferences, exclusions, time and optional budget with currency, takeout frequency, breakfast rotation, themes, lunch fallback and finite or rolling length. Distinguish required exclusions from suggestions.
- [ ] Let a template supply initial choices and show edits before applying them. Explicit meal overrides win. Apply changes to future drafts by default. Preview any requested recalculation of open days and affected lists.
- [ ] Validate positive dinner and breakfast counts, zero or more lunch reserves, existing portion bounds, allowed recipe kinds and coherent schedule constraints. Keep sensitive check-ins out of shared preferences.

## Non-goals

Medical guarantees, certified dietary compliance, live prices or a promise to hit a budget without prices.

## Acceptance criteria

- [ ] Original defaults reproduce the seed schedule. An alternative profile with no takeout, zero reserved lunches and a new breakfast rotation survives reload and generates matching meals.
- [ ] A conflicting profile explains the conflict before save. New defaults never silently change historical shopping or completed days.

## Reference

`state.js` (`householdDefaults`), `engine.js` (`defBreakfast`, `meal`, `servings`), `app.js` (`theme`, `settings`, `phase`). Add a compatible shared schema migration and export fields.