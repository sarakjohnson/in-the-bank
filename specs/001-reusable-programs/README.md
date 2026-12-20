---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.0
- release
created_at: 2026-12-20T21:17:57.703691Z
updated_at: 2026-12-20T21:28:39.732528Z
---

# v0.3.0 · Keep planning beyond Day 26

## Overview

Our reset is a good first program. Today it also sets the maximum length of every household’s plan. Make it a reusable template and give each household an independent run with its own history.

## Requirements

- [ ] Preserve the 8 / 7 / 7 / 4 reset exactly, including its original keys, custom meals, shopping and private history.
- [ ] Support finite programs and open-ended weekly planning. Offer Extend, Repeat and Start new with clear effects on existing work.
- [ ] Keep the household’s next unfinished day separate from each member’s personal 26-tile paintings.

## Non-goals

Guided signup, AI, recipe writing and prepared inventory have their own releases.

## Acceptance criteria

- [ ] A household with 26 completed days adds seven, resumes on Day 27 and finishes Day 33. A different household can repeat the reset without either household inheriting the other’s data.
- [ ] A short, custom-length run works on all five tabs. Reload, offline retry and a second signed-in device agree on the active week. Each member retains their own check-ins.
- [ ] All children have evidence. Record the tested client and database versions before rollout.

## Reference

AC-01, AC-04, AC-07 and AC-09 in `docs/REQUIREMENTS.md`. See `docs/ROADMAP.md` and `CONTRIBUTING.md`.

## Deliverables

- [002 · Define templates, active runs and stable day IDs](../002-program-identities/README.md)
- [003 · Calculate meals and progress for any week sequence](../003-variable-week-engine/README.md)
- [004 · Persist runs and protect legacy records](../004-program-storage/README.md)
- [005 · Upgrade clients, offline edits and household backups safely](../005-program-sync/README.md)
- [006 · Navigate short, long and finished programs on a phone](../006-dynamic-plan-views/README.md)
- [007 · Append days without changing meals already cooked](../007-extend-program/README.md)
- [008 · Repeat a template or start a new program with history intact](../008-run-history/README.md)
- [009 · Plan one week at a time without a finish date](../009-rolling-program/README.md)
- [010 · Collect private paintings across programs](../010-painting-gallery/README.md)