# In the Bank requirements

The app reduces household meal-planning effort using pescatarian meals, reusable components, weekly preparation and optional private wellness tracking. It must remain useful beyond the initial November 29–December 24, 2026 program. This document translates the supplied product requirements into development scope; the current user request selects GitHub Pages and a PWA for v0.1, superseding the source document's open hosting decision.

Source: *In the Bank — Product Requirements & Acceptance Criteria*, v1.0, November 29, 2026, supplied as a Word document. Its acceptance criteria describe the target product, not a claim that v0.1 implements everything. Reference instructions do not override the user's request or grant permission to connect services or publish data.

Visual authority: the adopted `design/` kit, `docs/DESIGN_SYSTEM.md` and `docs/UX_PATTERNS.md`. The user requested a public-domain painting bank with at least two palette colors per work for the progress mosaic; the guide’s other UI patterns are adopted without fabricating future inventory.

## Non-negotiable requirements

- Phone first, primarily iPhone, with botanical styling, readable text, large controls and no horizontal scrolling in primary workflows.
- Preserve the existing application and source attribution. Keep original adaptations distinct from published recipes and retain author/source/adaptation metadata when copying.
- Components and nested recipes scale by required servings; cycles fail safely. Grocery demand includes each use of a shared component exactly once, with compatible units combined.
- Dinner portions and reserved lunch portions are independently adjustable. Manual lunches supersede automatic leftovers; takeout uses backup lunches in v0.1.
- King Soopers is the default grocery destination. Export complete ingredient lines in automatic batches of at most 1,000 characters, counting newlines. No ingredient may be split or truncated.
- Household data and private wellness data stay separate. Never commit credentials, medical records or journal entries. No fabricated health measurements, sync, diagnoses or orders.
- Prefer a simple architecture with no production dependencies unless a concrete requirement warrants them.
- The user selected a public sign-in page on GitHub Pages, Supabase authentication and protected application records. v0.2.0-beta.2 separates shared household snapshots from per-user wellness records using database RLS. Static source, assets and the seed recipe catalog remain public. GitHub Actions secrets configure deployment; they do not password-protect Pages.

## Acceptance criteria and release scope

| ID | Target behavior | v0.1 scope and remaining work |
| --- | --- | --- |
| AC-01 | Current week/day, breakfast/lunch/dinner, dates/themes, takeout status, all four weeks, individual swaps and recurrence exceptions | Completion-driven 26-day household sequence, shown as numbered days and four plan weeks. Only completing the current day advances it; calendar changes do not. Preview and undo retain every planned recipe and shopping allocation. Plan dinner Move handles support dragging between days and a touch/keyboard picker across all 26 days; occupied days exchange dinners and their variations. |
| AC-02 | Cooking view with yield, quantities/units, time, ordered instructions, dietary/adaptation notes, author/source and optional cookbook/page; copy one recipe or a week's recipes; all meal/component kinds | Existing library retained; copy includes author/source. Approved Matching panels rail and Ingredients above drawer, component return and device-local checks/positions. An unfinished selected step and its explicit ingredient/component references share a green fill; completion uses grey and a Done label. Only the separate step checkbox changes completion; ingredient tiles stay in recipe order without independent checkboxes. Time remains a combined estimate. Recipe editing and expanded metadata are v0.3. |
| AC-03 | Meals reference recipes/components/orders; nested recipes, named protein/vegetable/seasoning variations; selection updates ingredients, preparation and dietary notes; no cycles; consolidated component demand | Nested quantities, path cycle detection and protein swaps tested. Arbitrary multi-recipe meal authoring, fully structured variations and component inventory remain v0.3–v0.4. Note-only variants are explicitly manual. |
| AC-04 | Independent dinner/reserved-lunch settings, scaled yield, automatic leftovers, takeout extras or backups, dependent lunch recalculation, manual override | Correct quantity and grocery recalculation in v0.1, including week boundaries and program end. Backup lunch when no reserved portions; ordering extra takeout portions later. |
| AC-05 | Consolidate groceries by ingredient/normalized unit, quantities, pantry exclusions, manual items, purchase checks, copy and store handoff with cart/substitution review | Compatible volume/mass aliases combined without converting dry to cooked or count to weight. Automatic King Soopers copy batches are the v0.1 handoff. Shared per-week To shop / Ordered / Done status and a homepage Done toggle track user-confirmed shopping, flagging later list changes for review. Package sizing and Instacart validation remain future work. No checkout integration. |
| AC-06 | Sunday Cookup derived from meals, quantities/task order, storage/freezing and Wednesday refresh; completion, prepared inventory and Hot Plate suggestions; Friday plan/Saturday shop cadence | Existing derived checklist and completion retained. Quantified task scheduling, inventory and inventory-aware suggestions are v0.4. |
| AC-07 | Start/end, current day, elapsed/banked days separately, persistent date completion/undo, missed-day continuity, observation prompts, finish summary/next steps | Shared meal-day completion advances both members to the first unfinished day. Personal banking/check-ins stay private. Undo reopens a day without clearing later work; all 26 complete opens a finish summary. Painting tiles retain their original banked identifiers and earned progress. Calendar deadlines and elapsed-day gating are removed. |
| AC-08 | Optional 1–5 energy/sleep/mood/focus/digestion/satiety, cravings, notes/habits/confounders, weekly trends; optional dated/source/unit health/lab metrics | Private check-ins now use narrow tiles with saved scores and display only the tap/drag scale currently being edited, with explicit unlogged/clear states and optional preset context pills with preserved custom notes. Weekly trends, habit schema, imported health metrics and experiments are v0.5/future. Missing measurements stay missing. |
| AC-09 | Two authorized household members share consistent plans/recipes/prep/groceries; explicit permissions, private journals/labs, mobile usability, install/offline/conflict/save feedback and portability | v0.2 beta adds Supabase sign-in, household invitations, RLS, separate private records and account-scoped offline sync with explicit conflict resolution. Live synthetic SQL checks verify authorization; browser tests use a fake SDK transport. Real two-person acceptance, owner removal UI and account deletion remain before full v0.2 acceptance. |
| AC-10 | Variation-level recipe ratings/notes influence menus; structured January tests with baseline/food/serving/date/washout/observations/decision; longer clinician-guided cardiovascular experiments | Existing variation ratings retained. The user removed January experiments from the UI; previously saved private selections remain intact for export. Notes/menu selection in v0.3; structured experiments/trends in v0.5. Yogurt is already included and is not an eliminated food. |
| AC-11 | Prepared component batches, prep-aware cooking, inventory-adjusted Cookup and groceries, accessible preparation states and time saved | Added directly by the user during this development task. Full criteria below; implementation is v0.4, using authorized household synchronization from v0.2. Existing prep checkboxes do not create inventory in v0.1. |

