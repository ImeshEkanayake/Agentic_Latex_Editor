# UAT Report — 2026-05-19

## Scope

UAT pass against the running Electron development app for ScholarTeX after Phase 12.

Tested with:

1. Running app: `pnpm dev`
2. Manual UI inspection through the Electron window.
3. Static code/root-cause inspection for runtime failures.
4. Automated gates: `pnpm smoke`, `pnpm package:dir`, `pnpm verify`.

## Fix Update

Status as of 2026-05-19 13:59:

1. `UAT-001` is fixed.
2. The live Electron app now reports `Typed IPC bridge ready`.
3. The header now reports `5/6 services ready` instead of `Bridge unavailable`.
4. The template dialog now loads 991 templates through IPC.
5. `pnpm smoke`, `pnpm verify`, and `pnpm package:dir` pass after the fix.

Changed files:

1. `app/main/index.ts`
2. `tests/smoke/app-smoke.test.ts`

## Executive Summary

Initial UAT was blocked for core workflows because the renderer did not receive the Electron preload bridge. The bridge issue has now been fixed and verified in the live app. A broader end-to-end UAT pass should continue from project creation, compile, PDF preview, AI review, Git, sync, and privacy flows.

## Environment

1. App: ScholarTeX Electron dev build.
2. Renderer URL: `http://localhost:5173/`
3. Electron runtime from prior gate: `v39.8.10`
4. Current branch/worktree: local untracked project files.

## Manual UAT Results

### App Launch

Status: Fixed

Observed:

Initial observation:

1. Electron window opened.
2. Main shell rendered.
3. Header status showed `Bridge unavailable`.
4. Bottom log panel showed `Desktop bridge is unavailable.`
5. Toolbar status remained `Starting desktop services`.

Fixed observation:

1. Header reports `5/6 services ready`.
2. Feedback panel reports `Typed IPC bridge ready`.
3. Bottom log panel reports `[system] desktop bridge ready`.

Expected:

1. Preload bridge should expose `window.latexai`.
2. Header should show local environment/service status.
3. App should load templates, runtime settings, health checks, and app info.

### Create Project

Status: Fixed for template loading

Observed:

Initial observation:

1. `Create project` opened the template dialog.
2. Dialog showed `Desktop bridge is unavailable.`
3. Template count was `0`.
4. No templates were listed, so no project could be created.

Fixed observation:

1. `Create project` opens the template dialog.
2. Dialog loads 991 templates through IPC.
3. Base article, conference, journal, and thesis templates render with preview and create actions.

Expected:

1. Template dialog should load article, conference, journal, thesis, CORE/ICORE, saved, imported, and cached templates.
2. User should be able to preview and create a project.

### Settings

Status: Needs retest

Observed:

Initial observation:

1. Settings dialog opened with default values.
2. `Save Settings` showed `Desktop bridge is unavailable.`

Needs retest:

1. Runtime settings save should now be retested after the bridge fix.

Expected:

1. Runtime settings should load from main process.
2. Save should persist through typed IPC.

### PDF / AI Chat Pane Switch

Status: Passed

Observed:

1. PDF tab renders default draft preview.
2. AI Chat tab opens the chat panel.
3. Reviewer profile, checklist, prompts, and send controls render.

Limitations:

1. Actual chat/review calls were not validated because no active project exists and bridge is unavailable.

### Local Environment Recheck

Status: Failed

Observed:

1. Recheck remains unable to update environment status because bridge is unavailable.

Expected:

1. Recheck should call health-check IPC and show latexmk/Ollama/Git/model readiness.

### Disabled No-Project States

Status: Passed

Observed:

1. Save, save-as-template, compile, sync, Git, privacy, project-file creation, project-folder creation, and editor save are disabled with no open project.

Expected:

1. These actions should remain disabled until a project is open.

## Automated Gate Results

### Smoke

Command:

```bash
pnpm smoke
```

Result: Passed

1. 1 test file passed.
2. 1 test passed.

### Package Directory

Command:

```bash
pnpm package:dir
```

Result: Passed

1. Release assets generated.
2. Production build passed.
3. Electron Builder package-directory build passed.
4. Release audit passed.
5. Release readiness passed as `ready_for_unsigned_local_distribution`.

### Verify

Command:

```bash
pnpm verify
```

Result: Passed when run sequentially.

1. Typecheck passed.
2. ESLint passed.
3. Vitest reported 27 files passed, 1 skipped; 128 tests passed, 1 skipped.
4. Production build passed.

Important note:

1. `pnpm verify` failed once when run concurrently with `pnpm package:dir` because release asset generation clears `build/icons/` while the release-asset test reads it.
2. The sequential rerun passed.

## Bug Backlog

### UAT-001 — Preload Bridge Is Unavailable in the Live Electron App

Severity: P0 blocker

Status: Fixed

Area: Electron main/preload/runtime integration

Evidence:

