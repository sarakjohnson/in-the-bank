---
status: planned
created: 2026-12-20
priority: high
tags:
- v0.2
- release
created_at: 2026-12-20T21:20:17.362113Z
updated_at: 2026-12-20T21:28:15.559247Z
---

# v0.2 · Open the app to independent households

## Overview

New accounts already receive an independent household. Finish the external signup, recovery and owner controls that make this safe to offer outside the original household.

## Requirements

- [ ] Keep GitHub Pages as the public shell and Supabase as the authenticated service. One current household per account, with private data restricted to the individual.
- [ ] Finish owner controls, private restore and deletion. Verify them on separate accounts and devices.

## Non-goals

Guided program selection, provider-specific sign-in and user-managed infrastructure.

## Acceptance criteria

- [ ] A new user without a GitHub or Supabase team account can confirm, recover access, plan independently and accept a household invitation.
- [ ] All children have evidence, including denial after removal and real two-person verification. Record pending device checks separately.

## Reference

AC-09 in `docs/REQUIREMENTS.md`, `docs/AUTHENTICATION.md` and `docs/VALIDATION.md`.

## Deliverables

- [012 · Verify email signup and recovery for non-team users](../012-external-signup/README.md)
- [013 · Let owners revoke invitations and remove members](../013-member-access/README.md)
- [014 · Restore an account’s private backup independently](../014-private-restore/README.md)
- [015 · Delete an account without stranding another member](../015-account-deletion/README.md)
- [016 · Prove two-person sync and private isolation on real devices](../016-household-acceptance/README.md)
