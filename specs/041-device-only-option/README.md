---
status: draft
created: 2026-12-20
priority: low
tags:
- future
- discovery
created_at: 2026-12-20T21:24:05.826412Z
updated_at: 2026-12-20T21:24:05.826412Z
---

# Evaluate an isolated device-only edition

## Overview

Some people may want to try the planner without an account. Determine whether a separate local edition is worth maintaining alongside the authenticated app.

## Requirements

- [ ] Compare a disposable sample, a separate browser-only edition and the current signed-in offline flow. Document storage loss, shared-device privacy, export and restore, support costs and the lack of multi-device sharing.
- [ ] Specify separate origins or storage boundaries, a visible local-only label and a user-initiated migration path with independent prompts for household and private data. Keep production authentication and authorization intact.

## Non-goals

Shipping an anonymous route, uploading journals or changing the existing production gate.

## Acceptance criteria

- [ ] Record a proceed or defer decision with a recovery and privacy test plan. A proposed prototype uses synthetic data and cannot read authenticated caches or reach protected endpoints.

## Reference

`auth.js` (`start`), `app.js` (`importLegacy`), `sync.js`, `sw.js`, `docs/AUTHENTICATION.md`. Discovery only.