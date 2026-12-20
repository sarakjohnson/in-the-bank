# In the Bank roadmap

See the [LeanSpec work queue](../specs/README.md) for deliverables, dependencies and acceptance criteria. The v0.3 sequence starts with reusable programs, then guided setup, portable AI menus and household recipe authoring. External household readiness can progress in parallel. The sections below provide product context and release goals.

## v0.1 Validate and prepare deployment

Preserve the supplied application and botanical UI. Separate pure calculations from DOM code, correct leftover quantities and compatible-unit aggregation, validate persisted/imported state, whitelist household exports and preserve copied attribution. Establish automated domain and real-browser checks. Add scoped offline caching, visible failure states, a public-file build and GitHub Pages workflow. Commit the validated baseline without publishing it.

The v0.1.2 design update adopts the supplied pastel botanical system, Today dashboard, floating navigation, split cooking view/drawer and seven verified public-domain mosaic paintings. It keeps the existing recipe engine and private/shared storage boundaries. Prepared inventory remains v0.4.

Exit: automated checks pass; audit/limitations are documented; physical iPhone installation checklist is ready. Hosted HTTPS and actual iPhone installation must be verified after publishing before claiming full device acceptance.

## v0.2 Authentication and shared household persistence

The user selected Supabase and a public sign-in screen with application data protected by authentication and RLS. v0.2.0-beta.2 adds email sign-in/confirmation/recovery, shared household snapshots, separate per-user wellness snapshots, one-use invitations, revision checks, offline pending edits and explicit legacy-device imports. The backend migration and access checks are in `supabase/`; configuration and limitations are in `AUTHENTICATION.md`.

The completion-driven plan update replaces calendar advancement with shared Day 1–26 completion, preview/undo, stable shopping/prep weeks and private banking. Its backward-compatible v2 snapshot validator and the v3 shared shopping extension were applied and verified on the configured hosted project on November 30, 2026. The compatible database must precede the new shell in every environment; follow `CONTRIBUTING.md` for future feature/schema updates.

Plan dinner moves add drag handles and a touch/keyboard destination picker across all 26 days. Occupied days exchange dinners with their variations; automatic next-day lunches, portions, groceries and Cookup follow the revised plan. Manual lunches and day/private records remain in place. This feature uses existing validated meal/variation overrides and requires no migration; hosted publication remains separate.

Complete two-person end-to-end acceptance with confirmed real accounts, owner-facing membership removal/invite revocation, account/data deletion and private-backup file import. Current administrative membership changes immediately restrict server reads/writes, but already downloaded offline copies cannot be remotely erased. Preserve revision conflicts for review rather than silently merging journal text or replacing another device's changes.

Exit: two authorized members see consistent household state; one cannot read the other's private data; membership revocation and concurrent/offline edits are tested. Never ship service-role keys to the browser.

## v0.3 Recipe management and library

Add recipe/component editing, source author/URL/cookbook/page/adaptation metadata, richer dietary notes, multi-recipe meals and fully structured variations. Variations update quantities, ingredients, preparation and notes together. Add variation-level notes/ratings and feedback-aware selection. Expand original pescatarian Well Fed-inspired adaptations while retaining source attribution. Make plan length and content reusable beyond the supplied 26-day sequence; calendar-independent pacing is already implemented.

Exit: authoring prevents invalid references/cycles; recipe views, copying, groceries and dietary notes agree for every variation. Review new recipes in the kitchen before describing them as tested.

## v0.4 Dynamic Weekly Cookup and inventory

Implement AC-11 in `REQUIREMENTS.md`. Completing prep records actual yield, preparation/use-by dates and storage location, with multiple batches per component and separate available, reserved and consumed quantities. Support adjustments, freeze/thaw, discard and replenishment, synchronized across authorized household members through the v0.2 persistence layer.

Consolidate component demand across scheduled meals, show dependent meals and scale outstanding prep after accounting for usable inventory. Recalculate for meal, variation and serving changes. Reduce raw grocery demand only for usable prepared quantities; include replenishment and carry usable batches across weeks. Keep expired or otherwise unusable batches out of availability and prevent double allocation.

Make ingredient and instruction references prep-aware: not prepared, partially available, ready to use, frozen and storage-check states. Sufficient inventory replaces prep with retrieve/measure directions; partial availability scales only missing preparation. Allow overrides, and deduct actual quantities only after confirmed consumption. Show consistent icons and accessible labels with sea glass for ready, butter yellow for partial, neutral for not prepared and dusty coral for storage/freshness concerns. Show preparation time saved.

Round prepared batches explicitly and suggest Hot Plates from available components. Support Friday planning, Saturday shopping, Sunday prep and Wednesday refresh.

Exit: test multiple batches, reservations and concurrent household edits; partial/expired/frozen inventory; overrides and confirmed consumption; cross-week carryover; dependent-meal recalculation; prep/grocery replenishment; and accessible states. Opening a recipe never consumes inventory. Prepared leftovers remain traceable, and storage/freezing guidance stays visible. Validate prep-time targets and displayed time savings in use.

## v0.5 Wellness trends and experiments

Add weekly reviews of optional check-ins and confounders without attributing effects to diet alone. Structure January experiments with baseline, food/serving, test dates, washout, observations and decisions; yogurt is already included. Optional weight and clinician-ordered labs need dates, sources and units. Keep wellness records private and distinguish observations from diagnosis.

Exit: missing values remain missing; trend calculations and private access are tested; exports respect explicit sharing choices.

## Future Integration feasibility

Validate actual Instacart partner/API options and store selection, cart review/substitutions and explicit checkout confirmation. Keep the King Soopers clipboard flow useful regardless of integration availability. Evaluate Health availability outside ChatGPT, consent, data minimization and the separation of household versus private data before choosing an integration. No integration is implied by this roadmap.
