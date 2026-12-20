---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.4
- shopping
- work
depends_on:
- '036'
parent: '033'
created_at: 2026-12-20T21:23:53.201791Z
updated_at: 2026-12-20T21:23:53.201791Z
---

# Reduce groceries by the prep actually covered

## Overview

Having sauce ready should remove its raw ingredients from the list while retaining any other need for those ingredients.

## Requirements

- [ ] Generate shopping demand from the same outstanding and confirmed replenishment quantities as Cookup. Expand the chosen batch size, including explicit surplus. Combine compatible units after stock allocation, then apply pantry exclusions and manual lines.
- [ ] Retain the dinner-week allocation for next-day leftovers. Respect changes to servings, frozen and expired stock, reservations, overrides and manual lunches.
- [ ] Recompute signatures and surface ordered or purchased quantities needing review. Preserve previous checks and the King Soopers whole-line batching contract.

## Non-goals

Package-size guessing, automatic checkout or purchase deductions from unconfirmed suggestions.

## Acceptance criteria

- [ ] Five portions need 50 g of an ingredient. Three usable portions leave 20 g to buy for exact prep. Choosing four replenishment portions requires 40 g. Any unrelated use is added once.
- [ ] Verify full, partial, unavailable and cross-week stock, a status change after ordering, 1,000-character boundaries including newlines and a visibly rejected oversized line.

## Reference

`engine.js` (`aggregate`, `consolidate`, `shoppingSignature`, `chunks`), `app.js` (`groceryRows`, `shop`), `tests/engine.test.cjs`. Reuse 034–036 data.