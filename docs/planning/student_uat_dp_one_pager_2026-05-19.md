# Student UAT — Differential Privacy One-Page Document

Date: 2026-05-19

## Student Goal

Act as a student using ScholarTeX to create a one-page document explaining differential privacy, then exercise the app features and record what works or needs fixing.

## Created Document

Project:

```text
/tmp/scholartex-uat-parent/Differential-Privacy-One-Pager
```

Main source:

```text
/tmp/scholartex-uat-parent/Differential-Privacy-One-Pager/main.tex
```

Compiled PDF:

```text
/tmp/scholartex-uat-parent/Differential-Privacy-One-Pager/main.pdf
```

Result:

1. The document compiles successfully.
2. The PDF is one page.
3. Final PDF size: 62,178 bytes.
4. Topic covered: epsilon, noise, sensitivity, privacy budget, utility trade-off, and deployment cautions.

## Features Created So Far

### Project and Editor

1. Electron desktop app.
2. React/TypeScript renderer.
3. Typed preload IPC bridge.
4. Local project creation from templates.
5. Existing project opening.
6. File tree.
7. File search.
8. File create.
9. Folder create.
10. Rename.
11. Delete.
12. Safe file reads.
13. Atomic saves.
14. Stale-save conflict detection.
15. Conflict recovery snapshots.
16. Monaco-style source editor.
17. Editor save shortcut.
18. Editor compile shortcut.
19. Bottom logs/diagnostics/test-gate panel.

### Templates

1. Base article template.
2. Base conference template.
3. Base journal template.
4. Base thesis template.
5. CORE/ICORE 2026 venue catalog.
6. 991 total templates visible in the app.
7. Template search.
8. Category filters.
9. Offline-readiness filter.
10. Template preview.
11. Template creation from preview.
12. Official template source catalog.
13. Offline template cache status.
14. Cache download action.
15. Cache recheck action.
16. Custom ZIP template import.
17. GitHub template import.
18. Save current project as reusable user template.

### Compile and PDF

1. `latexmk` availability check.
2. Project compile action.
3. Structured compile diagnostics.
4. Missing package detection.
5. PDF preview bridge.
6. PDF data URL safety check.
7. PDF zoom controls.

### Document Intelligence

1. Document indexing.
2. Section extraction.
3. Citation extraction.
4. Bibliography extraction.
5. Label/reference extraction.
6. Equation extraction.
7. Figure/table extraction.
8. Variable extraction.
9. Acronym-order checks.
10. Duplicate-label checks.
11. Missing-citation checks.
12. Missing-reference checks.
13. SQLite document index persistence.
14. Source-linked deterministic findings.
15. Feedback category filters.
16. Source marker navigation.

### Project Knowledge

1. Markdown evidence indexing.
2. Text evidence indexing.
3. CSV/TSV evidence indexing.
4. JSON/JSONL evidence indexing.
5. Evidence file summaries.
6. Evidence chunk navigation.
7. Deterministic evidence retrieval.
8. Evidence injection into supervisor prompts.

### AI and Review

1. Ollama health check.
2. Local model status.
3. Reviewer profile selector.
4. Editable review checklist.
5. Venue-specific reviewer profiles.
6. AI chat panel.
7. Suggested prompt chips.
8. Supervisor review request.
9. Structured model output validation.
10. Approval-only suggested edits.
11. Suggested edit diff preview.
12. Suggested edit open action.
13. Suggested edit apply action.
14. Review cache.
15. Full-paper advanced review.
16. Readiness scores.
17. Claim-evidence map.
18. Reviewer-risk simulation.
19. Rewrite suggestions.
20. Revision plan.
21. Markdown report export.

### Git and Collaboration

1. Git status.
2. Git init.
3. Diff viewer.
4. Commit.
5. AI review snapshot on commit.
6. Branch creation.
7. GitHub remote connection.
8. Pull.
9. Push.
10. History timeline.
11. Restore.
12. Conflict surfacing.
13. Synced-folder provider detection.
14. Project lock heartbeat.
15. External-change detection.
16. Sync status panel.
17. Recovery snapshot listing.
18. Collaboration guidance.

### Privacy and Local Data

1. `.latexai/` artifact inventory.
2. Metadata-only privacy manifest export.
3. Generated document-index cleanup.
4. Review-cache cleanup.
5. Project-lock cleanup.
6. Recovery snapshot cleanup.
7. Confirmation flow for destructive cleanup.
8. Privacy panel.

### Runtime, Packaging, and Release

1. Runtime settings dialog.
2. Local environment health check.
3. Copyable setup commands.
4. Electron Builder packaging.
5. Release assets.
6. Branded icons.
7. Release audit.
8. Release readiness.
9. Signing/notarization readiness.
10. Optional student UAT test flow.

## Planned Features

1. Real runtime Electron bridge smoke test that launches the app and asserts `window.latexai`.
2. Full post-bridge visual UAT for every UI button with a real open project.
3. Atomic release asset generation to remove race conditions.
4. Better status messaging when bridge or dependency setup fails.
5. Installed local model setup so supervisor review can run end-to-end.
6. Automatic citation verification.
7. Full reviewer simulation beyond the current deterministic advanced review.
8. Real-time multi-user editing.
9. CRDT collaboration.
10. Cloud-hosted compilation.
11. Browser-only version.
12. Mobile app.
13. Template marketplace.
14. Enterprise admin controls.
15. Multi-provider AI billing/provider routing.

