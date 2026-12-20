---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.2
- verification
- work
depends_on:
- '012'
- '013'
- '014'
- '015'
parent: '011'
created_at: 2026-12-20T21:20:17.510938Z
updated_at: 2026-12-20T21:20:17.510938Z
---

# Prove two-person sync and private isolation on real devices

## Overview

Mock browser tests and rollback SQL checks cover important cases but cannot establish that the installed app works for two people.

## Requirements

- [ ] Use two consenting test accounts on separate devices, plus an isolated outsider fixture. Verify first login, install, recovery, independent households, invite acceptance and replay denial.
- [ ] Exchange dinner, shopping and prep edits in both directions. Record conflicting offline changes, an explicit resolution, restart, reconnect, session expiry and revocation. Verify the two private exports stay distinct.
- [ ] Check backup restoration and account deletion with disposable fixtures. Record build, schema, device, date, result and outstanding defect IDs without identities or payloads.

## Non-goals

Production data cleanup or treating WebKit emulation as physical-device evidence.

## Acceptance criteria

- [ ] Each required scenario is reproducible in `docs/VALIDATION.md`. Two users see the same shared values after sync and neither can retrieve the other’s private markers.
- [ ] A denied session stays locked, unsynced data survives recovery and outsider access fails. Keep open for any unverified real-device step.

## Reference

`docs/VALIDATION.md`, `docs/DEPLOYMENT.md`, `tests/auth.browser.cjs`, `supabase/tests/access-control.sql`. Verification only.