# In the Bank — PWA MVP (v0.1)

A mobile-first pescatarian reset planner for November 29–December 24, 2026. No package install or build step. Vanilla HTML, CSS, JavaScript; no trackers, third-party scripts or network calls for app data.

## Run locally

From this folder, run `python3 -m http.server 8080` then open `http://localhost:8080`. On Windows, use `py -m http.server 8080` if needed. The PWA service worker requires localhost or HTTPS. The single-file preview is provided separately for a quick look; it is not installable and browser file storage/clipboard behavior can vary.

## Install on iPhone

Host the contents of this folder on an HTTPS static host (e.g. GitHub Pages). Open the published URL in Safari, use Share → Add to Home Screen. First visit requires a connection; the service worker caches the app shell and data for offline use. Source recipe links still need internet. The actual iOS install experience has not been tested on physical hardware.

## Working MVP

- All 26 days, including revised Well Fed-inspired Week 1; later weeks retain the earlier menu. Breakfast recurrence, leftover lunches, meal swapping and household serving settings.
- Structured recipe records, links to original inspiration, components, and selected variants; one-tap recipe and week copying. Adaptations are original, not published recipes, and have not been kitchen-tested.
- Grocery aggregation by ingredient and unit; pantry exclusions, purchased checkboxes, custom grocery entries and ≤1,000-character newline-separated King Soopers batches. Quantities are recipe-use quantities, not optimized package counts. Some differing units still remain separate. Common oils/spices are treated as pantry items; check stock before ordering.
- Weekly Cookup tasks derived from ingredient/recipe selections, with completion state, safe-storage reminders and one-tap copying.
- Days banked, date-based progress and optional private daily check-ins; January experiment backlog. No diagnosis or predicted symptom schedule.
- Local storage persistence; manual household JSON export/import (excludes personal progress and check-ins). Private progress export only, not import. No real-time synchronization, accounts, authentication, actual cart creation, Health integration or live API calls. Local data is not encrypted; do not store sensitive records on a shared device. Clearing site data erases local entries. Household import replaces data, rather than merging.

## Technical decisions

`data.js` is the seed catalog and dinner schedule. `app.js` handles local storage, recipe graph expansion, scheduling, grocery batching, UI and export. `sw.js` handles offline shell caching. Update cache version when deploying changes. The base data model uses recipe IDs, per-serving ingredient quantities and nested component refs; the app uses separate storage keys for shared household content and private progress. It is a prototype, not a production multi-user app. The current rules prevent cycles when expanding the seeded recipe graph. Variants with a protein swap modify grocery ingredients; note-only variants are explicitly manual. Cookup guidance is templated, not an optimized prep scheduler. Some component quantities are scaled as needed rather than rounded to a full prepared batch.

## Next milestone

Connect an authenticated shared backend (e.g. Supabase or another provider, to be selected), implement row-level access control and household invitations, merge/concurrency handling, secure private journal storage and offline synchronization. Add recipe editing, full unit normalization and component batch inventory, richer experiment logs, and validated Instacart handoff. No API keys or service credentials should be placed in client-side code. Keep King Soopers clipboard export as the verified MVP workflow.

Acceptance criteria: https://docs.google.com/document/d/13LkTocA3G8YWbDBGR8eT8k6TSQq2ntG7WlVEDbeGF3M/edit

## Verification performed

JavaScript syntax checked with Node. Mobile Chromium rendering and interaction smoke tests passed at 390 px for all four weeks and all five tabs, with simulated browser clipboard/storage. Verified recipe graph expansion, protein substitution, grocery batches ≤1,000 characters, pantry exclusion, prep state writes, completion/check-in actions and meal swapping. The environment blocked localhost and file navigation, so actual browser persistence across reloads, real clipboard, service worker registration, offline caching and iOS installation remain unverified.
