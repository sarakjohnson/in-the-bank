---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.2
- auth
- work
parent: '011'
created_at: 2026-12-20T21:20:17.423918Z
updated_at: 2026-12-20T21:20:17.423918Z
---

# Let owners revoke invitations and remove members

## Overview

Owners can create a code today but need a way to withdraw an unused invitation or end someone’s access.

## Requirements

- [ ] Provide an owner-only list of minimal member identifiers and pending invite metadata. Show raw codes once. Revoke unused codes and remove non-owner members with explicit confirmation and effects on offline copies.
- [ ] Add checked database operations for list, revoke and removal. Serialize simultaneous redemption and revocation. Enforce current membership at write time and prevent self-removal of the owner.
- [ ] On removal, immediately deny shared reads and writes on the server. On reconnect lock stale views, isolate unsent work and preserve the member’s private account. Explain the next independent-household bootstrap.

## Non-goals

Remote erasure of previously downloaded data or disclosure of another member’s check-ins.

## Acceptance criteria

- [ ] Rollback SQL tests cover non-owner denial, expired, used and revoked codes, simultaneous use and removal. The removed user loses shared recipe and plan access.
- [ ] An offline member who reconnects cannot sync old edits into either household. The owner retains the plan and the former member retains personal history.

## Reference

`app.js` (`cloudSettings`), `auth.js`, `sync.js`, `supabase/migrations/202611290001_household_auth.sql`, `supabase/tests/access-control.sql`. New migration required.