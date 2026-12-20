---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.2
- import
- work
depends_on:
- '007'
- '008'
- '019'
- '023'
- '024'
parent: '021'
created_at: 2026-12-20T21:21:50.922114Z
updated_at: 2026-12-20T21:21:50.922114Z
---

# Confirm a menu, append or start it and export it again

## Overview

A reviewed menu should be reusable independently of the household that made it. Confirming an import must never trigger full backup replacement.

## Requirements

- [ ] Expose Build with AI and Import plan in setup and Plan. Allow save as template, start a new run or append to the active one. Show the exact effect on household members, prior history, lunch boundaries and lists.
- [ ] Recheck the catalog, preferences and run revision at confirmation. Apply a single idempotent shared operation with fresh IDs. Handle stale, denied and offline operations without losing either draft or existing work.
- [ ] Add Export plan using the 022 whitelist only. Let the user choose the base template or the edited menu. Warn about unresolved household-only recipes and omit profile details, operational state and all private data.

## Non-goals

Generic household restore, sharing files automatically or silently merging conflicts.

## Acceptance criteria

- [ ] Use the sample menu in a new household and append it to a finished reset. Day 27 shows the correct fallback. The engine owns quantities and shopping. Retry creates no duplicate.
- [ ] Export, re-import for a different serving count and compare calculated totals. Confirm no identifiers, private sentinels, purchased flags or prior completion survive the transfer.

## Reference

`app.js` (`exportJSON`, `settings`, `dashboard`), `sync.js`, `tests/auth.browser.cjs`. Use run transactions from 004 and onboarding state from 019.