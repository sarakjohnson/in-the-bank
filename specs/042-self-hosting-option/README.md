---
status: draft
created: 2026-12-20
priority: low
tags:
- future
- discovery
created_at: 2026-12-20T21:24:05.857459Z
updated_at: 2026-12-20T21:24:05.857459Z
---

# Evaluate a developer-managed GitHub and Supabase deployment

## Overview

A developer may need independent infrastructure. Assess a separate self-hosting path without requiring ordinary households to configure hosting.

## Requirements

- [ ] Outline a reproducible fork, fresh Supabase project, forward migrations, email delivery, redirect URLs, public build configuration, subpath caching, backup, upgrades and release verification. Separate operator and end-user responsibilities.
- [ ] Identify any project-specific references, seed content, migration history differences and cost or maintenance risks. Compare them to standard household signup. Keep credentials and privileged operations outside the client.

## Non-goals

Provisioning infrastructure, publishing forks, collecting tokens or changing the running app’s backend at login.

## Acceptance criteria

- [ ] Record a proceed or defer decision and a clean-environment checklist covering independent data, signup, recovery, membership, offline behavior and upgrade rollback. No secrets or household payloads appear in examples.

## Reference

`docs/DEPLOYMENT.md`, `docs/AUTHENTICATION.md`, `scripts/config.cjs`, `scripts/build.cjs`, `supabase/migrations/`. Discovery only.