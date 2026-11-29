# v0.1 validation evidence

Validated November 29, 2026 for the v0.1.1 working baseline, continued from source commit `41a2138`. This report distinguishes automated evidence from hosted and physical-device checks that have not been performed.

## Automated checks passed

| Area | Evidence |
| --- | --- |
| Domain and build | `npm test`: 20 tests passed. The actual 40-recipe catalog and all 26 dates validate. Coverage includes nested scaling, diamond graphs/shared demand, missing/circular references, protein swaps, serving settings, manual/takeout/zero-reserve/cross-week leftovers, compatible-unit aggregation, progress/date boundaries, strict import validation and household export filtering. |
| King Soopers batching | Exact 1,000-character boundary including newline; oversized or multiline ingredient rejection; empty lists; Unicode; complete ingredient preservation; every seeded week at maximum household portions. Browser previews stay within the limit and exclude pantry/purchased entries. Actual clipboard contents checked in Chromium. |
| Mobile layouts | Chromium and WebKit: all four weeks and five tabs at 320, 375, 390, 430 and 768 pixels, with no horizontal document overflow (200 combinations). Narrow date controls, primary action icons and navigation measured at least 44px; progress grid adjusted to retain usable targets. Cooking dialogs and screenshots visually inspected. |
| Browser persistence | Both engines: bank state, private check-in/notes, servings, dinner swaps and dependent backup lunches, manual groceries, purchased items, pantry and Cookup state survive reloads. A changed ingredient quantity returns to the shopping list rather than retaining an old purchase mark. |
| Household privacy and import | Both engines: household downloads exclude bank/journal/experiments; private backup is separate. Invalid nested data and unexpected private fields are rejected without replacing current data. A confirmed valid household replacement preserves private entries. All test entries are synthetic. |
| Save/load errors | Both engines: a simulated household quota error remains visible while the private save still succeeds. Corrupt stored household JSON is preserved, renders a visible error and is not overwritten by unrelated actions. |
| Offline shell | Both engines: worker scope and all nine cached public assets inspected under `/in-the-bank/`. The preview server was fully stopped; the app reloaded from cache, showed a connection warning and all five tabs remained usable. Chromium's online hint remained true after some cached reloads, so the app also checks the uncached public worker URL. |
| Worker lifecycle | Both engines: registration failure and failed precache become visible. Chromium: a changed worker waits for the reload action; accepted activation preserves stored entries and removes only caches with its own scoped prefix, leaving other caches intact. |
| PWA metadata | Build checks relative start/scope, standalone display and actual 192/512px PNG dimensions. Chromium's installability check returned no errors at both root and project path using a temporary regular profile. Private profiles disable installation and are not used for this check. |
| Build and dependency setup | `npm ci --ignore-scripts` succeeded with the lockfile. `npm run build` succeeded; the artifact contains only the nine allowed public files plus `.nojekyll`, and rejects unexpected pre-existing output files. No production dependencies. |

`npm run test:browser` passed 28 scenario groups: 15 in Chromium and 13 in WebKit. Browser tests use temporary profiles and a localhost server, with no real user records. WebKit's network-emulation option produced an internal reload error, so offline verification instead shuts down the actual server in both engines; cached reload succeeds without an available server.

Representative text contrast ratios are 4.75:1 for muted text on the page background, 5.19:1 for muted text on paper, 6.06:1 for green on the soft background and 7.30:1 for paper text on green. Muted text was slightly darkened after the original background contrast measured 4.49:1. These checks and visible focus styles support accessibility but are not a complete assistive-technology audit.

## Remaining release checks

- Publish the reviewed build when authorized; check the actual hosted HTTPS URL, asset responses, worker scope and update behavior on GitHub Pages. The workflow has been prepared but has not run in GitHub during this task.
- On a physical iPhone, test Safari Share → Add to Home Screen, icon/standalone launch, keyboard entry/zoom, safe areas, portrait/landscape scrolling, return visits and airplane-mode relaunch. Exercise VoiceOver and text enlargement. WebKit emulation does not verify these OS-level behaviors.
- Paste the generated complete batches into the actual King Soopers app and review interpretation. The 1,000-character rule is the user's supplied constraint, not a claimed retailer API integration.
- Check actual iPhone clipboard permissions and fallback copying, and test a hosted update with entries retained. Real recipe/source links were preserved but not all destinations have been reverified; source links require a connection.

## Product limitations retained

This is a local, unencrypted, single-browser prototype. There are no accounts, cross-device household synchronization or private server access rules. Household import replaces rather than merges; private import is absent. Program dates remain fixed. Recipe directions are original untested adaptations, some variants are note-only, unit normalization is limited to compatible US volume/mass aliases, and grocery quantities are not package counts. Cookup remains heuristic and does not create inventory. AC-11 is documented for v0.4; no prepared availability, consumption deduction, freshness calculation or prep-aware instruction behavior is claimed in this version.

See `REQUIREMENTS.md` for AC-01 through AC-11 and `ROADMAP.md` for the staged implementation plan.