## AC-11 Prepared Component Inventory and Prep-Aware Cooking

Added by the user on November 29, 2026. These are target acceptance criteria for v0.4, not existing v0.1 behavior.

### Prepared inventory

- Completing a meal-prep task creates a prepared inventory record with the actual yield, preparation date, storage location and recommended use-by date.
- Support multiple batches of the same component.
- Track available, reserved and consumed quantities independently.
- Allow manual quantity adjustments, freezing, thawing, discarding and replenishment.
- Synchronize household inventory across authorized users.

### Prep-aware cooking instructions

- Recipe steps can reference reusable prepared components.
- Display a consistent preparation-status icon on eligible instructions and associated ingredients.
- Support not prepared, partially available, ready to use, frozen and storage-check states.
- When sufficient usable inventory exists, replace preparation instructions with instructions to retrieve and measure the prepared component.
- When partial inventory exists, calculate the outstanding quantity and scale preparation instructions accordingly.
- Do not count expired or otherwise unusable inventory as available.
- Allow users to override inventory suggestions.
- Deduct actual quantities upon confirmed consumption, not when a recipe is merely opened.

### Weekly Cookup integration

- Calculate required preparation quantities across all scheduled meals.
- Consolidate duplicate preparation tasks.
- Account for existing usable inventory before recommending additional prep.
- Display upcoming meals that depend on each prepared component.
- Recalculate requirements when meals, variations or serving sizes change.

### Shopping integration

- Exclude raw ingredients for components that are already sufficiently prepared.
- Include ingredients needed to replenish missing quantities.
- Carry forward usable prepared inventory into subsequent weeks.

### Design requirements

- Use consistent status icons with accessible text labels.
- Sea glass indicates ready to use; butter yellow indicates partially prepared; neutral indicates not prepared; dusty coral indicates a storage or freshness concern.
- Frozen inventory also has an explicit icon and accessible text label; color alone never conveys a state.
- Display preparation time saved when a component is already available.

## Defaults and content

The four plan weeks contain 8, 7, 7 and 4 days. They retain the original meal/theme order (comfort, Mediterranean, takeout, Mexican, takeout, Asian and exploration), independently of actual weekdays. Brands can be swapped. Breakfast defaults are yogurt Monday/Wednesday/Friday, oats Tuesday/Thursday, tofu scramble Saturday and savory breakfast Sunday. Default household servings are two for dinner, one reserved lunch and one breakfast.

Week 1 retains tomato lentil stew; salmon cakes with potatoes and lemon cabbage salad; Sweetgreen; tropical shrimp bowls with jicama slaw; Chipotle; tofu Pad Thai with Sunshine-style Sauce; Moroccan chickpea–cauliflower Hot Plate; and vegetarian Chocolate Chili. Melissa Joulwan and the Well Fed series inspire components, variations, Weekly Cookup and Hot Plates. Adaptations are untested and not reproduced cookbook text; preserve existing source links without implying all links have been reverified.

The plan advances at the household’s pace; November 29–December 24 keys remain internal stable identifiers rather than deadlines. Prior private banking never silently becomes shared completion.

The reset permits seafood, tofu, tempeh, legumes, produce, nuts, seeds, potatoes, intact grains, unsaturated oils and plain nonfat Greek yogurt. It avoids meat/poultry, added sugar, alcohol, refined/flour-based grains and other dairy; minimize yolk reliance. These are user-supplied product rules, not medical guidance or strict Whole30 certification. Restaurant ingredients require review.

## v0.1 release checks

1. Existing 26-day content works across all weeks/tabs and retains the visual direction.
2. Automated tests cover expansion, nested/shared components/cycles, variations, servings, leftovers/overrides/takeout, unit aggregation, 1,000-character batching and persistent progress/privacy boundaries.
3. Invalid household files and failed storage do not silently replace usable data. Export excludes all private fields.
4. A public-file-only Pages artifact loads from a project subpath. Worker installation, cache isolation, offline reload and updates have browser evidence.
5. Manifest/icons and narrow mobile layouts pass automated checks. Actual iPhone Add to Home Screen, launch and airplane-mode use remain a physical-device release check.

## Longer-term success measures

Both household members independently find tonight's dinner and see consistent saved plans after v0.2. Grocery totals require no manual duplicate reconciliation. Tomorrow's leftovers and prep are clear. Banking survives return visits. Validate the proposed 15-minute weekly planning and 90-minute Sunday prep targets in real household use; these are targets, not measured outcomes.
