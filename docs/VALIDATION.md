# Validation evidence

Validated November 29, 2026 for v0.1.3. This release adopts the supplied design guide and public-domain painting mosaic while retaining the existing recipe engine and household/private state schema.

## Automated results

| Area | Evidence |
| --- | --- |
| Domain and build | `npm test`: 20 tests passed, covering the actual 40-recipe catalog, all 26 dates, nested/shared component scaling and cycles, variations, portions, manual/takeout/cross-week leftovers, grocery units/batches, progress, imports and household export filtering. The build checks exact public assets, font/image packaging, icon dimensions and worker asset parity; unreviewed design references remain outside the public bundle. |
| Painting criterion | `npm run test:artwork`: all seven original JPEGs passed the pixel-based two-color criterion. Nearest nonneutral palette matches within CIELAB ΔE76 ≤18 must each cover at least 1% of the image. Each work also has museum-verified public-domain metadata, source/rights links and a credit line. |
| Browser suite | `npm run test:browser`: 32 scenario groups passed, 17 in Chromium and 15 in WebKit. Screens and dialogs were visually reviewed from synthetic-data screenshots. |
| Mobile and controls | All four display weeks and five existing functional areas were exercised at 320, 375, 390, 430 and 768px, plus Today at each width: 210 combinations without horizontal document overflow. Date tiles, navigation and primary controls retain touch-sized targets. WebKit dropdowns were corrected with explicit appearance styling and measured at least 44px. |
| Today and navigation | The default Today dashboard shows actual dinner, tomorrow's computed lunch, current-week prep/grocery counts and private reflection access. The dock follows Today / Plan / Cook / Shop / Bank. Recipes and Cookup remain available under Cook. |
| Painting mosaic | Both engines: 26 independently labeled date tiles, nonconsecutive reveals, undo of just the selected date, persistent painting changes with completion preserved, and full 26-tile completion. Artwork changes do not replace or clear private progress. |
| Cook mode | Both engines: recipe title/controls scroll out of view, the ingredient rail uses at least 85% of the available reading height, ingredient and step checks retain their state and the recipe reading position is restored after component navigation, component navigation/back, close/reopen and reload persistence, and narrow/optional ingredient drawers. Opening and checking recipes writes only device UI preferences, without consuming inventory or writing household/wellness records. |
| Grocery workflow | Exact 1,000-character/newline boundary, empty/oversized/multiline/Unicode cases, complete ingredient lines and maximum household portions. Pantry/purchased exclusions and manual items persist; changed quantities return to shopping. Chromium clipboard contents match displayed batches and preserve recipe author/source attribution. |
| Data boundaries | Both engines: banking, private notes/ratings, portions, meal swaps, Cookup and grocery state survive reloads. Household downloads exclude bank/journal/experiments/UI preferences. Invalid nested/private-field imports preserve current records; a confirmed household replacement preserves private entries. Failed household saves still allow a private save attempt, and corrupt JSON is kept rather than overwritten silently. |
| Offline and updates | Both engines reload with the preview server fully stopped, retaining all app areas and the local font/painting assets under `/in-the-bank/`. All 21 cached public URLs were inspected. Worker registration/precache errors remain visible. Chromium verifies waiting updates, accepted reload, retained entries and cleanup isolated to the same scope. |
| Installability | Manifest start/scope remain relative; 192/512px icons match the new four-tile brand. Chromium reported no installability errors at root and project paths in a temporary regular profile. |

Browser checks use disposable profiles and synthetic entries. Screenshots and color-analysis output are ignored in `test-results/`; real user exports were not used. The previous v0.1.1 baseline passed 20 domain/build tests and 28 browser groups before this design update.

## Remaining release checks

- The GitHub Pages workflow is prepared but has not been run in GitHub by this task. After authorized publication, verify the hosted HTTPS URL, asset responses, scope and updates.
- On a physical iPhone, test Safari Add to Home Screen, the icon and standalone launch, keyboard/text enlargement, safe areas, orientation, return visits, VoiceOver and airplane-mode relaunch. Automated WebKit does not exercise the iOS Home Screen UI.
- Paste batches into King Soopers and review interpretation. The supplied 1,000-character constraint is implemented; no retailer/cart integration is claimed.
- Verify actual iPhone clipboard permissions/fallbacks and hosted worker updates with entries retained. Existing recipe links were preserved, but not all destinations have been reverified.

## Scope retained

This is a local, unencrypted prototype without accounts, server permissions or cross-device household synchronization. Program dates remain fixed. Household import replaces rather than merges; private import is absent. Recipe adaptations are untested, some variants remain note-only and groceries represent recipe usage rather than package counts. Cookup is heuristic. Cooking checkmarks are UI aids, not prepared stock. AC-11 inventory, freshness, time-saved estimates and prep-aware substitutions remain v0.4 work.
