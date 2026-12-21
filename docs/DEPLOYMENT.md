# GitHub Pages deployment

The application is ready to package as static files; publishing is a separate action. The repository origin is `https://github.com/sarakjohnson/in-the-bank.git`. This working branch does not change the supplied checkout at `/Users/sara/Code/in-the-bank/`.

## Review and publish

Before promotion, record the candidate review required by [AGENTS.md](../AGENTS.md). The current offline queue fix needs a fresh shell cache and no server change. Keep the proposed program migrations out of a legacy shell release. See [the upgrade hold](PROGRAM_STORAGE.md#upgrade-hold-and-historical-replay) for the forward migration and rollback test scope.

The recipe-content schema and reviewed Week 1 payloads have been saved to Supabase separately from the shell. The local client integration (`recipe-content.js`, loaded before the authenticated application) must be released before the hosted app displays those database revisions. Its payload file in `recipes/` and SQL tests/migrations are not public website assets. This does not itself authorize a Git push or Pages publication.

1. Review the implementation branch and run the README validation commands. Complete the checks in `docs/VALIDATION.md`, including hosted/device checks after publication.
2. Push the reviewed branch and merge it into `main` when authorized. The configured hosted project already has the recipe-content, completion and shopping schema changes; the latter two were applied and verified on November 30, 2026. Other environments need these compatible migrations before publishing this shell. Do not replay them or bulk-push unreconciled migration history; see [AUTHENTICATION.md](AUTHENTICATION.md) and [CONTRIBUTING.md](../CONTRIBUTING.md). SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY must be configured as GitHub Actions secrets; these are already set for this project.
3. In repository Settings → Pages, select **GitHub Actions** as the publishing source. Ensure the `github-pages` environment permits `main` and use HTTPS.
4. Run **Validate and deploy Pages** on `main` (or use its main-branch push trigger). PRs run validation only. The validation job runs Node and Chromium/WebKit tests, builds the authenticated production `dist/` using those secrets and uploads only that directory. Missing configuration fails deployment. The deployment job requires `pages: write` and `id-token: write`.
5. Follow the deployment job's actual URL and check that the project path, assets and worker scope all end under `/in-the-bank/`. The expected default URL is [the repository's Pages address](https://sarakjohnson.github.io/in-the-bank/); it is not claimed to be deployed by this task.

The workflow uses the official configure/upload/deploy actions described in [GitHub's custom Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). It does not upload source docs, tests, Git metadata, environment files or local exports. `scripts/build.cjs` copies an explicit list of public assets and refuses unexpected files already in its output folder.

## Offline caches and updates

`pwa.js` registers the public worker and presents update/install failures before authentication. The sign-in screen retains the update notice if a stale client cannot read the household format. It is included in the explicit public build allowlist and worker assets. This fix needs no database migration. Existing cached shells may need the one-time recovery steps in [authentication troubleshooting](AUTHENTICATION.md#sign-in-blocked-by-an-older-cached-app) before they can load this change; publication remains a separate authorized action.

All asset and manifest URLs are relative. A worker is scoped to the application path, and each cache name includes that full scope. It caches only public HTML/CSS/JS/icons/manifest; account records use Supabase plus account-scoped local storage, never the worker cache. Supabase API responses are not cached by the worker. An active worker serves its coherent cached shell until a waiting update is accepted with the **reload to update** link, or all old clients close. Bump the current version in `sw.js` with each public-shell change. A changed cache version precaches the complete new shell before activation; a failed install leaves the old worker active.

Newer versions delete only caches with the same scoped prefix. The baseline's older unscoped `in-the-bank-v1.0.0` cache is intentionally left alone because other project paths may have used it. On the very first upgrade from the supplied v0.1, the old UI cannot display the new update prompt: close all tabs and Home Screen instances once, then reopen. Do not clear all site data to update, because that also deletes local entries.

For rollback, revert the public files, use a fresh cache version and redeploy; retaining the same cache version can serve stale files. Storage schema changes need explicit migrations before release. The new client reads v1, v2 and v3 household snapshots. Banking a meal day writes v2 with shared completion, and setting shopping status writes v3; private snapshots remain separate. Older shells reject unsupported snapshot versions, so rollback must retain v3 reading support and must not discard completion to force compatibility. Original device-only v1 keys stay untouched until explicit import. Export a backup before resolving conflicts or switching households.

## iPhone acceptance

Open the hosted HTTPS URL in Safari, use Share → Add to Home Screen, launch from the icon and verify standalone display, icon, text entry, safe areas, scrolling and return-visit persistence. After the initial online launch, use airplane mode and relaunch. Restore a connection, publish an authorized test update and confirm the reload prompt preserves entries. Test Safari and the Home Screen instance directly; automated WebKit emulation is supporting evidence, not an installation result.
