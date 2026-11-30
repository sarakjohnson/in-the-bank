# Validation evidence

## Approved cooking layouts

Validated on the isolated `codex/cooking-focus-ui` branch as `0.2.0-beta.4-cooking`. The user selected Matching panels for the split view and Ingredients above for the drawer. The shared checkout's concurrent plan work remains separate.

- `npm test`: all 34 tests pass. `npm run build` passes with the public allowlist unchanged and a new shell cache version.
- `npm run test:browser`: all 54 scenario groups pass across Chromium and WebKit. The selected unfinished step and ingredient tiles have the same green background, with no ingredient stripe; completed steps have a different muted background and no strikethrough. Completing a step clears selection and highlights. Keyboard focus returns to the step selector, and completion can be explicitly undone.
- Nonadjacent ingredient references highlight without changing recipe order. The drawer opens into two columns above full-width directions, with components spanning both columns; its open/closed state survives closing/reopening the recipe. Both layouts retain exact variation/component highlights and saved reading positions. Existing completed-step migration still passes, and library cooking changes leave household/wellness stores untouched.
- All weeks/tabs fit at 320, 375, 390, 430 and 768px. Synthetic split/drawer screenshots were visually reviewed. Local offline reopening, scoped worker updates, root/project-path installability and authentication regressions pass. Physical iPhone installation remains a separate manual check.

## Cooking and Today follow-up

Validated on the isolated `codex/cooking-focus-ui` branch as `0.2.0-beta.3-cooking`, based on the previously deployed beta.2. Concurrent completion-driven plan work in the shared checkout was preserved separately.

- `npm test`: 34 tests pass, including explicit ingredient/component references for every step in all 40 recipes, invalid-reference rejection, 30 unique attributed quotes, deterministic daily cycling, local/UTC midnight separation and daylight-saving transitions.
- `npm run build`: public allowlist and worker assets now include `quotes.js`; 28 public URLs are cached. No quote API or new dependency is used.
- `npm run test:browser`: 54 scenario groups pass (38 core, 16 authentication) across Chromium and WebKit. Tests exercise first tap/keyboard selection without completion, second-tap deselection, separate completion/undo state, exact ingredient highlights, protein variations, component return, drawer highlighting, zero-ingredient steps and older checklist migration. Library-only previews leave household/private records untouched.
- At 390px, Today’s dinner card begins within the first 180px, and the old greeting is absent. Quotes follow the controls, remain stable that day, update at local midnight without a reload, and stay consistent after reload/navigation. Long quotations fit at 320, 390 and 768px.
- Ingredient text/quantities are 13–14px with row targets of at least 44px. Both engines retain the metadata-scroll-away behavior and full-height reading capacity. Synthetic screenshots in `test-results/` were visually reviewed.

Splitting the 15 single-paragraph recipes preserves the original directions word for word when joined, including temperatures, timing and attribution. Previously completed full-paragraph checklists become all corresponding actions complete. No household persistence schema or prepared-inventory behavior changes in this branch.

## Previously deployed beta.2 evidence

Validated November 29, 2026 for v0.2.0-beta.2. This beta retains the adopted botanical UI and recipe engine, adding Supabase sign-in and separate household/private server snapshots. The v0.1.3 cooking workspace fix remains in place.

## Automated results

