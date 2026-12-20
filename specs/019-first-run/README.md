---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.3.1
- onboarding
- work
depends_on:
- '008'
- '012'
- '018'
parent: '017'
created_at: 2026-12-20T21:20:48.716944Z
updated_at: 2026-12-20T21:20:48.716944Z
---

# Guide first login through Create or Join and Start

## Overview

First login currently provisions a household immediately. An invited partner needs a direct path into the existing plan without accidentally replacing it.

## Requirements

- [ ] After confirmed login show Create my household or Join with code for genuinely new accounts. Reuse the provisioned household on Create. Use an explicit setup state, never infer newness from zero banked days.
- [ ] On Join, verify the code, warn about the current household, pending edits and sharing, then load the destination. Never apply a setup draft to the joined plan. Preserve personal entries.
- [ ] For Create, guide portions and preferences, template selection, review and Start. Enable manual and AI options when available. Support Back, resume, retry and sign-out without leaking drafts between accounts.

## Non-goals

GitHub credentials, infrastructure setup, anonymous hosted sessions or a forced wizard for current users.

## Acceptance criteria

- [ ] Test owner signup, expired code, member join, interrupted setup and two simultaneous starts. One household plan is active, with no duplicate run.
- [ ] A returning legacy user with no completions bypasses setup. A joined member sees the existing day. Phone focus, error announcements and browser history behave consistently.

## Reference

`auth.js` (`start`, `join`), `app.js` (`cloudSettings`, `settings`), `itb_bootstrap`, `itb_join_household`, `tests/auth.browser.cjs`. Add explicit onboarding state in the server contract.