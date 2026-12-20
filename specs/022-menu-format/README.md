---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.2
- import
- work
depends_on:
- '002'
parent: '021'
created_at: 2026-12-20T21:21:50.834675Z
updated_at: 2026-12-20T21:21:50.834675Z
---

# Define and validate the portable menu v1 format

## Overview

A small, explicit document gives an AI assistant fewer opportunities to generate unsupported data and prevents the backup importer from becoming the plan editor.

## Requirements

- [ ] Publish a JSON Schema and a pure decoder with exact keys, positive limits and path-specific errors. The proposed file limit is 256 KiB of UTF-8. Reject malformed JSON, duplicate keys, unknown versions, unsafe object keys and unknown fields at every level.
- [ ] Require only integer `version` equal to 1, trimmed `name` of 1–100 characters and `weeks` containing 1–52 objects. Each week requires `dinners` with 1–8 IDs in order. The file bound limits one transfer, never the length of a run.
- [ ] Optional `breakfasts` and `lunches` arrays must match dinner count. Accept `auto` or an eligible catalog ID. Optional `dinnerVariations` is a same-length array of null or exact variation names for the paired dinner. Use household defaults when arrays are omitted.
- [ ] Resolve each ID against the selected catalog, checking meal kinds and availability. Generate internal IDs locally. Keep file version independent of household and recipe schema versions. Provide a deterministic menu-only serializer.

## Valid menu example

```json
{
  "version": 1,
  "name": "Seven dinners",
  "weeks": [
    { "dinners": ["cakes", "d2", "tacos", "d4", "padthai", "moroccan", "chili"] }
  ]
}
```

## Non-goals

Quantities, generated ingredients, shopping status, account identifiers, bank, journal, completion or direct mutation of storage.

## Acceptance criteria

- [ ] Round-trip the example and the 8 / 7 / 7 / 4 seed groups. A missing optional array resolves to the receiving household’s defaults.
- [ ] Reject `sunshine` as a dinner, unknown variation, mismatched lengths, empty week, `journal`, nested `__proto__`, a backup, an oversized paste and version 2 until supported. Errors identify the exact field and day.

## Reference

`data.js` (`RECIPES`, `DINNERS`), `engine.js` (`meal`, `validImport`, `householdSnapshot`), `tests/engine.test.cjs`. A pure format needs no migration.