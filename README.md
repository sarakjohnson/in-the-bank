# In the Bank

A phone-first pescatarian meal-planning and wellness PWA. This v0.2.0-beta.5 continues the supplied v0.1 application: the adopted pastel botanical design, 40 recipes/components and the 26-day household meal sequence. The app keeps its vanilla HTML/CSS/JavaScript architecture and uses the official Supabase SDK for sign-in and authorized household/private persistence.

With the `leanspec` CLI installed, run `node specs/next.cjs` to see active and ready work in the [LeanSpec queue](specs/README.md). Start work branches from the latest `main` and include spec updates in the same PR as the change.

## Run and validate

Use Node 22 or later (CI uses 24). Install dependencies, then build and validate:

```sh
npm ci --ignore-scripts
# Copy .env.example to ignored .env.local and configure Supabase (see docs/AUTHENTICATION.md).
npm test
npm run build
npm start
```

Open [the local project-path preview](http://localhost:8080/in-the-bank/). Root `/` works too. The server serves only the public shell from `dist/`, not the repository or exports. Rebuild after changing source; bump the shell cache version in `sw.js` when changing any public asset. Existing installs show a reload action when a new worker is waiting.

`npm start` watches the preview server and its imported build allowlist, restarting when either changes. Keep rebuilding browser source into `dist/`. If a server was started before watch mode was added, stop it once and run `npm start` again. A browser refresh does not restart Node; an old process can return 404s for newly allowlisted scripts even when the rebuilt HTML includes them. Verify those scripts return 200 from the running preview before handing off a local build. Do not clear site data to fix missing shell files.

For real-browser tests, install the browser engines:

```sh
npm ci --ignore-scripts
npx playwright install chromium webkit
npm run test:browser
```

The [installed app upgrade test](docs/VALIDATION.md#upgrading-an-installed-app) builds the previously deployed revision from Git. If a shallow local checkout lacks that revision, run `git fetch --no-tags origin 185ebbf2b839f393752fd2fa7adc63cd752ac28a` before browser or disposable staging tests. CI fetches it automatically when needed.

On Linux CI, use `npx playwright install --with-deps chromium webkit`. Browser tests use a temporary localhost port, synthetic data and disposable browser profiles; screenshots in ignored `test-results/` are for visual inspection. This is Chromium and WebKit emulation, not a physical iPhone installation test.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before changing functionality. It covers persistence review, schema migrations, authorization checks and the database-before-shell release order.

## Implementation

- `data.js`: seed recipes, source attribution and four display weeks (8/7/7/4 days).
- `engine.js`: pure recipe graph expansion, servings/leftovers, compatible-unit aggregation, King Soopers batching, progress/date helpers and household validation/export projection.
- `app.js`: DOM views/actions, clipboard/export/import and save/offline/update status.
- `checkin.js`, `effects.js`: optional icon-led check-in sliders/context pills and reduced-motion-aware banking confetti.
- `auth.js`, `sync.js`, `state.js`: public sign-in gate, authenticated loading, versioned offline queues and shared/private validation/defaults.
- `supabase/`: household/private schema, RLS and reversible synthetic authorization checks.
- `style.css`: the adopted design kit’s palette, locally bundled Plus Jakarta Sans, floating dock, scrolling recipe page/ingredient drawer and accessible mobile controls.
- `quotes.js`: 30 attributed habit quotations, selected by local calendar date and available offline; see `docs/QUOTES.md`.
- `artworks.js` and `assets/artworks/`: seven verified public-domain paintings for the date-by-date mosaic, with credits, rights metadata and at least two palette matches each.
- `sw.js`: public-shell offline cache isolated to the installation path; user-accepted updates.
- `scripts/`: an explicit public-file build and preview server. `dist/` is generated and ignored.
- `tests/`: Node domain/build/sync tests and Playwright UI/PWA/authentication checks.

Recipe components specify required component servings per base recipe yield. Expansion follows each graph path and sums all ingredient demand, including repeated shared-component uses; prepared batch inventory is future work. Volumes normalize US teaspoons/tablespoons/cups; mass aliases normalize pounds/ounces. Count, package sizes, dry/cooked ingredients and weight/volume remain distinct. Grocery totals describe recipe use, not optimized package purchases.

Dinner settings specify dinner eaters and independently reserved lunch portions. Only a following automatic-leftover lunch adds a dinner reserve. Manual lunches remove that reserve; takeout uses a backup. Zero reserved portions disables automatic leftovers and leaves a single backup lunch portion. Shopping for the cooking week includes its cross-week lunch reserve; the next week's list does not purchase those leftovers twice. Cookbook meals open with household portions (dinner plus reserved lunches, breakfast, or lunch); standalone components retain their base batch yield. Today and Plan use the actual scheduled portions. Cooking-view scaling is a preview; household settings drive groceries. Purchased marks include quantity, so increased requirements return to the shopping list. Earlier v0.1 ingredient-only purchase marks may need to be checked again after upgrading.

To reschedule dinner, open **Plan → Week at a glance** and drag its **Move** handle onto another dinner or day tile. The two days exchange dinners and their variations, and both following lunches update automatically. Tap Move or activate it with the keyboard to choose any of the 26 plan days, including another week. Manual lunches stay as set. Groceries and Cookup recalculate, and changed shopping lists are flagged for review. Escape or dropping outside a day cancels a drag.

The meal plan advances only when either household member selects **Bank Day N** at the bottom of Today, in Plan, or in Bank. Day 1 stays current across midnight, later dates, reloads and offline reopening until completed. The next unfinished day opens immediately; shopping and Cookup follow the same four plan weeks. All recipes remain available for preview, and undo reopens a completed day without removing later work. Completion also banks that day privately for the person who clicked it; private banking alone does not move the household plan.

The explicit completion action upgrades a legacy v1 household snapshot to v2 with shared `completed` flags. Recipes, swaps, portions, grocery/prep checks and legacy private banks keep their existing stable identifiers. Existing private records are never inferred as shared completion. `supabase/migrations/20261130012748_completion_driven_plan.sql` was applied to the configured hosted project on November 30, 2026. It accepts both versions without rewriting records; reverting to an older shell after v2 writes requires a compatible client, not deletion of completion data.

Private check-ins start with narrow icon/label tiles and saved-value badges. Choosing a category opens its tap/drag scale below the grid. Only the scale currently being edited is shown; selecting another replaces it, and saved values remain on the tiles. Returning to a plan day starts compact. Tapping a category again or pressing Escape closes that field, with clear unlogged states, preset context pills and optional custom notes. Current phase appears above the Bank mosaic; January experiments are hidden without deleting stored private selections. Shopping has shared per-week To shop / Ordered / Done states, a homepage Done toggle and a review indication if ingredients change after an order. Status does not place retailer orders or change individual purchased checks.

Shopping status explicitly upgrades the household snapshot to v3, preserving v1/v2 reading support and all existing completions. `supabase/migrations/20261130014202_shopping_status.sql` was applied after the completion migration on November 30, 2026. Both migrations passed live synthetic rollback tests. See [authentication/storage](docs/AUTHENTICATION.md) for remote migration versions; do not replay these migrations against the configured project. A different environment needs the compatible schema before this shell is published.

## Privacy and persistence

Sign-in is required before loading the application UI. Supabase RLS restricts plans/groceries/prep to household members and wellness records to their individual owner. Settings creates one-use household invitation codes. Each confirmed new account begins with its own household; it cannot see another household without an invitation.

Changes use account-scoped offline queues and expected server revisions. Conflicts retain local edits until an explicit server reload; export a backup before resolving them. An existing cached session can reopen offline until it expires. Authentication, email confirmation and refresh need a connection. Previous device-only records remain untouched and can be copied separately from Settings with confirmation; private entries are never automatically uploaded.

Local storage is unencrypted. Sign-out locks the UI but retains account-scoped offline copies for later retry. Export before clearing site data. Household export excludes private check-ins; private export is separate. Never commit credentials, personal exports, journal entries or medical records. See [authentication, configuration and access controls](docs/AUTHENTICATION.md) for setup and exact limitations.

## Deployment and installation

[Deployment instructions](docs/DEPLOYMENT.md) explain the GitHub Pages workflow and release steps. The workflow validates PRs and deploys `dist/` only from `main` after Pages is configured. This development task prepares and commits the workflow; it does not push or publish a website.

The manifest has relative start/scope URLs, standalone display and 192/512px icons. Supported installation needs HTTPS or localhost; iPhone Safari uses Share → Add to Home Screen. See the [MDN installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) and [installation guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing). First sign-in needs a connection to load the account and cache the shell; recipe source links always need internet.

## Adopted design and painting mosaic

The app follows `design/` and [the design system](docs/DESIGN_SYSTEM.md): Today / Plan / Cook / Shop / Bank navigation, pastel cards, a local font and a painting mosaic. Today puts its interactive cards first and shows a daily habit quote below them. Cook mode scrolls its title and controls away beside a compact ingredient rail/drawer. Selecting a step highlights its ingredients and reveals a separate completion checkbox; only that checkbox marks it done. Component return, checklists, selection and reading positions are kept on the device. These checkmarks do not consume inventory. Recipes and Weekly Cookup live under Cook.

Painting choice and cooking checklists/positions use a per-user UI key, separate from shared household and private wellness exports. Each completed date reveals its own tile; changing paintings preserves progress. The seven original-color paintings are cached for offline use. Read [artwork provenance and selection](docs/ARTWORK.md) and run `npm run test:artwork` to verify actual pixels against the two-color criterion. The full reference kit remains outside the public build, except its reviewed font/token/icon assets; `private-reference/` was not copied or published.

## Product status

Read [requirements](docs/REQUIREMENTS.md), [implementation review](docs/REVIEW.md), [roadmap](docs/ROADMAP.md) and [validation evidence and remaining checks](docs/VALIDATION.md). The full acceptance criteria exceed this beta. Supabase accounts/shared persistence are implemented; real two-person acceptance, owner removal UI and account deletion remain for v0.2; recipe management and structured variations v0.3; inventory/dynamic Cookup v0.4; wellness trends/experiments v0.5. Instacart and Health remain feasibility work. Existing adaptations are attributed, original and untested in a kitchen; note-only variations require manual ingredient adjustments. No orders, live integrations or health effects are claimed.
