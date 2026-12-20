---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.1
- release
created_at: 2026-12-20T21:20:48.656510Z
updated_at: 2026-12-20T21:28:15.589299Z
---

# v0.3.1 · Set up a household and choose a program

## Overview

The original reset reflects one household’s choices. A second household should get a useful starting point without inheriting those choices by accident.

## Requirements

- [ ] Offer create or join after sign-in, then preferences, a template or a manual plan and an explicit Start. Add the AI option when the import path is ready.
- [ ] Keep setup optional for returning households. Membership takes the user to the shared program that already exists.

## Non-goals

Alternative hosting and integrated AI generation.

## Acceptance criteria

- [ ] An owner starts a custom week and another user joins it without overwriting its preferences. An existing account returns to the same current day.
- [ ] All children have evidence for cancellation, phone navigation and successful first use.

## Reference

AC-01, AC-04 and AC-09. Follow `docs/DESIGN_SYSTEM.md` and `docs/UX_PATTERNS.md`.

## Deliverables

- [018 · Make serving rules, breakfasts and themes configurable](../018-plan-preferences/README.md)
- [019 · Guide first login through Create or Join and Start](../019-first-run/README.md)
- [020 · Build a draft from the existing recipe library](../020-manual-plan/README.md)