## Actions Used During This Student Session

### Live UI

1. Launched the Electron app with `pnpm dev`.
2. Verified the desktop bridge after the preload fix.
3. Opened the template dialog.
4. Confirmed the template dialog loads 991 templates.
5. Confirmed base template preview and create buttons render.
6. Confirmed main no-project disabled states.
7. Confirmed PDF pane renders.
8. Confirmed AI Chat pane renders.
9. Confirmed feedback panel renders.
10. Confirmed local environment panel reports 5/6 services ready.

### Student Document Workflow

1. Created a one-page differential privacy LaTeX document.
2. Added a project settings file.
3. Added evidence notes for supervisor/project knowledge.
4. Compiled the document.
5. Fixed missing-package compile issues.
6. Recompiled to a one-page PDF.

### Service-Backed Feature UAT

The optional UAT test was run with:

```bash
SCHOLARTEX_UAT=1 pnpm exec vitest run tests/uat-student-flow.test.ts
```

It exercised:

1. Template listing.
2. Official source listing.
3. Template cache status.
4. Project open.
5. Create project file.
6. Save project file.
7. Rename project file.
8. Delete project file.
9. Read source file.
10. Atomic save with expected hash.
11. Compile service.
12. PDF preview service.
13. Document reindex.
14. Knowledge reindex.
15. Evidence retrieval.
16. Advanced review.
17. Advanced review export.
18. Ollama status.
19. Supervisor review request.
20. Git init.
21. Git diff.
22. Git commit.
23. Git branch creation.
24. Git remote setup.
25. Git status.
26. Recovery snapshot creation.
27. Sync/collaboration status.
28. Privacy local data status.
29. Privacy manifest export.
30. Recovery cleanup.
31. Save as reusable template.

Result:

```text
1 test file passed, 1 test passed
```

## Verification

Passed:

```bash
~/.scholartex/bin/latexmk -pdf -interaction=nonstopmode -halt-on-error main.tex
SCHOLARTEX_UAT=1 pnpm exec vitest run tests/uat-student-flow.test.ts
pnpm verify
```

Default verification result:

1. Typecheck passed.
2. ESLint passed.
3. Vitest passed.
4. Production build passed.
5. 27 test files passed.
6. 2 opt-in files skipped.
7. 128 tests passed.
8. 2 opt-in tests skipped.

## Issues Found

### STUDENT-UAT-001 — Native UI Automation Could Not Reliably Click Every Visible Button After Restart

Severity: P1

Observed:

1. Computer Use exposed only the outer Electron window for some post-restart states.
2. Coordinate click attempts returned a macOS `noWindowsAvailable` Apple event error.
3. This limited direct manual clicking of every single visible button in this pass.

Impact:

1. We validated many features through the live app and service-backed UAT, but not every UI button was directly clicked in the live window.

Fix:

1. Add a proper Electron runtime/visual UAT harness.
2. Use Playwright Electron or an equivalent app automation tool to click every toolbar, panel, dialog, and context action deterministically.

### STUDENT-UAT-002 — Local AI Model Is Not Installed

Severity: P1

Observed:

1. Ollama is running.
2. Ollama reports no installed models.
3. The app reports `5/6 services ready`.
4. Supervisor review cannot complete as a true LLM review until a model is installed.

Impact:

1. AI chat UI renders.
2. Ollama status works.
3. Supervisor review request is exercised, but true LLM feedback is blocked by missing model.

Fix:

1. Install the configured model:

```bash
ollama pull llama3.1:8b
```

2. Re-run the student UAT flow and AI chat/manual review.

### STUDENT-UAT-003 — One-Page Draft Initially Used Packages Missing From TinyTeX

Severity: P2

Observed:

1. `microtype.sty` was missing.
2. `enumitem.sty` was missing.
3. The first two compile attempts failed.

Impact:

1. The draft had to be simplified to packages available in this local TeX setup.

Fix:

1. Either install common packages in TinyTeX or keep base templates constrained to known available packages.
2. The final document compiles successfully after removing those packages.

### STUDENT-UAT-004 — Release Asset Generation Can Race With Tests

Severity: P2

Observed:

1. Previously, `pnpm verify` failed when run concurrently with `pnpm package:dir`.
2. Cause: release asset generation clears `build/icons/` while the release asset test can read it.

Fix:

1. Make release asset generation atomic by writing to a temp folder and renaming into place.

## Feature Coverage Summary

Covered directly in live UI:

1. App launch.
2. Bridge readiness.
3. Environment readiness.
4. Template dialog load.
5. Template preview rendering.
6. PDF pane.
7. AI Chat pane.
8. Feedback panel.
9. Disabled no-project states.

Covered through service-backed UAT:

1. Project file operations.
2. Compile.
3. PDF preview.
4. Document index.
5. Knowledge index/retrieve.
6. Advanced review/export.
7. Supervisor review request path.
8. Git.
9. Sync/recovery.
10. Privacy.
11. Save-as-template.
12. Template catalog/cache status.

Not fully covered yet:

1. Direct click-through of every visible UI button after opening a real project.
2. Native folder/file dialogs.
3. True LLM-generated feedback, because no local model is installed.
4. Git pull/push against a real remote.
5. Suggested edit apply from a real model response.

## Next Fix Phase

1. Install or configure a local Ollama model.
2. Add Playwright/Electron UAT automation.
3. Re-run a full click-through UAT against the open differential privacy project.
4. Make release asset generation atomic.
