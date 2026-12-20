---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.2
- auth
- work
parent: '011'
created_at: 2026-12-20T21:20:17.394457Z
updated_at: 2026-12-20T21:28:39.762262Z
---

# Verify email signup and recovery for non-team users

## Overview

Successful sign-in by a project owner does not establish that another household can receive account emails.

## Requirements

- [ ] Check the target’s signup setting, confirmation requirement, app redirect allowlist, delivery provider and limits. If required, document a custom sender setup and verify it in an authorized test environment. Keep credentials outside the repo and browser.
- [ ] Exercise email confirmation and password reset on mobile. Give understandable retry paths for delayed, expired or reused links, wrong browser and provider errors. Retain the neutral recovery response.
- [ ] Confirm concurrent first login creates one household, blank private state and no membership in an existing household.

## Non-goals

Adding users to the infrastructure team, disabling confirmation or migrating the database for a sender change.

## Acceptance criteria

- [ ] With a consented address outside the project team, record redacted evidence of confirmation, return to the app, recovery and login with the new password. Test the hosted subpath.
- [ ] A failed send can be retried without duplicate submissions. Automated auth tests cover failures separately from real delivery.

## Reference

`auth.js` (`submit`, `showRecovery`, `start`), `tests/auth.browser.cjs`, `docs/AUTHENTICATION.md`, [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp).