---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.2
- privacy
- work
depends_on:
- '013'
parent: '011'
created_at: 2026-12-20T21:20:17.482230Z
updated_at: 2026-12-20T21:20:17.482230Z
---

# Delete an account without stranding another member

## Overview

Deleting the account that owns a household can cascade into shared data loss. People need clear options and a recoverable failure path.

## Requirements

- [ ] Show separate consequences for members, sole owners and owners with other members. Offer exports and resolve pending changes first. Block deletion of a shared owner until another owner is explicitly established or members have left.
- [ ] Require recent authentication and a deliberate final confirmation. Use a trusted server operation for the authenticated account only. Revoke sessions and invitations, deny subsequent access, remove private records and handle owned or abandoned households explicitly.
- [ ] Preserve the remaining household on member deletion. Describe retained backups and offline copies accurately. Limit local cleanup to the affected account after confirmed success and support safe retry.

## Non-goals

Ownership transfer UI, administrative bulk deletion or live deletion of existing user accounts during tests.

## Acceptance criteria

- [ ] Disposable fixtures verify cancel, stale login, wrong user, sole owner, owner with members, former owner and ordinary member. No retry deletes a different account or shared household.
- [ ] Document the order of server operations and recovery after an injected failure. Verify current and previously issued sessions cannot restore deleted access.

## Reference

`auth.js`, `sync.js`, foreign keys in `supabase/migrations/202611290001_household_auth.sql` and `docs/AUTHENTICATION.md`. Review a server endpoint and migration together.