1. Live app header shows `Bridge unavailable`.
2. Bottom panel shows `Desktop bridge is unavailable.`
3. Template dialog and settings dialog fail with the same bridge error.
4. Build output contains `out/preload/index.mjs`.
5. Main process currently points BrowserWindow preload to `../preload/index.js`.

Likely root cause:

`app/main/index.ts` uses:

```ts
preload: join(__dirname, "../preload/index.js")
```

but Electron Vite emits:

```text
out/preload/index.mjs
```

Impact:

1. Project creation/opening is blocked.
2. Template loading is blocked.
3. Runtime settings save is blocked.
4. Health checks are blocked.
5. Compile is blocked.
6. PDF loading for real project output is blocked.
7. Document indexing is blocked.
8. Knowledge indexing is blocked.
9. Git/sync/privacy actions are blocked.
10. AI review and suggested edit apply are blocked.

Applied fix:

1. Updated `app/main/index.ts` so BrowserWindow loads `../preload/index.mjs`.
2. Updated `tests/smoke/app-smoke.test.ts` so the smoke test requires the `.mjs` preload path and rejects the stale `.js` path.

Verification:

1. `pnpm smoke` passed.
2. `pnpm verify` passed.
3. `pnpm package:dir` passed.
4. Live app shows `Typed IPC bridge ready`.
5. Template dialog loads 991 templates.

Recommended follow-up:

1. Add a runtime integration test that launches Electron and asserts `window.latexai` exists.
2. Add a packaging audit check that verifies the BrowserWindow preload target exists in `out/preload/`.

Acceptance:

1. Header no longer shows `Bridge unavailable`.
2. `Create project` loads templates in the live app.
3. `Settings > Save Settings` reaches IPC instead of bridge error.
4. Live Electron smoke checks `window.latexai.system.getAppInfo()`.

### UAT-002 — Test Suite Does Not Catch Live Preload Bridge Failure

Severity: P1 high

Area: Test coverage

Evidence:

1. `pnpm verify` passes sequentially.
2. Live Electron app still has no bridge.
3. Renderer tests mock `window.latexai`, so they do not validate Electron preload wiring.
4. Smoke test checks source text only; it does not launch Electron or assert bridge availability.

Impact:

1. Production gates can pass while the shipped app is unusable.

Recommended fix:

1. Add an Electron runtime smoke test for preload availability.
2. Check preload file existence and extension in `tests/smoke/app-smoke.test.ts`.
3. Consider a Playwright/Electron or lightweight Electron launch test that evaluates `typeof window.latexai`.

Acceptance:

1. A wrong preload path fails CI.
2. `pnpm verify` fails if the bridge is missing.

### UAT-003 — Release Asset Test Can Race With Release Asset Generation

Severity: P2 medium

Area: Release tests/parallel execution

Evidence:

1. Running `pnpm verify` concurrently with `pnpm package:dir` failed with missing `build/icons/1024x1024.png`.
2. `pnpm package:dir` runs `release:assets`, which deletes and recreates `build/icons/`.
3. Sequential `pnpm verify` passed after generation completed.

Impact:

1. Parallel CI jobs or parallel agent work can produce flaky test failures.

Recommended fix:

1. Make release asset generation atomic by writing to a temporary folder and renaming it into place.
2. Or make `tests/release-assets.test.ts` generate assets in a temp directory rather than reading mutable project assets.
3. Avoid running package generation in parallel with tests until the generator is atomic.

Acceptance:

1. `pnpm verify` and `pnpm package:dir` can run concurrently without missing asset reads.

### UAT-004 — Runtime Status Text Stays on Starting Desktop Services When Bridge Fails

Severity: P2 medium

Area: Error state UX

Evidence:

1. Header center says `Starting desktop services`.
2. Header right says `Bridge unavailable`.
3. The app never transitions the center status to a clear failed state.

Impact:

1. Users get mixed signals: one status says starting, another says unavailable.

Recommended fix:

1. When bridge init fails, set the primary service status to `Desktop bridge unavailable`.
2. Keep setup guidance visible, but distinguish dependency setup from app bridge failure.

Acceptance:

1. Header status and bottom panel agree on the failure.

## Deferred UAT Areas

These must be retested after UAT-001 is fixed:

1. Create Article Draft project.
2. Create CORE/ICORE venue project.
3. Template search/filter/offline status.
4. Import ZIP.
5. Import GitHub template.
6. Save active file.
7. Compile project.
8. Real PDF preview.
9. Reindex document.
10. Feedback filters and source marker navigation.
11. AI chat send.
12. Full paper review and report export.
13. Suggested edit open/apply.
14. Git init, diff, commit, branch, remote, pull, push, restore.
15. Sync status panel.
16. Privacy manifest export and cleanup.
17. Save-as-template.
18. Keyboard shortcuts.

## Recommended Fix Order

1. Fix UAT-001 preload bridge path.
2. Add UAT-002 runtime bridge smoke coverage.
3. Re-run full UAT for project/template/editor/compile/AI/Git/privacy workflows.
4. Fix UAT-003 release asset race.
5. Polish UAT-004 status messaging.
