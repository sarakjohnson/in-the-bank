# Review of the supplied v0.1 implementation

Reviewed November 29, 2026 against the supplied Word requirements and the user's current development request. Baseline commit: `41a2138`. The initial report and plan were presented before implementation changes.

## Completion-driven plan follow-up

The current user request supersedes this review’s fixed-calendar baseline. Today and plan weeks now follow shared meal-day completion, independent of calendar time. The first unfinished day remains current until explicitly completed; preview, undo, all recipes and existing grocery/prep allocations are retained. Personal mosaic/check-ins remain private. The v2 household validator and subsequent v3 shopping migrations were applied and verified on the configured hosted project on November 30, 2026; they do not copy private records or rewrite saved meals. Other environments need the compatible schema before shell publication; see `AUTHENTICATION.md`.

## Architecture worth retaining

The baseline is a dependency-free static PWA: `data.js` supplies 40 recipes and the 26-day schedule; `app.js` combines calculations, local storage and DOM rendering; `style.css` establishes the botanical mobile design. There is no backend. Shared household and private data already have separate local-storage keys. Relative shell URLs already suit a Pages project path.

Retain this architecture and extract only calculation/validation functions into `engine.js`, usable by both the browser and Node's built-in test runner. Keep DOM views and user actions in `app.js`. No framework, bundler, database or service account is needed for v0.1.

## Findings and disposition

| Finding in baseline | Impact | v0.1 action |
| --- | --- | --- |
| Lunch recipes always scale to one; dinner always adds reserved lunch even after a manual override | Incorrect grocery demand and wasted portions | Use configured lunch portions; reserve only for actual next-day leftovers, including cross-week dependencies. Zero reserved portions means a one-portion backup lunch. |
| Ingredients merge only by exact unit | Duplicate quantities such as tablespoons and cups | Normalize compatible volume/mass units while retaining ingredient identity and dry/cooked distinctions. |
| Import checks only some outer types; unknown fields survive and export serializes all state | Malformed imports can crash rendering; imported private fields could leak in later household exports | Strict shape/content validation plus an explicit household export projection; invalid data leaves current state unchanged. |
| Failed/corrupt local loads silently use defaults; worker registration failures are swallowed | Users cannot tell persistence/offline support failed | Visible persistent status for load/save/worker problems and offline state. |
| Save writes household/private together; settings can partially mutate before an invalid input is found | Unrelated storage failure blocks the second write; invalid settings can partly change memory | Attempt each store independently and validate settings before applying. |
| Worker cache prefix is origin-wide and cache-first indefinitely; immediate activation can mix shell versions | Neighbor deployments can interfere; users can remain stale | Scope cache names to the worker path, serve a coherent versioned shell, and offer a reload for waiting updates. |
| Recipe copy contains source URL but omits author | Attribution is incomplete outside the app | Include author with original links/adaptation notes. |
| Compact icons/day cells and 14px text fields | Small touch areas and potential iPhone input zoom | Raise control targets and editable field text while preserving palette/layout; validate narrow screens. |
| No automated tests, build artifact allowlist or CI | Regressions and accidental publishing of nonpublic files | Domain/browser suites, public-only build and GitHub Actions Pages workflow. |
| Tracked `.DS_Store` and no privacy ignore rules | Unnecessary metadata and future export/credential risk | Remove tracked metadata and add ignore rules; review staged files. |

## Explicit gaps carried forward

Full AC-09 household accounts/sync/permissions do not exist. Local-storage keys and export filtering are privacy boundaries for this prototype, not access control on a shared browser. Cookup tasks are heuristic and lack quantities/inventory. Note-only variations do not change groceries. Full recipe authoring, multi-recipe meal editing, package sizing, structured experiments, weekly wellness trends, private import and integration feasibility remain in the roadmap. The fixed reset dates are intentionally retained for this baseline.

## Implementation plan

1. Record requirements, persistent instructions, gaps and versioned roadmap.
2. Extract a small pure engine and add regression tests around the actual seeded catalog and synthetic graph edge cases.
3. Connect corrected calculations, data validation, safe export and visible save/offline/update states to the existing UI.
4. Add a static build allowlist and Pages workflow, and validate root/project paths, mobile browsers, persistence, worker caches and offline behavior.
5. Document remaining physical-device/hosted checks, review changes for private data and commit a working version. Publishing and backend selection are separate follow-up actions.
