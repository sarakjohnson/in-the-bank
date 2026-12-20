---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.3
- storage
- work
depends_on:
- '004'
parent: '026'
created_at: 2026-12-20T21:22:43.896592Z
updated_at: 2026-12-20T21:22:43.896592Z
---

# Store revisioned household recipes alongside the seed catalog

## Overview

The app reads reviewed cooking revisions by seed ID. Letting a user edit those rows would blur ownership and leave purchased ingredients undefined.

## Requirements

- [ ] Keep `itb_recipe_content` read-only for app users. Introduce distinct household-owned IDs and immutable versions. Resolve seed, reviewed content and explicit household forks predictably. Never mutate global defaults.
- [ ] Version the contract for kind, name, positive yield and unit, minutes, measured purchased and pantry rows, components, ordered steps, explicit references, notes, dietary information, variations, author, source URL, adaptation, optional book/page and provenance. Reject unknown fields and invalid references.
- [ ] Add migration, scoped permissions, revision checks and recovery for cache, queue and backup. Archived recipes remain readable when referenced by an old run. Apply validated catalog updates only as a complete set.

## Non-goals

Client write access to administrator revisions or a public sharing service.

## Acceptance criteria

- [ ] Legacy seed and reviewed rows produce unchanged results. A fork with the same name stays distinct. A member can save a revision but a stranger, revoked member and anonymous client cannot read or write it.
- [ ] Concurrent edits conflict and remain recoverable. An earlier run reopens its original recipe after a new version and archival, including offline.

## Reference

`recipe-content.js` (`apply`, `load`), `auth.js`, `engine.js` (`validateCatalog`), `supabase/tests/recipe-content.sql`, `tests/recipe-content.test.cjs`. New migration required.