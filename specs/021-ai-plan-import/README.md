---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.2
- release
created_at: 2026-12-20T21:21:50.804121Z
updated_at: 2026-12-20T21:28:15.618215Z
---

# v0.3.2 · Bring a plan from any AI assistant

## Overview

A user should be able to copy a prompt, use a tool they already have and bring the result back into the planner. The same portable menu should also work when written by hand.

## Requirements

- [ ] Use a small versioned plan format for menu choices. Keep identity, ownership, progress and computed groceries outside the format.
- [ ] Support prompt review, copy, paste or file input, error recovery, a readable preview, explicit confirmation and a separate template export.

## Non-goals

Provider accounts, paid API calls, scraping, generated recipe definitions or restoring a household backup.

## Acceptance criteria

- [ ] An owner follows the flow from setup or Plan and can share the resulting portable file with a second independent household. Each sees its own scaled totals and private data.
- [ ] All children pass. No network request to an AI provider is initiated by the app. Invalid input and cancelled review leave the saved plan untouched.

## Reference

AC-03 to AC-05 and AC-09. Start with 022 for the proposed wire format.

## Deliverables

- [022 · Define and validate the portable menu v1 format](../022-menu-format/README.md)
- [023 · Generate a compact prompt from approved preferences](../023-copy-prompt/README.md)
- [024 · Paste, validate and repair a plan before saving](../024-review-import/README.md)
- [025 · Confirm a menu, append or start it and export it again](../025-apply-portable-menu/README.md)
