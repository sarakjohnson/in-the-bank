---
status: planned
created: 2026-12-20
priority: low
tags:
- v0.3.3
- recipes
- work
depends_on:
- '030'
parent: '026'
created_at: 2026-12-20T21:22:44.017709Z
updated_at: 2026-12-20T21:22:44.017709Z
---

# Let household feedback inform future menu choices

## Overview

Existing star ratings are useful when deciding what to cook again. A rating for one variation should not hide or promote every other version.

## Requirements

- [ ] Retain existing recipe and variation ratings. Add optional explicitly shared notes with a visible audience label, edit and clear controls, and stable recipe/variant identity.
- [ ] Offer a preference to favor favorites or filter poorly rated variants in the manual builder. Explain why a suggestion appears and allow an override. Missing ratings stay neutral.
- [ ] Keep private check-ins and free-text notes out of generated prompts and portable menus. Handle simultaneous edits through the existing review flow.

## Non-goals

Automatic rescheduling, analysis of private journal text or inferring a health outcome.

## Acceptance criteria

- [ ] Rate two variants differently and verify that suggestions change only when enabled. Clearing feedback restores the neutral order. Verify existing legacy ratings are readable.
- [ ] Search the prompt and menu exports for a synthetic shared-note marker and private markers. None appear.

## Reference

`engine.js` (`validImport`, `householdSnapshot`), `app.js` (`rating` change handler, `library`), `state.js`. Shared feedback fields need a compatible migration.