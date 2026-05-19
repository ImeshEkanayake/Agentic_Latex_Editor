# ScholarTeX

Local-first AI-assisted LaTeX editor planned as an Overleaf-class desktop workbench with Grammarly-style inline feedback and supervisor-style project review.

## Current Slice

The repository currently contains a local-first desktop workbench:

1. Electron + React + TypeScript + Vite.
2. Typed, schema-validated IPC.
3. Local LaTeX project creation/opening, searchable project tree operations, safe file reads, atomic saves, stale-file conflict detection, and conflict recovery actions.
4. Built-in template library for article, conference paper, journal article, and thesis projects with validation and source previews, plus saved user templates.
5. CORE/ICORE 2026 venue template catalog with 987 conference and journal-published venue templates.
6. Verified official-template source catalog for ACM, IEEE, Springer, Elsevier, ACL, CVPR, ICML, ICLR, IJCAI, AAAI, USENIX, and LIPIcs template sources.
7. Offline template cache CLI and in-app cache download with SHA-256 provenance for cacheable official packs.
8. Custom LaTeX template ZIP and GitHub repository import with safe extraction, main-file detection, unsafe-path rejection, and rollback on invalid archives.
9. `latexmk` compile orchestration with structured diagnostics.
10. Size-limited PDF preview through a safe data URL bridge.
11. Document indexing for sections, citations, references, labels, equations, figures, tables, variables, acronyms, section hashes, SQLite metadata, and deterministic findings.
12. Overleaf-style editor chrome with PDF/AI Chat right-pane switching.
13. Ollama-backed supervisor-review contract for source-linked, approval-only suggested edits with unchanged-section review caching.
14. Venue-specific reviewer profiles for generic academic, CVPR, NeurIPS/ICML, ACL, CIKM/SIGIR/KDD, IEEE journal, ACM journal, and thesis review.
15. Git integration for initialization, status, diffs, commits, branches, GitHub remotes, pull/push, conflict surfacing, AI review snapshots, history, and restore.
16. Reviewed-apply flow with stale-source conflict detection and atomic writes.
17. Local project-knowledge indexing for Markdown, text, CSV, TSV, JSON, and JSONL evidence.
18. Deterministic evidence retrieval injected into supervisor review prompts.
19. Evidence browser with indexed file summaries, warnings, and chunk navigation.
20. First-run local environment readiness for `latexmk`, Ollama API, Git, and installed local AI models.
21. Setup guidance cards with copyable install/start/model commands and manual environment recheck.
22. Visible local environment check timestamp.
23. Runtime settings dialog for `latexmk` command/path, Ollama URL, and Ollama model.
24. Full-paper advanced review with readiness scoring, claim-evidence mapping, reviewer-risk simulation, rewrite suggestions, revision planning, and Markdown report export.
25. Sync/collaboration status for Dropbox, Google Drive, iCloud Drive, OneDrive, Git/GitHub, and local-only projects.
26. Project lock heartbeat, active-file external-change detection, synced-folder guidance, and recovery snapshots for stale save conflicts.
27. Local privacy controls for `.latexai/` metadata inspection, metadata-only manifest export, generated-cache cleanup, and recovery snapshot cleanup.
28. Local crash/error reports under the app data directory with bounded JSON payloads and no remote upload.
29. Unit, component, service, smoke, and production build gates.
30. Electron Builder packaging for local release directories, macOS/Windows/Linux targets, ASAR packaging, and generated release artifact isolation.
31. Deterministic branded release-icon generation for macOS `.icns`, Windows `.ico`, Linux PNG assets, and package metadata wiring.
32. Release channel metadata, macOS hardened-runtime entitlements, signed-distribution command path, and signing/notarization readiness reports.
33. Phase 12 signing/notarization-readiness scope complete with regression coverage for release channels, entitlements, signed release script wiring, package-directory smoke, release artifact audit, and readiness reporting.