| Area | Evidence |
| --- | --- |
| Domain, sync and build | `npm test`: 28 tests passed. Catalog/engine coverage includes all 40 recipes and 26 dates, nested/shared components/cycles, variations, portions, manual/takeout/cross-week leftovers, grocery units/batches, progress, imports and household export filtering. Sync tests cover account-scoped snapshots, offline retry, independent failures, concurrent edits, revision conflicts, remote refresh and unreadable-data recovery. Configuration rejects privileged keys and fails closed for unconfigured production. Build checks public assets, icon dimensions and worker asset parity. |
| Painting criterion | `npm run test:artwork`: all seven original JPEGs passed the pixel-based two-color criterion. Nearest nonneutral palette matches within CIELAB ΔE76 ≤18 must each cover at least 1% of the image. Each work also has museum-verified public-domain metadata, source/rights links and a credit line. |
| Browser suite | `npm run test:browser`: 48 scenario groups passed: 32 core regressions (17 Chromium, 15 WebKit) and 16 authentication scenarios (8 per engine). Screens and dialogs were visually reviewed from synthetic-data screenshots. |
| Mobile and controls | All four display weeks and five existing functional areas were exercised at 320, 375, 390, 430 and 768px, plus Today at each width: 210 combinations without horizontal document overflow. Date tiles, navigation and primary controls retain touch-sized targets. WebKit dropdowns were corrected with explicit appearance styling and measured at least 44px. |
| Today and navigation | The default Today dashboard shows actual dinner, tomorrow's computed lunch, current-week prep/grocery counts and private reflection access. The dock follows Today / Plan / Cook / Shop / Bank. Recipes and Cookup remain available under Cook. |
| Painting mosaic | Both engines: 26 independently labeled date tiles, nonconsecutive reveals, undo of just the selected date, persistent painting changes with completion preserved, and full 26-tile completion. Artwork changes do not replace or clear private progress. |
| Cook mode | Both engines: recipe title/controls scroll out of view, the ingredient rail uses at least 85% of the available reading height, ingredient and step checks retain their state and the recipe reading position is restored after component navigation, component navigation/back, close/reopen and reload persistence, and narrow/optional ingredient drawers. Opening and checking recipes writes only device UI preferences, without consuming inventory or writing household/wellness records. |
| Grocery workflow | Exact 1,000-character/newline boundary, empty/oversized/multiline/Unicode cases, complete ingredient lines and maximum household portions. Pantry/purchased exclusions and manual items persist; changed quantities return to shopping. Chromium clipboard contents match displayed batches and preserve recipe author/source attribution. |
| Data boundaries | Both engines: banking, private notes/ratings, portions, meal swaps, Cookup and grocery state survive reloads. Household downloads exclude bank/journal/experiments/UI preferences. Invalid nested/private-field imports preserve current records; a confirmed household replacement preserves private entries. Failed household saves still allow a private save attempt, and corrupt JSON is kept rather than overwritten silently. |
| Offline and updates | Both engines reload with the preview server fully stopped, retaining all app areas and the local font/painting assets under `/in-the-bank/`. All 27 cached public URLs were inspected. Authentication scenarios reopen an unexpired cached account offline (Chromium protocol offline mode; WebKit with the preview server stopped), retain pending edits and surface a reconnect conflict. Supabase API responses and private records are excluded from the worker cache. Registration/precache errors remain visible. Chromium verifies waiting updates, accepted reload and scope-isolated cleanup. |
| Authentication | Real auth/app/sync code with a fake SDK transport: signed-out gate, failed login, signup/recovery forms with focused email-confirmation screens and password-field removal, confirmed legacy private import, separate records, invitation display, expired-session lock, refusal of cached fallback after authorization errors, sign-out, second-account cache isolation and missing-configuration lock. No live emails/passwords are sent by tests. |
| Live database/API | Migration applied successfully. Six transactional SQL checks using synthetic identities passed: anonymous denial, cross-household/private isolation, membership escalation denial, invitation/replay rules, shared edits, snapshot constraints and revision guards. All fixtures rolled back. Anonymous REST returned 401 for all five application tables. Email login/confirmation, callback URLs and both GitHub Actions configuration secrets were verified. |
| Installability | Manifest start/scope remain relative; 192/512px icons match the new four-tile brand. Chromium reported no installability errors at root and project paths in a temporary regular profile. |

Browser checks use disposable profiles and synthetic entries. Screenshots and color-analysis output are ignored in `test-results/`; real user exports were not used. The v0.1.3 baseline passed 20 domain/build tests and 32 browser groups before authentication was added.

## Remaining release checks

- One confirmed real-account sign-in was observed in the local preview. Complete two-person household acceptance on separate devices and real password-recovery delivery. Owner member-removal UI, invite revocation and account deletion remain before full v0.2 acceptance.
- The GitHub Pages workflow is prepared but has not been run in GitHub by this task. After authorized publication, verify the hosted HTTPS URL, asset responses, scope and updates.
- On a physical iPhone, test Safari Add to Home Screen, the icon and standalone launch, keyboard/text enlargement, safe areas, orientation, return visits, VoiceOver and airplane-mode relaunch. Automated WebKit does not exercise the iOS Home Screen UI.
- Paste batches into King Soopers and review interpretation. The supplied 1,000-character constraint is implemented; no retailer/cart integration is claimed.
- Verify actual iPhone clipboard permissions/fallbacks and hosted worker updates with entries retained. Existing recipe links were preserved, but not all destinations have been reverified.

## Scope retained

Supabase provides authenticated household/private server permissions and polling sync. Local offline copies remain unencrypted; sign-out removes the session but retains scoped snapshots for later retry. Previously downloaded data cannot be remotely erased. See `AUTHENTICATION.md` for exact offline/conflict behavior and remaining account administration work. Program dates remain fixed. Household import replaces rather than merges; private JSON-file import is absent (explicit legacy-device private import is supported). Recipe adaptations are untested, some variants remain note-only and groceries represent usage rather than package counts. Cookup is heuristic. Cooking checkmarks do not create stock. AC-11 remains v0.4 work.
