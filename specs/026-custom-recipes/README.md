---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.3
- release
created_at: 2026-12-20T21:22:43.865073Z
updated_at: 2026-12-20T21:28:15.647233Z
---

# v0.3.3 · Author and import household recipes

## Overview

The existing content table can update directions on known recipes. A household also needs its own measured ingredients, reusable components and variations.

## Requirements

- [ ] Make household recipes editable, attributable and revisioned. Route manual entry and generated recipes through the same validation.
- [ ] Support nested components, multi-recipe meals, structured variations and optional feedback. Extend portable menus without invalidating v1.

## Non-goals

Prepared stock, automatic purchasing and public recipe publishing.

## Acceptance criteria

- [ ] A household adds a new sauce, uses it in two dishes and imports a variant. Cook, copy, weekly prep and shopping agree on quantities.
- [ ] Earlier runs still resolve their pinned recipes. All children include evidence for validation, permissions and revision handling.

## Reference

AC-02, AC-03 and AC-10 in `docs/REQUIREMENTS.md`, plus `recipe-content.js`.

## Deliverables

- [027 · Store revisioned household recipes alongside the seed catalog](../027-catalog-storage/README.md)
- [028 · Create, edit and copy a recipe with attribution](../028-recipe-editor/README.md)
- [029 · Compose meals from recipes and reusable components](../029-meal-components/README.md)
- [030 · Apply a complete recipe variation everywhere](../030-recipe-variations/README.md)
- [031 · Let household feedback inform future menu choices](../031-recipe-feedback/README.md)
- [032 · Import AI-generated recipes and components with a menu](../032-recipe-interchange/README.md)