## Commands

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm smoke
pnpm build
pnpm verify
pnpm release:assets
pnpm package:dir
pnpm release:audit
pnpm release:readiness
pnpm dist
pnpm dist:signed
pnpm cache:templates --dry-run
pnpm cache:templates
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
```

## Quality Gate

Every implementation slice must run the relevant test gate. `pnpm verify` runs:

1. TypeScript typecheck.
2. ESLint with zero warnings.
3. Vitest unit, component, and smoke tests.
4. Electron Vite production build.

Packaging checks additionally run Electron Builder and the release audit:

```bash
pnpm release:assets
pnpm package:dir
pnpm release:audit
pnpm release:readiness
```

Real TeX compilation additionally requires a configured `latexmk` command. It can be on `PATH`, or set explicitly in Settings.
The opt-in template smoke test compiles representative base and CORE venue templates with the configured `latexmk` command.

## Packaging

`pnpm release:assets` deterministically generates the ScholarTeX branded release icons under `build/`. `pnpm package:dir` builds a local unpacked Electron release under `release/`, then runs the release audit and readiness report. `pnpm dist` builds distributable unsigned local targets, then runs the same checks.

The release audit verifies the packaged metadata, branded release assets, macOS entitlements, required production build outputs, ASAR packaging, and that source-only or private project directories such as `docs/`, `tests/`, `.latexai/`, `template-cache/`, and app source folders are not shipped. Generated `release/` artifacts are intentionally ignored by Git and ESLint.

Release channels and signing requirements live in `release.config.json`. `pnpm release:readiness` writes `release/release-readiness.json` and reports whether the current machine can produce unsigned local builds or signed/notarized distribution builds. `pnpm dist:signed` requires signing and notarization credentials, then uses a temporary signed Electron Builder config that does not carry the local `identity: null` override.

The current workstation is ready for unsigned local distribution. Public macOS installer distribution still requires external Apple signing and notarization credentials.

## Onboarding Sample Project

A production tester can validate the main local-first workflow without external services:

1. Start the app with `pnpm dev`.
2. Create a project from `Article Draft` or a CORE venue template such as CIKM.
3. Confirm the feedback panel reports local environment readiness.
4. Write a short abstract/introduction and save with `Cmd/Ctrl+S`.
5. Run compile with `Cmd/Ctrl+Enter`; if `latexmk` is missing, follow the setup guidance or set the compiler path in Settings.
6. Add evidence under `evidence/notes.md` or `evidence/results.csv`, refresh indexes, and run full-paper review from AI Chat.
7. Apply only approval-card edits that preserve author intent, then compile again.
8. Export the submission-readiness report and local-data manifest.
9. Initialize Git, commit the draft, and inspect the generated AI review snapshot.

This flow is mirrored by service-backed UAT coverage and the final production UAT report under `docs/planning/`.

## Template Catalog

The template library includes four base templates plus 987 CORE/ICORE 2026 venue templates generated from the CORE export:

```text
Source: https://portal.core.edu.au/conf-ranks/?search=&by=all&source=ICORE2026&sort=atitle&page=1&do=Export
Retrieved: 2026-05-18
Catalog: app/main/data/coreIcore2026Venues.ts
```

Each CORE venue template keeps the original venue title, acronym, rank, DBLP flag, Field of Research codes, and provenance link, then creates a project with a venue evidence note for supervisor review.

Official publisher/venue template packs are tracked separately in `app/main/data/officialTemplateSources.json`. The app annotates matching CORE templates with the best verified official source and shows whether an offline pack is cacheable. To build the local offline cache from the terminal, run:

```bash
pnpm cache:templates
```

The same cache can be downloaded from the template dialog with `Download cache`. The action routes through validated IPC, downloads cacheable official packs in the main process, skips source-only records, and refreshes the picker with a cached/skipped/failed summary.
The cache is written to `template-cache/official/` with a generated `cache-index.json` containing final URLs, byte sizes, retrieval timestamps, and SHA-256 hashes. The cache directory is intentionally generated rather than committed, because publisher redistribution rights vary by source.
The template picker reads the cache status and distinguishes cached offline packs, stale cache entries, verified-but-missing packs, and official source-only records. When a matching cached pack passes SHA-256 verification, new venue projects copy it into `official-templates/{sourceId}/{sourceId}.zip`, safely extract it into `official-templates/{sourceId}/source/`, and add a source README. If the pack is missing or stale, project creation still succeeds and records the cache status so the user can refresh the cache later. Stale packages are never copied or extracted into new projects. Archive extraction rejects unsafe paths and enforces file-count and total-size limits.
Extracted official sources remain available on disk, but the manuscript parser, knowledge retriever, and project tree ignore `official-templates/{sourceId}/source/` so publisher samples do not pollute supervisor review or document diagnostics.
The template dialog provides counted category filters for article, conference, journal, and thesis templates, plus offline-readiness filters for cached offline, stale cache, cache needed, official source-only, or no verified source. Its `Recheck cache` action reloads cache status from the main process after running the cache CLI or changing the cache directory, without restarting the app.
The template dialog shows a preview pane for the selected template, including venue/source metadata, tags, offline readiness, and a capped `main.tex` starter-source preview before creation. The same dialog can import a custom LaTeX template ZIP or a public GitHub repository URL. GitHub imports are constrained to `https://github.com/{owner}/{repo}` URLs, resolve the repository default branch through GitHub metadata, download the codeload ZIP in the main process, and then use the same safe ZIP importer. Imported archives are extracted with path traversal checks, reserved-folder rejection, file-count and byte limits, wrapper-folder stripping, LaTeX main-file detection, local settings generation, and rollback if validation fails. Open projects can also be saved as reusable local templates; the app snapshots safe text project files into `user-templates/` with a manifest and then lists them alongside base, CORE, cached, imported, and GitHub-derived templates for offline reuse.

