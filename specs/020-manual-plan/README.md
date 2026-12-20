---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.1
- builder
- work
depends_on:
- '008'
- '018'
parent: '017'
created_at: 2026-12-20T21:20:48.745400Z
updated_at: 2026-12-20T21:20:48.745400Z
---

# Build a draft from the existing recipe library

## Overview

People need a way to make or repair their own menu without an AI account or a file editor.

## Requirements

- [ ] Let a user start blank or duplicate a template. Add and remove weeks or days, select typed meals, choose variations, repeat days and use automatic or manual lunches. Surface the active profile and missing meals.
- [ ] Use a shared review screen for the draft, showing scaled portions, takeout, fallback lunches, prep and grocery totals. Warn about dietary uncertainty. Allow edits, cancel, save as template or start with confirmation.
- [ ] Compute draft results in isolation. Recheck recipe availability and run revision on save. Preserve current data on failure.

## Non-goals

Recipe authoring, automatic menu optimization and text generation.

## Acceptance criteria

- [ ] Build a three-day menu with takeout, one substitution and a manual lunch. Compare preview to the active menu, prep and shopping totals after reload.
- [ ] A missing dinner blocks Start and identifies the day. Cancel or a concurrent edit leaves the active plan and private history intact.

## Reference

`app.js` (`library`, `swap`, `plan`, `prepTasks`), `engine.js` (`meal`, `aggregate`, `expand`). Reuse the shared template records and activation in 008.