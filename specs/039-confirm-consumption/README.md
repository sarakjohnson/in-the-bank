---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- inventory
- work
depends_on:
- '037'
- '038'
parent: '033'
created_at: 2026-12-20T21:23:53.263316Z
updated_at: 2026-12-20T21:23:53.263316Z
---

# Confirm actual component use and reconcile reservations

## Overview

Real amounts differ from estimates. Two cooks using the same batch need a safe way to confirm or correct what was used.

## Requirements

- [ ] Offer a separate confirmation that identifies the meal, actual quantity, compatible unit and chosen batches. Show remaining stock, release unused reservations and permit explicit corrections with history.
- [ ] Commit under expected revisions and a unique operation ID. Guard availability across all batches in one transaction. Show pending or conflicting use and preserve the local input until reviewed.
- [ ] Match confirmed use to its meal so future allocation does not replace that demand. Recalculate outstanding tasks, groceries and storage labels on both devices.

## Non-goals

Deducting stock on open, step completion, meal preview or Bank Day.

## Acceptance criteria

- [ ] Reserve three, use two and release one. A second submit or replay after reconnect cannot deduct again. Corrections restore exactly the confirmed difference.
- [ ] Two users attempt to consume the final portion. Only one succeeds. The other sees the current balance and can revise or cancel. No negative quantities or duplicate grocery demand.

## Reference

`sync.js` (`queue`, `flush`, `pull`), `app.js` (`showRecipe`, `prep`), `supabase/tests/`. Add transactional consumption and rollback SQL tests to 034.