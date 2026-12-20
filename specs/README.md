# In the Bank · Work queue

Run `node specs/next.cjs` from the repository root with Node 22+ and the `leanspec` CLI. For the first extension, start with [002 · Program identities](002-program-identities/README.md). The household track can proceed independently.

## Choose a scope

| Release | Goal | Work |
| --- | --- | --- |
| [v0.2](011-household-readiness/README.md) | Verify signup, household access, backup and account removal | 012–016 |
| [v0.3.0](001-reusable-programs/README.md) | Extend, repeat or change programs while keeping history and paintings | 002–010 |
| [v0.3.1](017-guided-setup/README.md) | Set preferences, join or create a household and build a plan | 018–020 |
| [v0.3.2](021-ai-plan-import/README.md) | Copy a [prompt](023-copy-prompt/README.md), review a [portable menu](022-menu-format/README.md) and confirm | 022–025 |
| [v0.3.3](026-custom-recipes/README.md) | Author, adapt and import recipes and components | 027–032 |
| [v0.4](033-prepared-inventory/README.md) | Track batches across Cookup, shopping and cooking | 034–040 |

[Device-only use](041-device-only-option/README.md) and [self-hosting](042-self-hosting-option/README.md) are draft investigations. Production stays authenticated. Detailed formats, limits and UX choices are proposed acceptance targets. The original reset and saved records are compatibility requirements.

## Resume in one folder

Use the full folder name or all three digits with LeanSpec. A short search such as `1` can match a different folder from `001`.

1. Run `node specs/next.cjs`. Resume active work first. It lists up to five ready tasks by priority and ID, excluding drafts and release summaries.
2. Run `node specs/next.cjs 005` for direct links or `node specs/next.cjs 021` for one release. Read the selected spec with `leanspec view 005`. Inspect its parent and relevant dependencies, then open only the referenced code and required project guidance. Search with `leanspec search "leftovers" -l 3`.
3. Start with `leanspec update 005 --status in-progress`. Use `leanspec update 005 --check "Scope cached records"` only once supported by evidence. Replace a short **Handoff** paragraph in the body when pausing. Keep the latest decision, next unchecked action and one test or file pointer. Keep logs, transcripts and generated artifacts out of specs.
4. Follow [CONTRIBUTING.md](../CONTRIBUTING.md) and [AGENTS.md](../AGENTS.md). Record migration impact, checks and evidence in the spec. Close with `leanspec update 005 --status complete` only after verification. Review a release when its children finish. Run `node specs/next.cjs --check` after edits.

IDs stay stable. LeanSpec metadata and checklists are the only live tracker. The queue reads CLI JSON because LeanSpec 0.3.0 lacks working Markdown dependency and validation commands. It checks structure, links and cycles. Confirm implementation against the code and tests.

## Add work

Run `leanspec capabilities -o json`, `leanspec board --tag v0.3.0` and a focused search first. Prepare the body below the metadata in [the template](../.lean-spec/templates/spec-template.md). Use `leanspec create` with title, status, priority, tags, body, parent and actual blockers in one call. Use the release tag, one topic and `work` for a deliverable. Reserve `release` for a rollup. Avoid linking a parent as a prerequisite.

Keep each numbered folder focused on one result. Aim for under 2,000 tokens per spec. Keep long examples beside its README and link to shared rules. Retain finished specs in place. Retire obsolete work with `leanspec update <id> --status archived` after resolving live dependencies.
