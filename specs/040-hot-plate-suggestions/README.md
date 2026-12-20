---
status: planned
created: 2026-12-20
priority: low
tags:
- v0.4
- inventory
- work
depends_on:
- '036'
- '038'
parent: '033'
created_at: 2026-12-20T21:23:53.292877Z
updated_at: 2026-12-20T21:23:53.292877Z
---

# Suggest Hot Plates from available components

## Overview

When usable components are left over, show what can be made with them and what still needs to be prepared.

## Requirements

- [ ] Suggest compatible meal combinations based on unreserved usable stock, portion needs and household exclusions. Prefer earlier use-by dates and show missing items, storage details and optional prep time estimates.
- [ ] Preview replacing an open dinner. Show impacts on other reservations, next lunch, prep and shopping before accepting. Recheck current stock and run revisions.

## Non-goals

Automatic substitution, consuming stock when selecting a suggestion or treating unreviewed stock as ready.

## Acceptance criteria

- [ ] With two usable portions, one reserved portion and one expired batch, recommend only the usable amount. Mark any shortfall.
- [ ] Cancel leaves reservations and the plan unchanged. Accept recalculates dependent meals and lists once without decrementing actual stock.

## Reference

`app.js` (`prep`, `swap`, `dashboard`), `engine.js` (`meal`, `aggregate`), `docs/ROADMAP.md`. Use existing plan and allocation data.