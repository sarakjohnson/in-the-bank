---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.2
- import
- work
depends_on:
- '020'
- '022'
parent: '021'
created_at: 2026-12-20T21:21:50.892957Z
updated_at: 2026-12-20T21:21:50.892957Z
---

# Paste, validate and repair a plan before saving

## Overview

An unfamiliar recipe ID or a bad AI response should produce an actionable correction without risking the currently shared plan.

## Requirements

- [ ] Give Import plan its own paste field and JSON file picker, separate from Settings backup restore. Enforce limits before decoding, render user text literally and never fetch links or run pasted content.
- [ ] Show blocking issues by week, day and field. Offer known replacement choices for unresolved IDs, editable text and revalidation. Keep constraints such as exclusions visible and flag uncertain dietary fits.
- [ ] Preview every week with resolved names, variations, breakfast defaults, takeout, portions, lunch sources, prep and shopping changes using the same engine as the active plan. Require all structural and required-constraint errors to be resolved.

## Non-goals

Writing drafts to the active run, silently repairing ingredients or importing full recipes in v1.

## Acceptance criteria

- [ ] Pasting and uploading the same valid menu yield identical results. For a bad third dinner, focus the error, replace it and preview the revised lunch and list.
- [ ] Test malformed, fenced, very large and HTML-like input. Failed or cancelled review changes no household, private, pending or saved recipe data.

## Reference

`app.js` (`openModal`, `shop`, `prepTasks`, `settings`), `engine.js` (`aggregate`, `shoppingSignature`), `tests/browser.cjs`. Review is transient.