The app surfaces local environment readiness in the toolbar and feedback panel so missing compiler or AI dependencies are visible before a compile/review attempt.
The feedback panel also provides copyable setup commands, a latest-check timestamp, and a `Recheck` action after installing or starting local tools.
The toolbar settings action persists runtime settings locally, then health checks, compilation, and supervisor review use those saved values.
Normal editor saves include the content hash from the opened file and refuse to overwrite if the disk copy changed externally.
When that happens, the bottom panel shows a compact line comparison and offers explicit `Reload Disk`, `Keep Editing`, and `Overwrite Disk` actions.
Project tree actions can create files/folders, rename or move entries, and delete non-main-file entries through typed IPC with project-root containment checks. The tree search filters files without changing disk state.
The source editor supports the core writing shortcuts `Cmd/Ctrl+S` for save and `Cmd/Ctrl+Enter` for compile while respecting busy states.

## Local AI

Supervisor review is designed for a local Ollama backend:

```bash
ollama serve
ollama pull llama3.1:8b
```

Optional environment overrides:

```bash
SCHOLARTEX_LATEXMK_COMMAND=/Library/TeX/texbin/latexmk
SCHOLARTEX_OLLAMA_URL=http://127.0.0.1:11434
SCHOLARTEX_OLLAMA_MODEL=llama3.1:8b
SCHOLARTEX_AGENT_BACKEND=native_ollama
SCHOLARTEX_AGENT_BRIDGE_COMMAND=ollama
SCHOLARTEX_AGENT_RUN_TIMEOUT_MS=60000
```

The same values can be edited in the app under Settings. The setup guidance uses the configured model when showing `ollama pull` commands.

For deeper headless agent runs, Settings can switch the agent backend from `Native Ollama` to `Claude Code via Ollama`. This follows Ollama's documented Claude Code non-interactive launch pattern (`ollama launch claude --model ... --yes -- -p ...`) and passes bounded project context through the prompt instead of exposing the project as a writable working directory. Bridge output is schema-validated, stored as approval-only suggested edits, and logged under `.latexai/agent-runs/`. If the bridge is unavailable, times out, or returns invalid output, supervisor review falls back to the native Ollama path without changing source files. See the Ollama integration docs: https://docs.ollama.com/integrations/claude-code.

Model output is schema-validated. Suggested edits are displayed with source links, a diff preview, cache status, and explicit apply controls. Apply writes run through validated IPC, check that the original source still matches, and save atomically. The AI chat includes a reviewer-profile selector and editable checklist so feedback can target venue expectations such as CVPR ablations, ACL ethics, CIKM/SIGIR/KDD metric validity, IEEE journal engineering detail, ACM journal positioning, or thesis-supervisor defensibility. Successful supervisor reviews are cached under `.latexai/review-cache/` by prompt version, model, selected reviewer profile, source hash, and document-index signature so unchanged section reviews are reused without mixing venue modes. Every agent review writes a metadata-only audit event under `.latexai/agent-audit/` with hashes, permission policy, runtime, status, evidence counts, and any private-data warning. If the configured Ollama endpoint is not local or the selected model name indicates a cloud model, the supervisor prompt and trace view surface a private-data warning before producing feedback.

