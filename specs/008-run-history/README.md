---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.0
- programs
- work
depends_on:
- '006'
parent: '001'
created_at: 2026-12-20T21:19:26.075343Z
updated_at: 2026-12-20T21:19:26.075343Z
---

# Repeat a template or start a new program with history intact

## Overview

Starting over should leave the prior program available to review. Household members need to know what will carry forward.

## Requirements

- [ ] Add a template library with the original reset. Show length, meal preview and current-run impact. Repeat uses the pinned template. Start new selects a different template. Offer an explicit save-as-template option for an edited menu.
- [ ] Copy meal definitions only into a reusable template. Retain household defaults, pantry and recipe ratings across runs. Start new IDs with empty shopping checks, prep, completion and personal progress for those days.
- [ ] Require confirmation to archive an active run and activate its successor together. Show read-only past meals, shopping and completion plus only the viewer’s own linked check-ins.

## Non-goals

Deleting previous runs or copying private records into templates.

## Acceptance criteria

- [ ] Repeat after swapping a dinner. The original template and the saved custom template replay their respective menus. The original run still displays its swap, checks and prior completion.
- [ ] Cancel, retry and simultaneous starts never leave two active runs or lose the old one. The partner sees the new run and cannot read the first user’s notes.

## Reference

`app.js` (`settings`, `plan`, `dashboard`), `auth.js`, `sync.js`, `docs/UX_PATTERNS.md`. Reuse 004’s versioned run and template records.