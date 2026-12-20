---
status: planned
created: 2026-12-20
priority: medium
tags:
- v0.3.0
- progress
- work
depends_on:
- '006'
parent: '001'
created_at: 2026-12-20T21:19:26.134544Z
updated_at: 2026-12-20T21:19:26.134544Z
---

# Collect private paintings across programs

## Overview

The existing painting should keep its earned tiles even as users extend, repeat or switch programs.

## Requirements

- [ ] Keep the original 26 tile-to-day assignments and selected artwork. Assign each additional banked run/day to one stable personal tile, continuing across shorter runs. Keep mappings after undo so re-banking never shifts other tiles.
- [ ] Complete a painting at 26 filled tiles. Show the next painting and a gallery of prior paintings with dates or run/day labels, counts, credits and artwork choice per painting. Reopening a tile restores its gap and updates the count.
- [ ] Keep shared completion independent. Retain the current Bank Day action and separate private tile control. Persist mappings only in private state, preserving device-local artwork preference unless explicitly changed.

## Non-goals

New paintings, public leaderboards or unlocking progress for someone else.

## Acceptance criteria

- [ ] An existing 25/26 user fills the last original tile. The next banked day starts a second painting. Undo and re-bank the original day and switch artwork without shifting any tile.
- [ ] Test a seven-day run followed by 19 more banked days for a new user, plus simultaneous private updates, reload and export isolation. The partner’s gallery stays independent.

## Reference

`app.js` (`bankMosaic`, `canBank`, `saveUI`), `state.js` (`validPrivate`), `artworks.js`, `docs/ARTWORK.md`. Include stable assignments in the versioned private schema with matching SQL validation.