## Advanced Review

The AI chat can run a full-paper review against the current project index and selected reviewer profile. The report checks abstract/introduction alignment, contribution/experiment coverage, related-work positioning, table/figure narrative references, section consistency, and submission readiness. It builds a deterministic claim-evidence map from manuscript citations, labels, experiments, results, and indexed project-knowledge files, then flags unsupported claims for supervisor-style revision.

Advanced review reports include readiness scores, reviewer risks, issue severities, rewrite targets, and an ordered revision plan. Export writes a Markdown report under `.latexai/reports/` through validated IPC so the review can be kept with the project or committed with Git.

## Git

The Git toolbar action opens the project Git panel. From there, users can initialize a repository, inspect changed files, open full or file-specific diffs, commit all changes, create branches, connect a GitHub `origin` remote, pull, push, view recent history, and restore the active file or project from a previous commit. Commit operations add a local AI-review snapshot under `.latexai/git-snapshots/` before staging so paper revisions can retain supervisor context with the version history. Pull uses fast-forward-only mode for the MVP and surfaces conflict state through the status panel when Git reports conflicts.

## Sync And Collaboration

Projects can live inside normal local folders or synced folders such as Dropbox, Google Drive, iCloud Drive, and OneDrive. The sync toolbar action opens a status panel that identifies the provider, shows whether Git is connected, refreshes a local project lock, lists external change signals, and displays recovery snapshots.

ScholarTeX polls the active project for external changes. If the active file changes on disk after it was opened, the app warns before further editing and normal saves still use the original content hash so external edits are not silently overwritten. When a stale save is rejected, the unsaved editor draft is preserved under `.latexai/recovery/` for manual recovery. Git remains the primary collaboration path for branches, commits, pull/push, history, and restores.

## Local Privacy

The privacy toolbar action opens local data controls for the active project. The panel reports known `.latexai/` artifacts, including settings, document index files, review cache, agent audit logs, headless agent run logs, Git AI snapshots, advanced review reports, privacy manifests, recovery snapshots, and project locks. Counts and byte sizes are shown without reading or exporting manuscript content.

Users can export a metadata-only local data manifest under `.latexai/privacy/`. Cleanup actions require confirmation and are limited to generated document indexes, review cache, project locks, and recovery snapshots. Settings, exported reports, privacy manifests, and Git review snapshots are preserved by default.

## Local Error Reporting

ScholarTeX writes crash/error reports locally under the Electron app data directory in `crash-reports/`. Reports include app version, process source, severity, timestamp, platform, and a bounded stack/detail string. They are not uploaded automatically and are pruned to the newest 50 reports.

## Local TeX

On macOS, a compact setup path is:

```bash
brew install --cask basictex
sudo tlmgr update --self
sudo tlmgr install latexmk
```

MacTeX is also supported if you prefer the full distribution.
If `latexmk` is installed outside `PATH`, set the full command path in Settings, for example `/Library/TeX/texbin/latexmk`.

This workstation also supports a user-local TinyTeX setup for non-interactive environments where the BasicTeX cask cannot prompt for `sudo`:

```text
TinyTeX: ~/Library/TinyTeX
latexmk wrapper: ~/.scholartex/bin/latexmk
runtime settings: ~/.scholartex/runtime-settings.json
```

The wrapper adds TinyTeX's binary directory to `PATH` before launching `latexmk`, so `latexmk`, `pdflatex`, `kpsewhich`, BibTeX, and package tools resolve together even if global `latexmk` is unavailable.

## Project Evidence

Supervisor review can use local evidence files stored inside the project folder:

```text
evidence/README.md
evidence/notes.md
evidence/results.csv
evidence/metrics.json
experiments/run_summary.txt
```

New projects include an `evidence/` folder convention. Supported formats are Markdown, plain text, CSV/TSV, JSON, and JSONL. Files are indexed locally with size and chunk limits; retrieved evidence is cited in the internal supervisor prompt instead of being invented by the model. The feedback panel shows indexed files, warnings, and openable evidence chunks.

## Product Direction

The editor should feel like Overleaf plus Grammarly plus a careful supervisor who knows the user's project, experiments, code context, and target venue.
