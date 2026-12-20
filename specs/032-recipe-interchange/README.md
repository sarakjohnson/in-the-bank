---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.3
- import
- work
depends_on:
- '025'
- '030'
parent: '026'
created_at: 2026-12-20T21:22:44.046469Z
updated_at: 2026-12-20T21:22:44.046469Z
---

# Import AI-generated recipes and components with a menu

## Overview

Users will eventually ask for meals beyond the installed library. They need to review unfamiliar ingredients and steps before accepting a whole program.

## Requirements

- [ ] Add v2 alongside 022. Define a bounded `recipes` collection with file-local IDs, measured yields, ingredient state and units, directions, step references, provenance, components and supported variants. Support seed references and remap new IDs on import.
- [ ] Offer a prompt for new recipes with an explicit untested label, original instructions and no invented sources. Validate the complete graph, variants and quantities before review. Never fetch source URLs.
- [ ] Show new, duplicate and conflicting recipes with choices to reuse an exact version, fork or cancel. Preview grocery and prep effects. Commit recipes and the program atomically. Export only reachable definitions and whitelisted fields.

## Non-goals

Overwriting existing household recipes by name, scraping websites or exporting private and feedback records.

## Acceptance criteria

- [ ] Import two dishes sharing one new sauce, edit a quantity and round-trip into an independent catalog. Compare scaled results, mappings and attribution. V1 files still work.
- [ ] Bad units, cycles, missing ingredients, unsafe URLs, a revision race and injected failure create zero orphan recipes and leave the prior plan available.

## Reference

Contracts 022 and 027–030, `recipe-content.js`, `engine.js` (`validateCatalog`, `expand`), `supabase/tests/recipe-content.sql`. Review the transaction and server migration with 027.