# In the Bank

A phone-first pescatarian meal-planning and wellness PWA. This v0.1.3 baseline continues the supplied v0.1 application: the adopted pastel botanical design, 40 recipes/components and the November 29–December 24, 2026 plan. The production app uses vanilla HTML/CSS/JavaScript with no runtime dependencies, trackers or network calls for app data.

## Run and validate

Use Node 22 or later (CI uses 24). Unit tests and the static build do not require package installation:

```sh
npm test
npm run build
npm start
```

Open [the local project-path preview](http://localhost:8080/in-the-bank/). Root `/` works too. The server serves only the public shell from `dist/`, not the repository or exports. Rebuild after changing source; bump the shell cache version in `sw.js` when changing any public asset. Existing installs show a reload action when a new worker is waiting.

For real-browser tests, install the single development dependency and browser engines:

```sh
npm ci --ignore-scripts
npx playwright install chromium webkit
npm run test:browser
```

On Linux CI, use `npx playwright install --with-deps chromium webkit`. Browser tests use a temporary localhost port, synthetic data and disposable browser profiles; screenshots in ignored `test-results/` are for visual inspection. This is Chromium and WebKit emulation, not a physical iPhone installation test.

## Implementation

- `data.js`: seed recipes, source attribution and four display weeks (8/7/7/4 days).
- `engine.js`: pure recipe graph expansion, servings/leftovers, compatible-unit aggregation, King Soopers batching, progress/date helpers and household validation/export projection.
- `app.js`: existing DOM views/actions, separate local stores, clipboard/export/import, save/offline/update status.
- `style.css`: the adopted design kit’s palette, locally bundled Plus Jakarta Sans, floating dock, scrolling recipe page/ingredient drawer and accessible mobile controls.
- `artworks.js` and `assets/artworks/`: seven verified public-domain paintings for the date-by-date mosaic, with credits, rights metadata and at least two palette matches each.
- `sw.js`: public-shell offline cache isolated to the installation path; user-accepted updates.
- `scripts/`: an explicit public-file build and preview server. `dist/` is generated and ignored.
- `tests/`: Node domain/build tests and Playwright interaction/PWA checks.

Recipe components specify required component servings per base recipe yield. Expansion follows each graph path and sums all ingredient demand, including repeated shared-component uses; prepared batch inventory is future work. Volumes normalize US teaspoons/tablespoons/cups; mass aliases normalize pounds/ounces. Count, package sizes, dry/cooked ingredients and weight/volume remain distinct. Grocery totals describe recipe use, not optimized package purchases.

Dinner settings specify dinner eaters and independently reserved lunch portions. Only a following automatic-leftover lunch adds a dinner reserve. Manual lunches remove that reserve; takeout uses a backup. Zero reserved portions disables automatic leftovers and leaves a single backup lunch portion. Shopping for the cooking week includes its cross-week lunch reserve; the next week's list does not purchase those leftovers twice. Cooking-view scaling is a preview; household settings drive groceries. Purchased marks include quantity, so increased requirements return to the shopping list. Earlier v0.1 ingredient-only purchase marks may need to be checked again after upgrading.

## Privacy and persistence

`in-the-bank:v1` holds household plans, portions, pantry, groceries, prep and recipe ratings. `in-the-bank:private:v1` holds progress/check-ins/experiment selections. Household exports whitelist only shared fields; imports reject unknown fields and invalid nested data. Private export is a separate explicit action. Corrupt saved records are retained until an explicit reset; failures remain visible, and a failed household save does not prevent a private save attempt.

Local storage is unencrypted and accessible to anyone using that browser profile. There are no accounts, server permissions or cross-device sync. Clearing site data loses local entries. Household import replaces the device plan; private import is not implemented. Export a backup before clearing storage. Never put actual private exports, credentials, journal entries or medical records in this repository. Ignore rules and a public-file-only build reduce accidental exposure, but do not replace reviewing staged changes.

## Deployment and installation

[Deployment instructions](docs/DEPLOYMENT.md) explain the GitHub Pages workflow and release steps. The workflow validates PRs and deploys `dist/` only from `main` after Pages is configured. This development task prepares and commits the workflow; it does not push or publish a website.

The manifest has relative start/scope URLs, standalone display and 192/512px icons. Supported installation needs HTTPS or localhost; iPhone Safari uses Share → Add to Home Screen. See the [MDN installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) and [installation guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing). First use needs a connection to cache the shell; recipe source links always need internet.

## Adopted design and painting mosaic

The app follows `design/` and [the design system](docs/DESIGN_SYSTEM.md): Today / Plan / Cook / Shop / Bank navigation, pastel cards, a local font and a painting mosaic. Cook mode scrolls its title and controls away, leaving a large reading area beside an independently scrollable ingredient rail and supports an ingredient drawer, component return and device-local checklists. These checkmarks do not consume inventory. Recipes and Weekly Cookup live under Cook.

Painting choice and cooking checklists/positions use `in-the-bank:ui:v1`, separate from shared household and private wellness exports. Each completed date reveals its own tile; changing paintings preserves progress. The seven original-color paintings are cached for offline use. Read [artwork provenance and selection](docs/ARTWORK.md) and run `npm run test:artwork` to verify actual pixels against the two-color criterion. The full reference kit remains outside the public build, except its reviewed font/token/icon assets; `private-reference/` was not copied or published.

## Product status

Read [requirements](docs/REQUIREMENTS.md), [implementation review](docs/REVIEW.md), [roadmap](docs/ROADMAP.md) and [validation evidence and remaining checks](docs/VALIDATION.md). The full acceptance criteria exceed v0.1 scope. Accounts/shared persistence are v0.2; recipe management and structured variations v0.3; inventory/dynamic Cookup v0.4; wellness trends/experiments v0.5. Instacart and Health remain feasibility work. Existing adaptations are attributed, original and untested in a kitchen; note-only variations require manual ingredient adjustments. No orders, live integrations or health effects are claimed.
