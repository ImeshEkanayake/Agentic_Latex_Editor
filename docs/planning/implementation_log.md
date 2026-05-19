# Implementation Log

## 2026-05-20: Phase 10 Release Readiness Completion

### Scope

Completed the Phase 10 release-readiness work:

1. Confirmed runtime settings cover local compiler, Ollama URL/model, agent backend, bridge command, and agent timeout.
2. Added local crash/error reporting under the Electron app data directory with bounded JSON reports and no automatic upload.
3. Attached crash reporting to main-process uncaught exceptions, unhandled rejections, renderer process exits, and window unresponsive events.
4. Added crash report pruning so only the newest 50 local reports are retained.
5. Confirmed stale-save recovery snapshots and sync/collaboration recovery workflows remain covered.
6. Added README onboarding sample-project instructions for a production tester workflow.
7. Added README local error-reporting documentation.
8. Added the final production UAT report under `docs/planning/final_production_uat_report_2026-05-20.md`.
9. Added regression coverage for local crash report writing/pruning and release documentation/UAT artifacts.
10. Ran the packaged desktop build path with release assets, Electron Builder package-directory output, release audit, and release readiness.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/crashReportService.test.ts app/main/services/runtimeSettingsService.test.ts app/main/services/syncService.test.ts tests/release-config.test.ts tests/release-readiness.test.ts tests/smoke/app-smoke.test.ts
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
pnpm release:assets
pnpm package:dir
```

Results:

1. Focused Phase 10 release-readiness tests passed: 6 files, 13 tests.
2. Typecheck passed.
3. ESLint passed with zero warnings.
4. Full production verification passed: 34 test files passed, 2 skipped; 181 tests passed, 2 skipped; production Electron build passed.
5. Desktop smoke test passed: 1 file, 1 test.
6. Release assets generated successfully.
7. Local packaged desktop build passed via `pnpm package:dir`.
8. Release audit passed for ScholarTeX 0.1.0.
9. Release readiness reported `ready_for_unsigned_local_distribution`.

### Notes

Phase 10 is complete for the production MVP. ScholarTeX is ready for local unsigned desktop distribution from this workstation. Public signed macOS distribution still requires external Apple signing and notarization credentials, and the signed release path remains credential-gated.

## 2026-05-20: Phase 9 Template and Venue Intelligence Completion

### Scope

Completed the Phase 9 template and venue intelligence work:

1. Preserved the full CORE/ICORE 2026 catalog coverage with 987 conference and journal templates.
2. Added official-template freshness metadata to template summaries, including age in days and `fresh`/`aging`/`stale`/`unknown` status.
3. Surfaced official-template freshness in the template preview panel so users can judge whether a venue pack needs source rechecking.
4. Added venue-aware reviewer profile inference when creating projects from known CORE templates, including CVPR, NeurIPS/ICML/ICLR, ACL-style, CIKM/SIGIR/KDD, IEEE, ACM, Springer, and thesis families.
5. Added deterministic citation/style compliance checks to full-paper review for venue-specific profiles.
6. Added reviewer issues for mismatched document class, missing official style package signals, and incompatible bibliography style.
7. Included citation/style compliance in readiness scoring, revision planning, rewrite suggestions, and exported review reports.
8. Added regression coverage for template freshness metadata, inferred project reviewer profiles, template preview freshness display, and IEEE citation/style mismatch detection.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/projectService.test.ts app/main/services/advancedReviewService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
```

Results:

1. Focused Phase 9 venue/template tests passed: 3 files, 36 tests.
2. Typecheck passed.
3. ESLint passed with zero warnings.
4. Full production verification passed: 33 test files passed, 2 skipped; 178 tests passed, 2 skipped; production Electron build passed.
5. Desktop smoke test passed: 1 file, 1 test.

### Notes

Phase 9 is complete for the production MVP: venue templates now carry freshness metadata, new venue projects start with a better reviewer profile, and supervisor review can catch deterministic citation/style compliance risks before submission.

## 2026-05-20: Phase 8 Production Validation Completion

### Scope

Completed the Phase 8 production validation work:

1. Added an always-on Phase 8 validation suite covering student, researcher, and supervisor personas without requiring external services.
2. Added a full chat-to-approval edit integration test that routes a LaTeX request through the supervisor service, applies the approval-only edit, and runs compile validation after apply.
3. Added representative compile validation across base templates and CORE venue templates with the production compile service contract and a mocked compiler.
4. Added large-project indexing performance coverage for multi-file LaTeX sources plus CSV evidence under a bounded runtime budget.
5. Added offline-mode cache refresh coverage for network-unavailable template downloads.
6. Added path traversal regression coverage for suggested-edit application and compile main-file inputs.
7. Strengthened runtime command validation so LaTeX and bridge command settings reject shell syntax and inline arguments.
8. Added runtime schema tests for unsafe multiline, shell-shaped, and bridge command values.
9. Kept real TeX template smoke coverage available behind `SCHOLARTEX_REAL_TEX_SMOKE=1` while adding always-on mocked compile coverage for CI.

### Verification

Passed:

```bash
pnpm exec vitest run tests/phase8-production-validation.test.ts app/main/services/supervisorService.test.ts app/main/services/compileService.test.ts app/main/services/templateSourceService.test.ts app/shared/schemas/system.test.ts
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
```

Results:

1. Focused Phase 8 validation and hardening tests passed: 5 files, 39 tests.
2. Typecheck passed.
3. ESLint passed with zero warnings.
4. Full production verification passed: 33 test files passed, 2 skipped; 176 tests passed, 2 skipped; production Electron build passed.
5. Desktop smoke test passed: 1 file, 1 test.

### Notes

Phase 8 is complete for the production MVP: the validation harness now covers unit/integration paths for agent skills, chat-to-edit approval flow, persona UAT behavior, representative template compile behavior, offline cache failure handling, path/command security, and large-project indexing performance.

## 2026-05-20: Phase 7 UI Integration Completion

### Scope

Completed the Phase 7 UI integration work:

1. Confirmed the chat mode selector supports Supervisor, LaTeX Agent, Compile Fixer, and Evidence Reviewer modes in the AI chat panel.
2. Confirmed supervisor responses expose the agent tool-call timeline through the “Why did the agent do this?” trace UI.
3. Confirmed approval-only suggested edit cards include source details, conflict state, compile-validation status, and diff previews before applying changes.
4. Confirmed Grammarly-style editor gutter markers connect deterministic findings and supervisor suggested edits back to source lines.
5. Added deterministic feedback filtering by severity alongside the existing category filters so findings can be narrowed by issue type and risk level.
6. Added explicit accessible labels for category and severity filter chips so counts are reliable for screen readers and automated UI tests.
7. Confirmed suggested edit filtering supports category and confidence filtering in the supervisor result view.
8. Confirmed “Apply all safe fixes” only batches high-confidence grammar, rephrase, and formatting edits that do not require compile validation.
9. Added regression coverage for combined category and severity filtering in the feedback panel.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/components/workbench/FeedbackPanel.test.tsx app/renderer/src/components/workbench/RightPane.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
```

Results:

1. Focused Phase 7 UI tests passed: 3 files, 34 tests.
2. Full production verification passed: typecheck, ESLint with zero warnings, 32 test files passed, 2 skipped; 169 tests passed, 2 skipped; production Electron build passed.
3. Desktop smoke test passed: 1 file, 1 test.

### Notes

Phase 7 is complete for the production MVP: chat modes, trace visibility, approval/diff cards, issue highlighting, category/severity filtering, and safe batch application are wired into the review workflow with automated regression coverage.

## 2026-05-20: Phase 6 Guardrails and Permissions Completion

### Scope

Completed the Phase 6 guardrails and permissions work:

1. Added a metadata-only `agentAuditService` that writes every supervisor/agent review action under `.latexai/agent-audit/`.
2. Captured runtime, intent, skill id, model, review status, permission policy, suggested-edit count, evidence count, source-backed state, source hash, prompt hash, fallback reason, private-data warning, and hashed project root without storing prompt/source text.
3. Routed deterministic agent skills, Claude Code/Ollama bridge reviews, native Ollama reviews, cache hits, tool-missing results, and invalid model outputs through the audit path.
4. Added a destructive-action blocker that refuses chat requests to delete, clear, reset, overwrite, or wipe project/source/template/cache/audit data.
5. Added a template/venue safety skill that keeps venue or template changes inside the verified template dialog/cache/import workflow instead of silently changing source through chat.
6. Upgraded no-edit agent traces to use `suggest_only` so the permission policy model now covers read-only, suggest-only, and apply-after-approval states.
7. Added native Ollama agent traces so the “why did the agent do this?” view appears for non-deterministic supervisor reviews as well as deterministic skills and bridge runs.
8. Added private-data warnings for non-local Ollama endpoints and cloud-style Ollama model names in prompts, traces, and audit logs.
9. Added agent audit and headless agent run logs to the local privacy inventory.
10. Updated the trace UI label to “Why did the agent do this?” for clearer user-facing accountability.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentAuditService.test.ts app/main/services/agentRuntimeService.test.ts app/main/services/supervisorService.test.ts app/main/services/privacyService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
```

Results:

1. Focused guardrail/audit/supervisor/privacy/UI tests passed: 5 files, 44 tests.
2. Typecheck passed.
3. ESLint passed with zero warnings.
4. Full production verification passed: 32 test files passed, 2 skipped; 168 tests passed, 2 skipped; production Electron build passed.
5. Desktop smoke test passed: 1 file, 1 test.

### Notes

Phase 6 is implemented with a stricter production permission model: destructive requests are blocked, template and venue changes are routed to safe workflows, every review path is auditable, private-data risk is surfaced for cloud/non-local model settings, and source-changing outputs remain approval-only.

## 2026-05-20: Phase 5 Claude-Code-Style Agent Bridge Completion

### Scope

Completed the Phase 5 agent-bridge work:

1. Added an optional Claude Code via Ollama backend setting alongside the native Ollama supervisor runtime.
2. Added runtime settings for agent backend, bridge command, and bridge timeout with schema validation, environment overrides, persistence, and Settings UI controls.
3. Implemented a guarded `agentBridgeService` that launches the bridge in non-interactive mode with `ollama launch claude --model ... --yes -- -p ...`.
4. Passed bounded active source and retrieved project evidence through the prompt instead of exposing the project as a writable working directory.
5. Required bridge output to match the same structured supervisor JSON contract before it can become UI suggestions.
6. Converted bridge suggestions into existing approval-only suggested edit cards; no silent source mutation is allowed.
7. Added project-local bridge run logs under `.latexai/agent-runs/` with command, model, timeout, permission policy, status, fallback reason, bounded stdout/stderr, and a hashed project root.
8. Added timeout, max-output, invalid-response, unavailable-command, and fallback-safe behavior.
9. Integrated bridge fallback so invalid/unavailable bridge runs continue through the native Ollama supervisor path.
10. Updated README guidance for the optional bridge and linked the Ollama Claude Code integration docs.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentBridgeService.test.ts app/main/services/supervisorService.test.ts app/main/services/runtimeSettingsService.test.ts app/renderer/src/components/workbench/RuntimeSettingsDialog.test.tsx app/renderer/src/App.test.tsx app/shared/schemas/system.test.ts
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
curl -fsS http://127.0.0.1:11434/api/version
command -v ollama && ollama --version
command -v claude && claude --version
ollama list
```

Results:

1. Focused bridge/settings/supervisor/UI tests passed: 6 files, 44 tests.
2. Typecheck passed.
3. ESLint passed with zero warnings.
4. Full production verification passed: 31 test files passed, 2 skipped; 164 tests passed, 2 skipped; production Electron build passed.
5. Desktop smoke test passed: 1 file, 1 test.
6. Local Ollama API responded with version `0.20.2`.
7. `ollama` is installed at `/usr/local/bin/ollama` and reports version `0.20.2`.
8. Claude Code is installed at `/Users/imeshekanayake/.local/bin/claude` and reports version `2.1.121`.
9. Local Ollama has `llama3.1:8b` installed.

### Notes

Phase 5 is now complete for the production MVP: the app has a safe optional Claude-Code-style bridge for deeper headless runs, but native Ollama remains the default and fallback path. Bridge runs are prompt-context-only, logged, timeout bounded, schema-validated, and forced into the existing approval-only edit workflow.

## 2026-05-20: Phase 4 RAG and Project Knowledge Completion

### Scope

Completed the remaining Phase 4 RAG and project-knowledge work:

1. Expanded the local knowledge index to include LaTeX source, BibTeX, experiment logs, PDFs, README files, notes, CSV/TSV files, JSON/JSONL files, and common code artifacts.
2. Added bounded PDF text-layer extraction with explicit warnings when extracted text needs verification or when no local text layer is available.
3. Added code-artifact normalization with line-numbered snippets so experiment scripts can be retrieved as reviewer evidence.
4. Added source-backed retrieval metadata so supervisor/chat flows can distinguish supported answers from missing-evidence guidance.
5. Added a no-unsupported-experimental-claim guardrail to the supervisor prompt contract.
6. Kept retrieved evidence source-linked with file path, kind, and line span in the supervisor prompt.
7. Fixed retrieval scoring so active filenames such as `main.tex` no longer create false source-backed matches for unrelated queries.
8. Preserved fallback behavior for advanced review when knowledge retrieval is unavailable.
9. Added regression coverage for LaTeX/source indexing, PDF warnings, code indexing, source-backed retrieval, missing-evidence retrieval, supervisor prompt evidence mode, and advanced-review fallback.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/knowledgeService.test.ts app/main/services/supervisorService.test.ts app/main/services/advancedReviewService.test.ts app/renderer/src/components/workbench/FeedbackPanel.test.tsx
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
```

Results:

1. Focused RAG/supervisor/UI tests passed: 4 files, 25 tests.
2. Typecheck passed.
3. ESLint passed with zero warnings.
4. Full production verification passed: 30 test files passed, 2 skipped; 159 tests passed, 2 skipped; production Electron build passed.
5. Desktop smoke test passed: 1 file, 1 test.

### Notes

Phase 4 is now complete for the production MVP: supervisor chat and review can retrieve project knowledge from manuscript source, notes, raw evidence files, PDFs, experiment logs, CSV/JSON data, and code artifacts while warning clearly when a claim is not source-backed.

## 2026-05-19: Phase 3 Supervisor Review Agent Completion

### Scope

Completed the remaining Phase 3 supervisor-review-agent work:

1. Added the missing Springer/LNCS reviewer persona with venue structure, risks, evidence expectations, citation expectations, limitations guidance, and checklist items.
2. Expanded supervisor suggested-edit categories to match the Grammarly-style academic review taxonomy: clarity, evidence, novelty, structure, grammar, latex, venue compliance, plus existing formatting, rephrase, supervisor, and integrity categories.
3. Updated the Ollama supervisor prompt contract so model responses can classify clarity, novelty, and venue-compliance findings directly.
4. Preserved backward compatibility with existing categories and cached review records.
5. Verified the full supervisor pipeline accepts the new issue taxonomy and keeps suggestions approval-only.
6. Verified the advanced whole-paper review service supports the Springer profile.
7. Extended UI category-filter coverage with a novelty finding.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/supervisorService.test.ts app/main/services/advancedReviewService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused supervisor/advanced-review/UI tests passed: 3 files, 27 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

Phase 3 is now complete for the production MVP: reviewer profiles cover generic, ACM, IEEE, Springer/LNCS, thesis, and CIKM/SIGIR/KDD-style review, with claim-evidence mapping, novelty/gap/risk classification, severity/category filtering, and feedback kept separate from implementation commands.

## 2026-05-19: Phase 2 LaTeX Tooling Skills Completion

### Scope

Completed the remaining Phase 2 LaTeX tooling work:

1. Added a deterministic `latex-compile-fix` agent skill.
2. Reused the production compile-log parser inside the agent runtime to parse pasted LaTeX diagnostics.
3. Added safe compile-fix planning for known undefined-command patterns such as `\toprule`, `\includegraphics`, citation commands, URL commands, and common AMS commands.
4. Proposed only minimal preamble package edits when source evidence is clear.
5. Kept ambiguous compile failures explanation-only instead of guessing or mutating source.
6. Marked compile-fix edits as approval-only and compile-validation-required.
7. Added visible “explain before apply” detail by showing the compile-validation reason directly on risky structural suggestions.
8. Added regression coverage for compile-fix routing, safe package fixes, ambiguous explanation-only failures, and UI validation copy.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused runtime/UI tests passed: 2 files, 21 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

Phase 2 is now complete for the production MVP: LaTeX tooling skills cover line numbering, package insertion, bibliography changes, figure/table scaffolds, compile-log parsing, compile-fix planning, stale-source conflict protection through the apply service, and compile-after-edit validation.

## 2026-05-19: Agent Mode Selector

### Scope

Completed the chat-mode routing phase:

1. Added a typed chat agent mode contract: Supervisor, LaTeX Agent, Compile Fixer, and Evidence Reviewer.
2. Added a mode selector to the AI chat controls.
3. Preserved the visible user transcript while sending mode-specific routing instructions to the guarded supervisor backend.
4. Stored the selected mode in chat message context for traceability.
5. Routed LaTeX, compile-fix, and evidence-review modes toward the existing deterministic/Ollama supervisor paths without allowing silent source mutation.
6. Added regression coverage for default Supervisor mode and selected Evidence Reviewer mode.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/components/workbench/RightPane.test.tsx app/renderer/src/App.test.tsx app/shared/schemas/system.test.ts
pnpm typecheck
pnpm lint
```

Results:

1. Focused schema/app/UI tests passed: 3 files, 32 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This advances Phase 7 by making the chat panel mode-aware while keeping the approval-only agent contract intact.

## 2026-05-19: Safe Batch Apply for Supervisor Fixes

### Scope

Completed the conservative batch-approval phase for supervisor suggestions:

1. Added an `Apply all safe fixes` action to supervisor review results.
2. Restricted batch application to visible, high-confidence grammar, rephrase, and formatting suggestions.
3. Excluded LaTeX, evidence, structure, supervisor, integrity, compile-required, already-applied, and currently-applying edits from the batch action.
4. Preserved the existing per-edit approval path, conflict checks, compile validation, and authorship audit handling because each batch item still uses the normal apply callback.
5. Made the batch count respond to active category and confidence filters.
6. Added regression coverage for safe-only batch application and filtered empty batch behavior.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused supervisor UI tests passed: 1 file, 10 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This advances the Phase 7 UI workflow without weakening author control. Riskier edits still require individual review and compile validation.

## 2026-05-19: Agent Trace and Permission Timeline

### Scope

Completed the agent traceability phase for deterministic agent skills:

1. Added a typed `agentTrace` payload to supervisor review results.
2. Captured agent runtime, routed intent, selected skill, permission policy, timing, and bounded execution steps.
3. Marked source-changing agent outputs as `apply_after_approval` so the UI can explain that no silent mutation occurred.
4. Rendered an expandable agent trace in the supervisor chat result with a tool-call/permission timeline.
5. Preserved the approval-only source edit contract and existing diff/validation cards.
6. Added regression coverage for runtime trace generation and chat-panel trace rendering.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused runtime/UI tests passed: 2 files, 17 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This closes the core "why did the agent do this?" foundation needed before deeper headless or Claude-Code-style agent runs. External agent bridges can now attach the same trace contract instead of acting as opaque mutation tools.

## 2026-05-19: Supervisor Suggestion Source Gutter

### Scope

Completed the in-editor supervisor marker phase:

1. Added source-gutter markers for pending supervisor suggested edits from the latest chat review.
2. Mapped suggestion confidence to existing marker severity colors: high, medium, and low.
3. Scoped markers to the active source file so stale suggestions from other files do not clutter the current editor.
4. Hid markers after a suggestion is explicitly approved and applied.
5. Preserved the approval-only workflow: gutter markers navigate attention to source lines but do not modify manuscript text.
6. Added integration coverage for marker visibility before approval and marker removal after apply.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/App.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused app integration tests passed: 1 file, 18 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This makes the supervisor review feel closer to Grammarly-style source feedback while keeping all manuscript changes behind explicit approval.

## 2026-05-19: Suggested Edit Confidence Triage

### Scope

Completed the next Grammarly-style triage phase:

1. Added confidence filters for supervisor suggested edits: high, medium, and low.
2. Displayed confidence counts beside the existing issue-category counts.
3. Made confidence filters combine with category filters so students can inspect, for example, high-confidence grammar fixes or medium-confidence evidence concerns.
4. Added a clear empty state when no suggested edits match the active filters.
5. Preserved approval-only suggested edit behavior, source navigation, and compile-validation diagnostics inside filtered lists.
6. Added regression coverage for confidence filtering, combined filters, and empty-filter behavior.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused renderer tests passed: 1 file, 9 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This gives the supervisor panel a practical review-triage workflow: users can separate issue type from certainty before deciding which approval-only edits to inspect or apply.

## 2026-05-19: Suggested Edit Category Filters

### Scope

Completed the Grammarly-style category navigation phase:

1. Added category filter chips to supervisor review results.
2. Displayed counts for all suggested edits and each issue category.
3. Allowed users to filter approval-only suggestions by category, such as grammar or evidence.
4. Preserved existing apply, source-open, and validation-diagnostic behavior inside filtered lists.
5. Added regression coverage for category filter visibility and behavior.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused renderer tests passed: 1 file, 8 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This turns categorized suggestions into a navigable issue list, ready for later severity filters and editor gutter highlighting by category.

## 2026-05-19: Categorized Writing Assistance

### Scope

Completed the writing-assistance categorization phase:

1. Added `issueCategory` metadata to supervisor suggested edits.
2. Defined production categories: grammar, rephrase, formatting, latex, evidence, structure, supervisor, and integrity.
3. Updated the Ollama supervisor prompt contract so model-generated suggestions must label the type of issue being addressed.
4. Tagged deterministic LaTeX skills as `latex` or `formatting`.
5. Rendered the category beside confidence in the suggested-edit card.
6. Added regression coverage for model prompt categories, normalized suggestions, deterministic skill categories, and visible UI tags.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/main/services/supervisorService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused runtime/supervisor/UI tests passed: 3 files, 28 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This gives the app the metadata needed for Grammarly-style filters and severity/category grouping without weakening the rule that the assistant may refine author-provided text but must not invent manuscript content.

## 2026-05-19: Authorship Report Export

### Scope

Completed the durable authorship report export phase:

1. Added a typed authorship report export result schema.
2. Added a project-local Markdown export under `.latexai/authorship/authorship-report-*.md`.
3. Included assessment, activity counts, per-file summaries, limitations, and author declaration support wording.
4. Kept the report privacy-preserving: it does not include manuscript text, pasted text, or content hashes.
5. Wired the export through IPC and the preload bridge.
6. Updated the Privacy panel action to generate the durable report file rather than only showing an ephemeral summary.
7. Added service and renderer regression tests for report export.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/authorshipAuditService.test.ts app/renderer/src/App.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused service/renderer tests passed: 2 files, 21 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

The report supports an authorship declaration from observed local activity, but it deliberately does not claim proof of activity outside ScholarTeX.

## 2026-05-19: Actionable Compile Validation Diagnostics

### Scope

Completed the actionable validation diagnostics phase:

1. Extended apply-result validation payloads with up to five compile diagnostics.
2. Returned compact diagnostic details when compile validation fails or cannot run cleanly.
3. Rendered validation diagnostics inside the suggested-edit card.
4. Added click-through navigation from validation diagnostics to source locations.
5. Added regression coverage for failed validation diagnostics and navigation.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/supervisorService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx app/renderer/src/App.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused backend/renderer tests passed: 3 files, 37 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

Validation diagnostics are intentionally capped to keep chat cards usable. The full compiler output still belongs in the compile panel after a normal project compile.

## 2026-05-19: Compile Validation UI

### Scope

Completed the user-visible compile-validation phase:

1. Preserved compile-validation results from `applySuggestedEdit` in renderer state.
2. Rendered a pre-approval marker for structural suggestions that require compile validation.
3. Rendered post-apply validation status as `passed`, `failed`, `tool_missing`, or `not_required`.
4. Added compact validation styling for success, warning, and pending states.
5. Added regression coverage for compile-validation requirements and outcomes in the chat suggestion UI.

### Verification

Passed:

```bash
pnpm exec vitest run app/renderer/src/components/workbench/RightPane.test.tsx app/renderer/src/App.test.tsx
pnpm typecheck
pnpm lint
```

Results:

1. Focused renderer tests passed: 2 files, 24 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

The next phase can add a validation timeline and direct navigation from failed validation diagnostics once the apply endpoint returns richer diagnostic details.

## 2026-05-19: Compile Validation for Approved Structural Edits

### Scope

Completed the compile-validation phase for deterministic LaTeX agent skills:

1. Extended supervisor suggested edits with optional compile-validation metadata.
2. Marked structural LaTeX skills as compile-required: line numbering, package insertion, bibliography style changes, figure scaffolds, and table scaffolds.
3. Updated `applySuggestedEdit` so approved structural edits run through the existing compile service after the file write succeeds.
4. Returned validation status in the apply result: `passed`, `failed`, `tool_missing`, or `not_required`.
5. Preserved the applied source edit even when compile validation fails, while surfacing the validation failure clearly to the UI message.
6. Added tests for successful compile validation and failed compile validation after an approved edit.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/main/services/supervisorService.test.ts
pnpm typecheck
pnpm lint
```

Results:

1. Focused runtime/supervisor tests passed: 2 files, 21 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

This uses the existing `latexmk` compile service. If `latexmk` is missing, the edit is still applied and the validation result reports `tool_missing`, making the limitation visible instead of silently pretending the manuscript still builds.

## 2026-05-19: Deterministic LaTeX Tooling Skills

### Scope

Completed the next production-ready LaTeX tooling phase for the agent runtime:

1. Added deterministic package insertion for sanitized `\usepackage{...}` requests.
2. Added bibliography style updates and insertions for sanitized `\bibliographystyle{...}` requests.
3. Added figure scaffolding with author-only TODO placeholders.
4. Added table scaffolding with author-only TODO placeholders.
5. Expanded intent classification so formatting requests route to tools before the Ollama supervisor path.
6. Preserved the writing-integrity rule: the skills create LaTeX structure only and do not generate manuscript claims, captions, results, or section prose.
7. Added regression coverage for request understanding, duplicate package avoidance, bibliography replacement, and scaffold placeholder safety.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/main/services/supervisorService.test.ts
pnpm typecheck
pnpm lint
```

Results:

1. Focused runtime/supervisor tests passed: 2 files, 19 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.

### Notes

The next production slice should connect risky structural skills to compile validation, so package, bibliography, figure, and table edits can trigger a compile check after approval.

## 2026-05-19: Writing Integrity and Authorship Audit

### Scope

Completed the next production-ready agent guardrail phase:

1. Added a writing-integrity guardrail skill that blocks requests to generate new manuscript ideas, claims, sections, or paper prose.
2. Updated the supervisor prompt contract to allow grammar, phrasing, concision, clarity, formatting, and rephrasing only for author-provided text.
3. Added a project-local authorship audit service under `.latexai/authorship/events.jsonl`.
4. Recorded editor typing, paste, bulk insertion, deletion, save, and AI-applied suggestion events with metadata only.
5. Avoided storing raw pasted text; audit events store event type, character counts, timestamps, file path, and content hash metadata.
6. Added an authorship report endpoint that summarizes drafting evidence and clearly states limitations instead of overclaiming proof.
7. Added a Privacy panel action for generating the authorship report summary.
8. Added the authorship audit trail to local privacy artifact reporting.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/main/services/authorshipAuditService.test.ts app/main/services/supervisorService.test.ts app/main/services/privacyService.test.ts
pnpm exec vitest run app/renderer/src/components/workbench/EditorPane.test.tsx app/renderer/src/App.test.tsx
pnpm verify
```

Results:

1. Focused service tests passed: 4 files, 21 tests.
2. Focused renderer tests passed: 2 files, 22 tests.
3. Full typecheck passed.
4. ESLint passed with zero warnings.
5. Full Vitest suite passed: 30 files passed, 2 skipped; 141 tests passed, 2 skipped.
6. Production build passed for main, preload, and renderer.

### Notes

The report can support a manuscript integrity declaration from observed local activity, but it deliberately does not claim mathematical proof of authorship. Future work should add a richer report export file, timeline visualization, and configurable institution/venue wording.

## 2026-05-19: Agent Runtime Foundation

### Scope

Completed the first agent-runtime phase for Claude-Code/Codex-style behavior while keeping the app local-first and approval-driven:

1. Added `agentRuntimeService` with a typed skill registry, intent classification, and guarded run result.
2. Added the first deterministic skill: `latex-line-numbering`.
3. Moved line-numbering implementation behavior out of the generic supervisor LLM flow.
4. Kept supervisor chat IPC stable by delegating to the agent runtime before falling back to Ollama review.
5. Ensured implementation requests can target `main.tex` even when the active chat file is a section file.
6. Preserved approval-only edit cards for every source mutation.
7. Added regression coverage for skill discovery, intent handling, source-safe suggested edits, and supervisor integration.

### Verification

Passed:

```bash
pnpm exec vitest run app/main/services/agentRuntimeService.test.ts app/main/services/supervisorService.test.ts
pnpm verify
```

Results:

1. Focused runtime/supervisor tests passed: 2 files, 14 tests.
2. Full typecheck passed.
3. ESLint passed with zero warnings.
4. Full Vitest suite passed: 29 files passed, 2 skipped; 136 tests passed, 2 skipped.
5. Production build passed for main, preload, and renderer.

### Notes

The next phase should expand the skill set with package insertion, section scaffolding, figure/table scaffolding, bibliography edits, and compile-fix planning. Riskier skills should attach compile validation requirements to the proposed edit workflow.

## 2026-05-18: Production Scaffold

### Scope

Created the first production-ready application slice:

1. Electron + React + TypeScript + Vite scaffold.
2. Typed IPC channel definitions.
3. Zod schemas for desktop system metadata and health checks.
4. Electron main process with secure renderer isolation defaults.
5. Preload bridge exposed through `window.latexai`.
6. Overleaf-style workbench shell.
7. Grammarly-style visual feedback categories for supervisor concerns, unsupported claims, flow issues, and knowledge-base gaps.
8. Initial tests and verification scripts.
9. Git repository initialized for local project tracking.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 3 test files, 4 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime installed and reported `v39.8.10`.

### Notes

`pnpm install` initially blocked Electron and esbuild postinstall scripts. This was resolved with:

```bash
pnpm approve-builds --all
pnpm rebuild electron esbuild
```

The next implementation slice should add the project service, local project creation, file tree data from disk, file open/save, and tests for crash-safe project settings.

## 2026-05-18: Local Project Service

### Scope

Implemented the second production-ready application slice:

1. Local project creation from a built-in article template.
2. Existing project folder opening.
3. Crash-safe `.latexai/settings.json` creation and persistence.
4. Recursive file tree generation from disk with internal/build folder exclusions.
5. Main-file detection for existing LaTeX folders.
6. Safe file read and atomic save operations.
7. Path traversal protection for project file access.
8. Native Electron create/open project dialogs.
9. Preload project API exposed through `window.latexai.projects`.
10. Renderer state wired to real projects, files, dirty state, and save actions.

### Verification

Passed:

```bash
pnpm verify
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 4 test files, 8 tests.
4. Production build passed for main, preload, and renderer.

### Notes

The editor can now create/open local projects and save real files. The next implementation slice should add the compile service with `latexmk` availability checks, compile execution, log capture, parsed diagnostics, and tests with mocked compiler output plus a real compile smoke test when a TeX distribution is available.

## 2026-05-18: Compile Service

### Scope

Implemented the third production-ready application slice:

1. Typed compile schemas for inputs, `latexmk` health status, diagnostics, and compile results.
2. `latexmk` availability check.
3. Safe compile execution using process arguments instead of shell strings.
4. Compiler timeout and output-size protection.
5. Engine selection from `.latexai/settings.json`.
6. Compile log parsing for file-line errors, bang errors, citation warnings, reference warnings, missing packages/files, and layout warnings.
7. Structured failed results when compilation errors after the health check.
8. Compile IPC and preload API under `window.latexai.compile`.
9. Compile button wired to save dirty source before running.
10. Bottom log/diagnostic display and PDF status display.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 6 test files, 15 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is not currently installed or available on `PATH` in this environment, so the real TeX compile smoke test was skipped. The compile path is covered with mocked process-runner tests and parser fixture tests. Once MacTeX, TeX Live, or MiKTeX is installed, the next verification pass should add a real compile smoke test for the built-in article template.

### Notes

The next implementation slice should replace the PDF placeholder with real PDF rendering for successful compile results and add source-to-diagnostic navigation from compile errors.

## 2026-05-18: PDF Preview and Diagnostic Navigation

### Scope

Implemented the fourth production-ready application slice:

1. Typed PDF preview schemas.
2. Size-limited local PDF preview service.
3. Project-root containment checks for PDF preview paths.
4. PDF magic-header validation before preview.
5. PDF preview IPC and preload API under `window.latexai.pdf`.
6. Renderer PDF preview using a data URL instead of exposing raw local file URLs.
7. Content Security Policy updated to allow data-backed PDF frames only.
8. Compile success now loads the generated PDF into the preview panel.
9. Compile diagnostics are rendered as clickable source-navigation actions.
10. Diagnostic navigation opens the source file and selects the reported line in the editor.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 8 test files, 19 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so the real TeX compile and generated-PDF preview smoke test remains skipped. PDF preview is covered by local service tests with valid and invalid PDF fixtures.

### Notes

The next implementation slice should add the document parser and deterministic diagnostics: section outline extraction, citation/reference extraction, label checks, acronym checks, and source-linked inline feedback categories.

## 2026-05-18: Document Parser and Deterministic Diagnostics

### Scope

Implemented the fifth production-ready application slice:

1. Typed document-index schemas for sections, citations, bibliography entries, labels, references, acronyms, and deterministic diagnostics.
2. Local document parser service for common `.tex` and `.bib` structures.
3. Project-root containment and file-size limits for indexing.
4. Section outline extraction across project `.tex` files.
5. Citation extraction and bibliography-key validation.
6. Label/reference extraction with missing-reference and duplicate-label checks.
7. Acronym definition and acronym-used-before-definition checks.
8. Empty or near-empty section diagnostics.
9. Document reindex IPC and preload API under `window.latexai.documents`.
10. Project outline UI with source navigation.
11. Deterministic feedback panel replacing static placeholder feedback.
12. Source-linked deterministic diagnostics that open the relevant file and line.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 9 test files, 22 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped. Parser and deterministic diagnostics are covered by fixture-based project tests.

### Notes

The next implementation slice should improve editor feedback rendering: line-level diagnostic markers in the source editor, category filters, and an outline/feedback refresh control. After that, the project is ready for the first knowledge-ingestion service.

## 2026-05-18: Feedback UX and Source Markers

### Scope

Implemented the sixth production-ready application slice:

1. Line-level source marker gutter in the editor.
2. Severity-colored markers for compile and deterministic diagnostics.
3. Marker click behavior that selects the relevant source line.
4. Deterministic feedback category filters.
5. Feedback counts by category.
6. Manual document-index refresh action.
7. Dirty-file refresh behavior that saves before reindexing.
8. Component tests for editor line markers.
9. Component tests for feedback filtering and refresh behavior.
10. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 10 test files, 25 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

### Notes

The next implementation slice should start the project-knowledge foundation: attach local notes/results files, index Markdown/text/CSV/JSON sources, and make retrieved project evidence available to deterministic checks and future supervisor review.

## 2026-05-18: Overleaf-Style Right Pane and AI Chat Surface

### Scope

Implemented the seventh production-ready application slice:

1. Overleaf-inspired dark workbench chrome.
2. Right visualizer dock with `PDF` and `AI Chat` modes.
3. Toolbar AI Chat action that switches the visualizer into chat mode.
4. Typed chat message schema.
5. Local chat state with active-file, section, and diagnostic-count context.
6. AI revision chat panel for discussing edits before changing source text.
7. Suggested revision prompts.
8. Draft-aware local assistant reply generator as a placeholder for the future Ollama/agent backend.
9. Right-pane mode switch component with accessibility roles.
10. Component tests for visualizer mode switching and chat submission.
11. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 11 test files, 27 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

### Notes

The AI chat is currently UI-ready and contract-ready, but it does not yet call Ollama. The next implementation slice should add the first local agent backend: Ollama health/model selection, a supervisor-review prompt contract, response validation, and source-linked suggested-edit proposals that require user approval before modifying files.

## 2026-05-18: Local Supervisor Agent Contract

### Scope

Implemented the eighth production-ready application slice:

1. Typed supervisor-review schemas for Ollama status, review input, review results, and source-linked suggested edits.
2. Local Ollama health check with version, model listing, and deterministic selected-model resolution.
3. Supervisor-review service that builds a research-supervisor prompt from the active LaTeX draft, user request, and document index.
4. Safe active-file handling with project-root containment and file-size limits.
5. Bounded Ollama HTTP calls with response-size checks and request timeouts.
6. Strict JSON response extraction and Zod validation for model output.
7. Approval-only suggested edits with stable IDs, bounded line ranges, rationale, confidence, and replacement text.
8. Structured `tool_missing`, `invalid_response`, and `failed` results instead of unhandled model/backend failures.
9. Supervisor IPC and preload APIs under `window.latexai.supervisor`.
10. Chat integration that calls the supervisor service and renders validated edit cards.
11. Source-open action for suggestions, with no automatic file mutation.
12. README updates for the current product surface, quality gate, and Ollama setup.
13. Service tests for Ollama availability, missing backend behavior, validated suggestions, and invalid model output.
14. Component test coverage for approval-only suggestion cards.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 12 test files, 32 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The `ollama` binary is installed at `/usr/local/bin/ollama`, but the local API at `http://127.0.0.1:11434/api/version` is not currently responding. The app handles that as a structured `tool_missing` supervisor-review result.

### Notes

The next implementation slice should add a reviewed-apply workflow: present a diff for each approved suggestion, apply only the selected patch, save atomically, reindex the document, and run the full verification gate after each apply.

## 2026-05-18: Reviewed Suggested-Edit Apply Workflow

### Scope

Implemented the ninth production-ready application slice:

1. Typed apply-edit input/result schemas for supervisor suggestions.
2. Validated IPC/preload API under `window.latexai.supervisor.applyEdit`.
3. Main-process apply service with project-root containment.
4. Target-file size and file-kind checks before mutation.
5. Stale-source conflict detection using the suggestion's captured `currentText`.
6. Atomic source writes for approved suggestions.
7. Renderer apply flow that saves dirty work before applying a suggestion.
8. Applied/conflict/failed status rendering per suggestion.
9. Source jump after successful apply.
10. Automatic document reindex after successful apply.
11. Diff preview in the AI chat suggestion card.
12. Component tests for explicit apply actions.
13. Service tests for successful apply and stale-source conflict behavior.
14. README update for reviewed apply behavior.
15. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 12 test files, 35 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Missing-backend behavior remains covered by structured `tool_missing` service tests.

### Notes

The next implementation slice should add a project-knowledge ingestion service for experiment/code evidence: attach Markdown, text, CSV, and JSON artifacts, index them locally, and retrieve relevant evidence into the supervisor prompt before generating suggested edits.

## 2026-05-18: Project Knowledge Ingestion and Retrieval

### Scope

Implemented the tenth production-ready application slice:

1. Typed knowledge-index and retrieval schemas.
2. Local knowledge service for Markdown, text, CSV, TSV, JSON, and JSONL evidence.
3. Recursive project evidence discovery with project-root containment and ignored build/internal folders.
4. File-count, file-size, chunk-count, chunk-size, and retrieval-result limits.
5. CSV/TSV normalization into column and row summaries.
6. JSON/JSONL parsing with warnings and raw-text fallback for malformed records.
7. Deterministic lexical retrieval for supervisor-relevant evidence chunks.
8. Knowledge IPC/preload APIs under `window.latexai.knowledge`.
9. Supervisor prompt integration that injects retrieved project evidence with file/line provenance.
10. Renderer state for knowledge indexing lifecycle, errors, and counts.
11. Feedback panel evidence summary and refresh behavior for document plus knowledge indexes.
12. Reindexing of project evidence after project open, save, manual refresh, and approved suggestion apply.
13. Service tests for indexing, retrieval, and oversized-file warnings.
14. Supervisor test coverage proving retrieved evidence enters the model prompt.
15. Feedback panel test coverage for evidence summary rendering.
16. README update for supported local evidence files.
17. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 13 test files, 39 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Missing-backend behavior remains covered by structured `tool_missing` service tests.

### Notes

The next implementation slice should expose a richer knowledge management UI: list indexed evidence files, show warnings, allow opening evidence chunks, and support an explicit “evidence folder” convention in newly created projects.

## 2026-05-18: Evidence Browser and Template Convention

### Scope

Implemented the eleventh production-ready application slice:

1. Added a default `evidence/README.md` to newly created projects.
2. Documented the evidence folder convention in the project template.
3. Added evidence file summaries to the feedback panel.
4. Added evidence indexing warning rows to the feedback panel.
5. Added openable evidence chunk cards with source file and line references.
6. Wired evidence chunk navigation through the same safe source-opening path used for diagnostics.
7. Updated workbench props and app state flow for evidence chunk navigation.
8. Added component test coverage for evidence chunk opening and warning display.
9. Updated project-service tests for the default evidence folder.
10. Updated knowledge-service tests for the template evidence file.
11. README update for evidence browsing behavior.
12. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 13 test files, 39 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Missing-backend behavior remains covered by structured `tool_missing` service tests.

### Notes

The next implementation slice should add first-run/local environment readiness UI: detect `latexmk`, Ollama API status, installed Ollama models, and show setup actions inside the app instead of only surfacing missing tools after compile/review attempts.

## 2026-05-18: Local Environment Readiness UI

### Scope

Implemented the twelfth production-ready application slice:

1. Upgraded `system.healthCheck()` from static scaffold status to real local environment readiness.
2. Added `latexmk` availability to system health using the existing compile service check.
3. Added Ollama API reachability to system health using the existing supervisor service check.
4. Added installed/selected local AI model readiness to system health.
5. Marked local services as `ready`, `missing`, or `degraded` with actionable details.
6. Updated toolbar runtime status to show a warning state when any service is not ready.
7. Added a local environment section to the feedback panel.
8. Rendered service status details for first-run setup guidance.
9. Added component test coverage for missing/degraded readiness details.
10. README update for readiness behavior.
11. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 13 test files, 40 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Missing-backend behavior remains covered by structured `tool_missing` service tests and now surfaces in system health.

### Notes

The next implementation slice should add explicit setup actions/help cards: copyable install commands for MacTeX/BasicTeX, `ollama serve`, model pull guidance, and a manual “recheck environment” button.

## 2026-05-18: Setup Guidance and Manual Environment Recheck

### Scope

Implemented the thirteenth production-ready application slice:

1. Extracted reusable desktop system-state loading in the renderer.
2. Added manual local environment recheck wiring through `window.latexai.system.healthCheck()`.
3. Added refreshing state for system readiness checks.
4. Added a feedback-panel `Recheck` action for local environment readiness.
5. Added setup guidance cards for missing `latexmk`.
6. Added setup guidance cards for starting Ollama.
7. Added setup guidance cards for pulling the default local model.
8. Rendered selectable setup commands inside the app.
9. Split setup guidance into a focused TSX component.
10. Added component test coverage for setup commands and recheck behavior.
11. README update for BasicTeX, Ollama, and recheck guidance.
12. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 13 test files, 40 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Missing-backend behavior remains covered by structured `tool_missing` service tests and setup guidance now tells the user how to start/pull local AI.

### Notes

The follow-up slice should make the setup guidance interactive beyond selectable commands: add a copy-to-clipboard button for each command group and persist the latest environment check timestamp in the UI. This is tracked in the next log entry.

## 2026-05-18: Copyable Setup Commands and Check Timestamp

### Scope

Implemented the fourteenth production-ready application slice:

1. Added per-card copy buttons for setup command groups.
2. Added explicit copied and copy-failed states for clipboard outcomes.
3. Added accessible copy labels for each setup path.
4. Added a visible latest environment check timestamp in the feedback panel.
5. Added focused setup-guidance component coverage for ready, copy-success, and clipboard-unavailable states.
6. Extended feedback-panel coverage for the timestamp and local environment recheck path.
7. README update for copyable setup guidance and latest-check visibility.
8. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 14 test files, 43 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Missing-backend behavior remains covered by structured tests and setup guidance now has copyable commands plus a manual recheck path.

## 2026-05-18: Runtime Settings for TeX and Local AI

### Scope

Implemented the fifteenth production-ready application slice:

1. Added schema-validated runtime settings for `latexmk` command/path, Ollama base URL, and Ollama model.
2. Added an atomic local runtime settings service.
3. Added typed IPC handlers and preload bridge methods for reading and saving runtime settings.
4. Updated `latexmk` health checks and compile runs to use the saved compiler command.
5. Updated Ollama health checks and supervisor review calls to use the saved base URL and preferred model.
6. Added a toolbar Settings action and accessible runtime settings dialog.
7. Made model setup guidance use the configured Ollama model.
8. Hardened renderer system loading so app info, health, and settings can fail independently without hiding successful results.
9. Added service, schema, component, and app-flow coverage for runtime settings.
10. README update for runtime settings and configured model guidance.
11. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 16 test files, 52 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped. Users can now set a custom `latexmk` command/path in Settings.

The local Ollama API at `http://127.0.0.1:11434/api/version` is still not responding. Users can now configure the Ollama URL and model in Settings, and setup guidance uses that configured model for pull commands.

## 2026-05-18: Stale File Save Protection

### Scope

Implemented the sixteenth production-ready application slice:

1. Added SHA-256 content hashes to project file read responses.
2. Added optional expected-content-hash validation to project file save requests.
3. Blocked normal saves when the on-disk file changed since it was opened.
4. Preserved atomic writes after conflict checks pass.
5. Stored the opened file hash in renderer state and sent it with save requests.
6. Reloaded files after applied supervisor edits so later saves regain a fresh disk hash.
7. Added service coverage for hash changes and stale-save rejection.
8. Added app-flow coverage that verifies the renderer sends the opened hash when saving.
9. README update for external-change protection.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 16 test files, 54 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped. Users can set a custom compiler command/path in Settings.

The local Ollama API at `http://127.0.0.1:11434/api/version` responded with version `0.20.2`.

## 2026-05-18: Save Conflict Recovery UI

### Scope

Implemented the seventeenth production-ready application slice:

1. Added a bottom-panel save conflict notice for stale disk saves.
2. Added a disk-copy preview and editor/disk line-count summary.
3. Added `Reload Disk` to replace the editor buffer with the latest disk copy and reindex the project.
4. Added `Keep Editing` to dismiss the conflict without writing.
5. Added `Overwrite Disk` as an explicit user action that saves the editor buffer without the stale expected hash.
6. Preserved normal save protection so repeated ordinary saves still use the opened-file hash.
7. Added app-flow coverage for reloading from disk after conflict.
8. Added app-flow coverage for explicit overwrite after conflict.
9. README update for conflict recovery actions.
10. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 16 test files, 56 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped. Users can set a custom compiler command/path in Settings.

The local Ollama API at `http://127.0.0.1:11434/api/version` responded with version `0.20.2`.

## 2026-05-18: Save Conflict Line Comparison

### Scope

Implemented the eighteenth production-ready application slice:

1. Added a compact line-level comparison to the save-conflict notice.
2. Marked disk-only and editor-only rows with stable labels.
3. Kept the conflict comparison bounded so long files do not overwhelm the bottom panel.
4. Preserved the existing reload, keep-editing, and explicit-overwrite actions.
5. Added app-flow coverage proving the conflict comparison shows both disk and editor versions.
6. README update for the line-comparison conflict UI.
7. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 16 test files, 56 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.

### Environment Check

`latexmk` is still not installed or available on `PATH`, so real TeX compile verification remains skipped. Users can set a custom compiler command/path in Settings.

The local Ollama API at `http://127.0.0.1:11434/api/version` responded with version `0.20.2`.

## 2026-05-18: User-Local TeX Toolchain Setup

### Scope

Completed a production-readiness environment hardening step:

1. Checked the available system tools and confirmed `brew` is installed.
2. Tried the compact BasicTeX cask path first, but the installer required an interactive `sudo` password.
3. Installed TinyTeX in user space at `~/Library/TinyTeX`.
4. Verified TinyTeX provides TeX Live 2026 and `latexmk` version `4.88`.
5. Created `~/.scholartex/bin/latexmk` as a wrapper that adds TinyTeX binaries to `PATH` before launching `latexmk`.
6. Persisted app runtime settings in `~/.scholartex/runtime-settings.json` so ScholarTeX uses the wrapper for compile health checks and compile runs.
7. Verified a real LaTeX compile smoke through the wrapper, including BibTeX citation resolution and PDF output.
8. README update for the user-local TeX setup.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed: 16 test files, 56 tests.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.
7. Configured `latexmk` wrapper reported version `4.88`.
8. Real compile smoke produced a non-empty PDF.

### Environment Check

Global `latexmk` is still not on the shell `PATH`, which is acceptable because the app runtime setting now points to `~/.scholartex/bin/latexmk`.

The local Ollama API at `http://127.0.0.1:11434/api/version` responded with version `0.20.2`.

## 2026-05-18: Template Library MVP

### Scope

Implemented the nineteenth production-ready application slice:

1. Added a typed built-in template catalog with article, conference paper, and thesis templates.
2. Added template metadata for UI selection, category, main file, file count, bibliography support, and evidence-folder support.
3. Added template validation for safe relative paths, duplicate file paths, non-empty files, and document-class declarations.
4. Extended project settings with the selected `templateId`.
5. Added typed IPC and preload support for listing templates and creating a project from a selected template.
6. Added a template selection dialog before the create-project folder picker.
7. Added app-flow coverage for selecting the conference paper template.
8. Added service coverage for template metadata and selected-template project creation.
9. Added an opt-in real TeX smoke test that compiles every built-in template.
10. README update for the template library and real template compile smoke.
11. React best-practices checklist pass for changed TSX components.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
~/.scholartex/bin/latexmk -version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed in the full gate: 16 test files passed, 1 opt-in smoke file skipped; 60 tests passed, 1 opt-in smoke test skipped.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Electron runtime reported `v39.8.10`.
7. Configured `latexmk` wrapper reported version `4.88`.
8. Real template compile smoke passed for all built-in templates.

### Environment Check

Global `latexmk` is still not on the shell `PATH`, which is acceptable because the app runtime setting points to `~/.scholartex/bin/latexmk`.

The local Ollama API at `http://127.0.0.1:11434/api/version` responded with version `0.20.2`.

## 2026-05-18: CORE ICORE2026 Venue Template Catalog

### Scope

Implemented the twentieth production-ready application slice:

1. Downloaded the CORE/ICORE 2026 CSV export from the CORE portal.
2. Generated a local typed catalog with all 987 exported venue records.
3. Preserved venue ID, title, acronym, source, rank, DBLP flag, Field of Research codes, retrieval date, and source URL.
4. Added generated CORE template IDs in the form `core-icore2026-{venueId}`.
5. Added a journal-article base template for journal-published CORE venue records.
6. Generated CORE conference and journal-published project skeletons from venue metadata.
7. Added `evidence/venue.md` to generated venue projects so supervisor review can cite venue context.
8. Extended template metadata with optional provenance, rank, venue acronym, venue ID, venue title, and base-template fields.
9. Added search and category filtering to the template dialog so the 987-entry catalog stays usable.
10. Added service coverage for catalog size, journal-published classification, and generated venue project creation.
11. Added component coverage for template search/filter behavior.
12. Updated the opt-in TeX smoke test to compile representative base and CORE venue templates.
13. README update for CORE/ICORE source provenance.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm exec electron --version
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
~/.scholartex/bin/latexmk -version
```

Results:

1. Typecheck passed.
2. ESLint passed with zero warnings.
3. Vitest passed in the full gate: 17 test files passed, 1 opt-in smoke file skipped; 63 tests passed, 1 opt-in smoke test skipped.
4. Production build passed for main, preload, and renderer.
5. Smoke test passed.
6. Real template compile smoke passed for article, conference, journal, thesis, CORE conference, and CORE journal-published representatives.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Catalog check reported 987 CORE venues and 11 journal-published venue templates.

### Environment Check

Global `latexmk` is still not on the shell `PATH`, which is acceptable because the app runtime setting points to `~/.scholartex/bin/latexmk`.

The local Ollama API at `http://127.0.0.1:11434/api/version` responded with version `0.20.2`.

### Source

CORE/ICORE 2026 export URL:

```text
https://portal.core.edu.au/conf-ranks/?search=&by=all&source=ICORE2026&sort=atitle&page=1&do=Export
```

## 2026-05-18: Official Offline Template Source Catalog

### Scope

Implemented the twenty-first production-ready application slice:

1. Added a validated official-template source catalog for current major publisher and venue families.
2. Seeded verified sources for ACM acmart, IEEEtran, Springer LNCS proceedings, Springer Nature journal, Elsevier elsarticle/CAS, ACL, CVPR 2026, ICML 2026, ICLR 2026, IJCAI-ECAI 2026, USENIX, LIPIcs, and AAAI 2026 source tracking.
3. Recorded official page URLs, direct download URLs where publicly available, version labels, retrieval dates, license labels, redistribution status, notes, and matching rules.
4. Added template-source matching so the 987 CORE/ICORE 2026 templates can expose the best known official template source instead of pretending every venue has a unique official zip.
5. Extended template metadata with official source, download, status, license, redistribution, and cacheability fields.
6. Updated the template picker to surface cacheable offline packs and official-source-only records.
7. Added a `pnpm cache:templates` CLI that downloads cacheable official packs into `template-cache/official/` and writes SHA-256 provenance in `cache-index.json`.
8. Kept the generated cache out of source control because redistribution rights vary across publishers.
9. Added service tests for source-catalog validation, source matching, and generic/publisher fallback behavior.
10. Updated README documentation for offline template caching and provenance.

### Source Research

Verified official or publisher-controlled source pages:

```text
ACM: https://authors.acm.org/proceedings/production-information/preparing-your-article-with-latex
IEEE: https://journals.ieeeauthorcenter.ieee.org/create-your-ieee-journal-article/authoring-tools-and-templates/tools-for-ieee-authors/ieee-article-templates/
Springer LNCS: https://www.springer.com/br/computer-science/lncs/conference-proceedings-guidelines
Springer Nature journals: https://www.springernature.com/gp/authors/campaigns/latex-author-support
Elsevier: https://www.elsevier.com/en-gb/researcher/author/policies-and-guidelines/latex-instructions
ACL: https://github.com/acl-org/acl-style-files
CVPR 2026: https://cvpr.thecvf.com/Conferences/2026/AuthorGuidelines
ICML 2026: https://media.icml.cc/Conferences/ICML2026/Styles/example_paper.pdf
ICLR 2026: https://github.com/ICLR/Master-Template
IJCAI-ECAI 2026: https://www.ijcai.org/authors_kit
AAAI 2026: https://aaai.org/authorkit26/
USENIX: https://www.usenix.org/conferences/author-resources/paper-templates
LIPIcs: https://www.dagstuhl.de/en/publishing/series/details/lipics#author
```

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm cache:templates --dry-run
pnpm exec electron --version
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 66 tests passed, 1 opt-in test skipped.
3. `pnpm smoke` passed.
4. Real template compile smoke passed.
5. Template cache dry-run reported 12 cacheable source packages and 2 source-only records.
6. `pnpm cache:templates` cached 12 source packages into `template-cache/official/` and wrote `cache-index.json`.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-18: Offline Template Packs in New Projects

### Scope

Implemented the twenty-second production-ready application slice:

1. New CORE/ICORE venue projects now copy matching cached official template packages into `official-templates/{sourceId}/{sourceId}.zip`.
2. Project creation remains non-blocking when the cache is missing; it writes an `official-templates/{sourceId}/README.md` explaining the missing package and the source URL.
3. Generated venue evidence now records both the shared cache path and the per-project official package path.
4. Added reusable official-template cache/project path helpers so metadata and copy behavior stay aligned.
5. Added `SCHOLARTEX_TEMPLATE_CACHE_DIR` support for deterministic tests and configurable cache roots.
6. Added a binary-file guard so `.zip` artifacts appear in the file tree but cannot be opened as text in the editor.
7. Added service coverage for copied packages, missing-cache behavior, and binary-open rejection.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/main/services/templateSourceService.test.ts
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 68 tests passed, 1 opt-in test skipped.
3. Focused Vitest pass reported 2 test files passed and 15 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Electron runtime reported `v39.8.10`.
7. Configured `latexmk` wrapper reported version `4.88`.
8. Local Ollama API responded with version `0.20.2`.

## 2026-05-18: Template Cache Status in the Picker

### Scope

Implemented the twenty-third production-ready application slice:

1. Added a typed cache-status schema for official template packages.
2. Added a main-process service that reads the generated `cache-index.json`, verifies package files on disk, and reports `cached`, `missing`, or `not_cacheable` per source.
3. Added validated IPC and preload bridge support for template cache status.
4. Updated the template picker to show `Cached offline`, `Cache needed`, or `Official source` based on the real local cache state.
5. Kept template loading resilient: if cache status cannot be read, templates still load and the dialog shows a targeted warning.
6. Added service tests for cache-status classification and renderer tests for cached-badge rendering and degraded cache-status loading.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/templateSourceService.test.ts app/main/services/projectService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 70 tests passed, 1 opt-in test skipped.
3. Focused Vitest pass reported 4 test files passed and 24 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-18: Safe Offline Template Extraction

### Scope

Implemented the twenty-fourth production-ready application slice:

1. Added pure TypeScript ZIP extraction with `fflate`.
2. New venue projects now keep the cached official ZIP and extract it into `official-templates/{sourceId}/source/`.
3. Added zip-slip protection for absolute paths, drive-letter paths, and `..` segments.
4. Added extraction limits: maximum 5,000 files and 150 MB of uncompressed content per official package.
5. Updated official template README generation with extracted file count, byte count, and extracted path.
6. Kept binary ZIP files visible as project artifacts but blocked from opening in the text editor.
7. Added tests for extraction, copied-package metadata, binary-open rejection, missing-cache behavior, and unsafe archive rejection.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/main/services/templateSourceService.test.ts
pnpm exec vitest run app/main/services/projectService.test.ts
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 71 tests passed, 1 opt-in test skipped.
3. Focused service pass reported 2 test files passed and 16 tests passed.
4. Project-service security pass reported 1 test file passed and 13 tests passed.
5. `pnpm smoke` passed.
6. Real template compile smoke passed against representative base and CORE templates.
7. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
8. Electron runtime reported `v39.8.10`.
9. Configured `latexmk` wrapper reported version `4.88`.
10. Local Ollama API responded with version `0.20.2`.

## 2026-05-18: Official Template Noise Isolation

### Scope

Implemented the twenty-fifth production-ready application slice:

1. Added path-level ignoring for `official-templates/{sourceId}/source/` in the project tree.
2. Added the same ignore rule to manuscript discovery so extracted publisher sample `.tex` and `.bib` files are not treated as the user's paper.
3. Added the same ignore rule to project-knowledge indexing so extracted package documentation is not retrieved as experiment evidence.
4. Kept the top-level `official-templates/{sourceId}/README.md` indexable so supervisor review can still see the provenance note.
5. Added tests for project tree isolation, document-index isolation, and knowledge-index isolation.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/main/services/documentParserService.test.ts app/main/services/knowledgeService.test.ts
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 73 tests passed, 1 opt-in test skipped.
3. Focused service pass reported 3 test files passed and 21 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-18: Offline Readiness Filtering

### Scope

Implemented the twenty-sixth production-ready application slice:

1. Added an offline-status filter to the template dialog.
2. Added summary counts for cached, cache-needed, source-only, and unverified templates.
3. Kept filtering derived from the validated cache-status entries instead of duplicating template state.
4. Updated styling for the wider three-control picker layout and cache-summary chips.
5. Added component coverage for cached, missing-cache, source-only, and unverified filters.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 74 tests passed, 1 opt-in test skipped.
3. Focused renderer pass reported 2 test files passed and 9 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-19: Offline Template Cache Integrity

### Scope

Implemented the twenty-seventh production-ready application slice:

1. Added SHA-256 verification for cached official template packages.
2. Added a `stale` cache status when a package exists but no longer matches `cache-index.json`.
3. Extended cache-status metadata with actual and expected SHA-256 values.
4. Updated the template dialog with `Cache stale` badges, counts, and filtering.
5. Added service tests for cached, stale, missing, and source-only cache states.
6. Added renderer coverage for stale-cache filtering.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/templateSourceService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 74 tests passed, 1 opt-in test skipped.
3. Focused main/renderer pass reported 3 test files passed and 13 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-19: Stale Template Cache Enforcement

### Scope

Implemented the twenty-eighth production-ready application slice:

1. Added a reusable official-template cache-entry helper so SHA-256 cache classification is shared by UI status and project creation.
2. Updated CORE/ICORE project creation to copy and extract official template ZIPs only when the local cache status is `cached`.
3. Prevented stale official packages from being copied or extracted into new projects.
4. Updated generated official-template README notes so stale caches explain the SHA-256 failure and ask the user to refresh the cache.
5. Added service coverage proving stale cached packages leave no per-project ZIP or extracted source behind.
6. Updated README documentation for stale-cache behavior.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/templateSourceService.test.ts app/main/services/projectService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 75 tests passed, 1 opt-in test skipped.
3. Focused main/renderer pass reported 4 test files passed and 27 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-19: Template Cache Status Recheck

### Scope

Implemented the twenty-ninth production-ready application slice:

1. Added a template-dialog `Recheck cache` action for refreshing offline template status without restarting the app.
2. Wired the action through `App` and `Workbench` so the renderer asks the validated desktop bridge for a fresh cache-status snapshot.
3. Rechecked cache status automatically when opening the template dialog, so recent CLI cache updates are visible before creating a project.
4. Added busy-state handling and disabled the refresh button while a cache-status request is in flight.
5. Added component coverage for the refresh button and app-level coverage proving refreshed cache entries update the dialog badges.
6. Updated README documentation for the cache recheck workflow.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 18 test files passed, 1 opt-in file skipped; 77 tests passed, 1 opt-in test skipped.
3. Focused renderer/app pass reported 2 test files passed and 11 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-19: Core Workbench File Operations

### Scope

Implemented the thirtieth production-ready application slice:

1. Added typed IPC contracts for creating, renaming, and deleting project tree entries.
2. Added main-process project service operations with project-root containment checks, reserved-path rejection, existing-target checks, and workspace refresh output.
3. Added main-file protection: deleting the active main LaTeX file is blocked, while renaming it updates `.latexai/settings.json`.
4. Added project-tree UI actions for new file, new folder, rename, and delete.
5. Replaced the placeholder search icon with a real project-tree search field.
6. Kept dirty editor state safe by saving before tree mutations.
7. Added service coverage for create/rename/delete, main-file settings updates, and reserved-path rejection.
8. Added component coverage for project-tree search and file-operation actions.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/renderer/src/components/workbench/ProjectTree.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 82 tests passed, 1 opt-in test skipped.
3. Focused main/renderer pass reported 3 test files passed and 27 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-19: Core Editor Keyboard Shortcuts

### Scope

Implemented the thirty-first production-ready application slice:

1. Added editor-level `Cmd/Ctrl+S` support for saving the active file.
2. Added editor-level `Cmd/Ctrl+Enter` support for compiling the active project.
3. Blocked shortcut execution while project work is busy.
4. Updated toolbar/editor button titles with the matching shortcut hints.
5. Added component coverage for save, compile, and busy-state shortcut behavior.
6. Updated README documentation for the writing-loop shortcuts.

### Verification

Passed:

```bash
pnpm verify
pnpm smoke
pnpm typecheck
pnpm lint
pnpm exec vitest run app/renderer/src/components/workbench/EditorPane.test.tsx app/renderer/src/App.test.tsx
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
2. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 84 tests passed, 1 opt-in test skipped.
3. Focused renderer/app pass reported 2 test files passed and 12 tests passed.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.

## 2026-05-19: In-App Official Template Cache Download

### Scope

Implemented the thirty-second production-ready application slice:

1. Added typed IPC contracts for refreshing the official template cache from the renderer.
2. Added a main-process cache refresh service that downloads cacheable official packages, skips source-only records, validates ZIP payloads, enforces a package size limit, writes files atomically, and records SHA-256 provenance in `cache-index.json`.
3. Added a template-dialog `Download cache` action with busy-state protection and a cached/skipped/failed completion notice.
4. Kept cache refresh resilient: individual download failures are recorded without aborting the full refresh.
5. Updated app-level state so the template picker immediately reflects newly cached official packs.
6. Added service, component, and app-level regression coverage for successful downloads, skipped source-only records, failure reporting, dialog action state, and cache-status updates.
7. Updated README and roadmap docs for in-app cache downloads and production cache acceptance criteria.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/templateSourceService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused template-cache pass reported 3 test files passed and 19 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 88 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Local browser DOM verification opened the New Project dialog and confirmed the `Download cache` and `Recheck cache` controls render with the bridge-unavailable fallback; screenshot capture timed out, so no screenshot artifact was recorded.

## 2026-05-19: Custom Template ZIP Import

### Scope

Implemented the thirty-third production-ready application slice:

1. Added a typed desktop bridge action for importing a custom LaTeX template ZIP from the New Project dialog.
2. Added a main-process import flow that asks for the ZIP archive, asks for the destination folder, creates a unique project folder, and returns a normal `ProjectWorkspace`.
3. Added safe custom archive extraction with path traversal rejection, reserved-folder rejection, wrapper-folder stripping, archive/file-count/byte limits, atomic file writes, and rollback on validation failure.
4. Added imported-project main-file detection that requires a `.tex` file with a `\documentclass`.
5. Added generated local settings and an `evidence/imported-template.md` provenance note for imported templates.
6. Added template-dialog `Import ZIP` UI with busy-state protection and app-level activation of the imported project.
7. Added service, component, and app-level regression coverage for successful imports, missing main-file rollback, unsafe paths, reserved paths, and import button state.
8. Updated README and roadmap docs for custom template ZIP import.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused import pass reported 3 test files passed and 35 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 93 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Local browser DOM verification opened the New Project dialog and confirmed the `Download cache`, `Import ZIP`, and `Recheck cache` controls render.

## 2026-05-19: GitHub Template Import

### Scope

Implemented the thirty-fourth production-ready application slice:

1. Added a typed renderer-to-main import contract for public GitHub template URLs.
2. Added constrained GitHub URL parsing for `https://github.com/{owner}/{repo}` and simple branch tree URLs.
3. Added main-process GitHub metadata resolution for repository default branches.
4. Added main-process codeload ZIP download with content-length checks, hard byte limits, ZIP payload validation, and temporary archive cleanup.
5. Routed downloaded GitHub archives through the existing safe custom ZIP importer, preserving path traversal checks, reserved-path rejection, wrapper-folder stripping, main-file detection, and rollback.
6. Added GitHub provenance to `evidence/imported-template.md`.
7. Added a New Project dialog `GitHub` import action with prompt handling and busy-state protection.
8. Added service, component, and app-level regression coverage for successful GitHub import, non-GitHub URL rejection before fetch, prompt forwarding, and GitHub button state.
9. Updated README and roadmap docs for GitHub template imports.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused GitHub-import pass reported 3 test files passed and 39 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 97 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Local browser DOM verification opened the New Project dialog and confirmed the `Download cache`, `Import ZIP`, `GitHub`, and `Recheck cache` controls render.
11. Post-copy wording correction recheck passed: `pnpm typecheck`, `pnpm lint`, and `pnpm exec vitest run app/main/services/projectService.test.ts` with 22 tests passed.

## 2026-05-19: Template Preview Panel

### Scope

Implemented the thirty-fifth production-ready application slice:

1. Added capped main-file source previews to project template summaries.
2. Reshaped the New Project dialog so template cards preview on selection instead of requiring creation to inspect details.
3. Added a sticky template preview panel with description, metadata, offline readiness, official-source details, tags, and starter-source preview.
4. Kept creation explicit through per-template `Create` buttons and a `Create from preview` action.
5. Added responsive and dark-mode styling for the template browser and preview panel.
6. Added service and component coverage for preview-source metadata, preview switching, and preview-based creation.
7. Updated README and roadmap docs for template previews.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused preview pass reported 3 test files passed and 40 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 98 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Browser DOM verification of populated previews is limited in web-renderer mode because the Electron preload bridge is unavailable there; component coverage verifies preview rendering and switching.

## 2026-05-19: User Template Saving

### Scope

Implemented the thirty-sixth production-ready application slice:

1. Added typed IPC and preload contracts for saving the current project as a reusable template.
2. Added a local `user-templates/` catalog backed by per-template manifests and safe text-file snapshots.
3. Added project-service support for listing, previewing, reading, and creating projects from saved user templates.
4. Added toolbar UI for saving the open project as a template, including dirty-file save handling and bottom-panel confirmation.
5. Added regression coverage for saving/listing/creating from user templates, invalid main-file rejection, and the renderer save flow.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused save-template pass reported 2 test files passed and 36 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 101 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Browser DOM verification confirmed the `Save project as template` toolbar action renders and is disabled when no project is open; deeper bridge-backed save interaction remains covered by component/app tests because the web renderer does not expose Electron preload IPC.

## 2026-05-19: Counted Template Category Filters

### Scope

Implemented the thirty-seventh production-ready application slice:

1. Replaced the hidden category dropdown with accessible counted category chips.
2. Preserved search and offline-readiness filtering while making article, conference, journal, and thesis counts visible at scan time.
3. Added responsive styling so the filter strip remains stable on narrow viewports.
4. Added component coverage for category counts, active filter state, and category/search composition.
5. Updated README and roadmap docs for counted category filters.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused category-filter pass reported 2 test files passed and 19 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 101 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Browser DOM verification opened the New Project dialog and confirmed the counted category filter strip renders with accessible labels and active state; populated template counts remain covered by component tests because the web renderer does not expose Electron preload IPC.

## 2026-05-19: Phase 2 Template Library Completion Hardening

### Scope

Implemented the thirty-eighth production-ready application slice:

1. Audited Phase 2 template-library code paths against the roadmap deliverables and acceptance criteria.
2. Fixed custom ZIP import validation so leading-slash archive entries are rejected before path normalization.
3. Fixed app-level official-template cache refresh so targeted refreshes preserve checksum metadata for unrefreshed cached packages.
4. Fixed the standalone cache CLI so `--only` refreshes preserve existing cache-index provenance for unrefreshed packages.
5. Hardened saved user templates by rejecting manifests whose template id does not match the containing directory.
6. Added regression coverage for absolute archive paths, mismatched user-template manifests, and partial official-cache refresh checksum preservation.
7. Marked Phase 2 complete in the roadmap after the hardening pass.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/projectService.test.ts app/main/services/templateSourceService.test.ts app/renderer/src/components/workbench/TemplateDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 2 hardening pass reported 4 test files passed and 51 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 103 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. Local Ollama API responded with version `0.20.2`.
10. Browser verification was not rerun for this slice because the changes were confined to main-process services, the cache CLI, regression tests, and docs; the prior Phase 2 UI browser checks still apply.

## 2026-05-19: Phase 3 Document Parser and Index Completion

### Scope

Implemented the thirty-ninth production-ready application slice:

1. Completed the Phase 3 document-index model with equations, figures, tables, variables, section content hashes, and SQLite persistence metadata.
2. Extended the LaTeX parser to extract equation environments, figure/table captions and labels, inline/equation variables, and stable section hashes.
3. Added normalized SQLite persistence under `.latexai/document-index.sqlite` for files, sections, citations, bibliography entries, labels, references, acronyms, equations, figures, tables, variables, diagnostics, and metadata.
4. Preserved existing outline, feedback, and editor-marker UI contracts while extending the parser output.
5. Added regression coverage that queries the generated SQLite database directly.
6. Marked Phase 3 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/documentParserService.test.ts app/renderer/src/components/workbench/FeedbackPanel.test.tsx app/renderer/src/components/workbench/EditorPane.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 3 parser/index pass reported 4 test files passed and 25 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 104 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. SQLite runtime reported version `3.51.0`.
10. Local Ollama API responded with version `0.20.2`.
11. Browser verification was not rerun for this slice because the changes were confined to shared schemas, main-process parser/index persistence, parser tests, and docs; existing outline/feedback/editor component tests cover the renderer contract.

## 2026-05-19: Phase 4 Ollama AI Review MVP Completion

### Scope

Implemented the fortieth production-ready application slice:

1. Audited Phase 4 Ollama review behavior against the roadmap deliverables and acceptance criteria.
2. Added durable supervisor-review caching under `.latexai/review-cache/`.
3. Keyed cached feedback by prompt version, selected model, active file path, user prompt, source hash, and document-index signature.
4. Reused cached successful reviews when the section, prompt, model, and index are unchanged, avoiding another `/api/generate` call.
5. Added visible review-cache status to the structured review result.
6. Added regression coverage for cache miss/hit behavior and preserved existing invalid-response and source-linked edit coverage.
7. Marked Phase 4 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/supervisorService.test.ts app/renderer/src/components/workbench/RuntimeSettingsDialog.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 4 Ollama review pass reported 3 test files passed and 22 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 105 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. SQLite runtime reported version `3.51.0`.
10. Local Ollama API responded with version `0.20.2`.
11. Browser verification was not rerun for this slice because the changes were confined to shared schemas, main-process supervisor review/cache behavior, tests, and docs; the existing chat/settings component and app tests cover the renderer contract.

## 2026-05-19: Phase 5 Reviewer Profiles Completion

### Scope

Implemented the forty-first production-ready application slice:

1. Added a schema-validated reviewer-profile catalog for generic academic, CVPR/ICCV/ECCV, NeurIPS/ICML/ICLR, ACL/EMNLP/NAACL, CIKM/SIGIR/KDD, IEEE journal, ACM journal, and thesis review modes.
2. Defined profile-specific expected structures, review criteria, rejection risks, evidence expectations, writing style, experiment depth, ethics, citations, limitations, formatting constraints, and checklists.
3. Added a chat-pane review-profile selector and editable checklist so users can tune the active supervisor lens before sending a review request.
4. Passed the selected profile and edited checklist through the typed supervisor-review contract.
5. Injected the profile into the supervisor prompt so feedback changes according to venue expectations and reviewer-risk categories.
6. Included the selected profile in successful review results and cache keys so cached feedback cannot cross venue modes.
7. Added regression coverage for profile prompt context, profile cache isolation, profile selector UI, editable checklist updates, and end-to-end app request wiring.
8. Marked Phase 5 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm lint
pnpm exec vitest run app/main/services/supervisorService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx app/renderer/src/App.test.tsx
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 5 reviewer-profile pass reported 3 test files passed and 27 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 19 test files passed, 1 opt-in file skipped; 108 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Configured `latexmk` wrapper reported version `4.88`.
9. SQLite runtime reported version `3.51.0`.
10. Local Ollama API responded with version `0.20.2`.
11. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the changed profile UI is covered by component and app-flow tests rather than a localhost browser surface.

## 2026-05-19: Phase 6 Git Integration Completion

### Scope

Implemented the forty-second production-ready application slice:

1. Added a schema-validated Git contract for status, diffs, commits, remotes, branches, pull, push, restore, operation results, remotes, files, and commit history.
2. Added a native Git CLI service using structured `execFile` calls with bounded timeouts, bounded output buffers, disabled terminal prompts, and project-root containment checks.
3. Implemented repository initialization, Git availability checks, branch/ahead/behind parsing, changed-file status parsing, conflict detection, recent history parsing, remote parsing, tracked full/file diff loading, and synthetic added-file previews for untracked files.
4. Added commit-all workflow that writes a `.latexai/git-snapshots/` AI review snapshot before staging and committing.
5. Added branch creation/checkout, GitHub-only origin remote validation, fast-forward-only pull, upstream push, and active-file/project restore from a selected commit.
6. Wired Git through typed IPC and the preload bridge.
7. Added a toolbar Git action and Git panel for status, changed files, diff viewer, commit UI, branch UI, GitHub remote connection, pull/push, conflict visibility, history timeline, and restore controls.
8. Added regression coverage for service-level Git workflows, Git panel actions, app-level initialization wiring, and smoke IPC coverage.
9. Marked Phase 6 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm exec vitest run app/main/services/gitService.test.ts app/renderer/src/components/workbench/GitPanel.test.tsx app/renderer/src/App.test.tsx tests/smoke/app-smoke.test.ts
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 6 Git pass reported 4 test files passed and 19 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 21 test files passed, 1 opt-in file skipped; 113 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
9. Configured `latexmk` wrapper reported version `4.88`.
10. SQLite runtime reported version `3.51.0`.
11. Local Ollama API responded with version `0.20.2`.
12. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the Git panel/app wiring is covered by component and app-flow tests rather than a localhost browser surface.

## 2026-05-19: Phase 7 Advanced AI Review Completion

### Scope

Implemented the forty-third production-ready application slice:

1. Added a schema-validated advanced-review contract for inputs, checks, issues, claim-evidence rows, readiness scores, report export, and chat-message embedding.
2. Added a deterministic full-paper review service that reads bounded project sources, resolves files inside the project root, and returns a structured supervisor-style readiness report.
3. Implemented abstract/introduction alignment, contribution/experiment alignment, related-work gap checks, table/figure narrative checks, section-consistency risk checks, and claim-evidence mapping.
4. Integrated indexed project knowledge into claim review so raw notes, experiment logs, datasets, and other local evidence files can support or qualify manuscript claims.
5. Added reviewer-risk simulation, readiness scoring, revision-plan generation, and rewrite-target extraction.
6. Added Markdown report export under `.latexai/reports/` with atomic writes.
7. Wired advanced review through typed IPC, preload, app state, AI chat controls, report rendering, export actions, and smoke coverage.
8. Added regression coverage for the advanced-review service, app-level run/export flow, right-pane chat controls, and smoke IPC availability.
9. Marked Phase 7 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm exec vitest run app/main/services/advancedReviewService.test.ts app/renderer/src/components/workbench/RightPane.test.tsx app/renderer/src/App.test.tsx tests/smoke/app-smoke.test.ts
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 7 advanced-review pass reported 4 test files passed and 23 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 22 test files passed, 1 opt-in file skipped; 116 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
9. Configured `latexmk` wrapper reported version `4.88`.
10. SQLite runtime reported version `3.51.0`.
11. Local Ollama API responded with version `0.20.2`.
12. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the advanced-review chat/report flow is covered by service, component, app-flow, and smoke tests rather than a localhost browser surface.

## 2026-05-19: Phase 8 Sync and Collaboration Completion

### Scope

Implemented the forty-fourth production-ready application slice:

1. Added a schema-validated sync/collaboration contract for provider status, project locks, external change signals, recovery snapshots, and status requests.
2. Added a main-process sync service with project-root containment checks, synced-folder provider detection for Dropbox, Google Drive, iCloud Drive, OneDrive, Git/GitHub, and local folders.
3. Added a project lock heartbeat under `.latexai/project.lock` that reports owned, foreign, stale-reclaimed, and unavailable lock states without overwriting fresh foreign locks.
4. Added active-file external-change detection using the opened content hash and project-tree added/deleted signals from the renderer's known file tree.
5. Added stale-save recovery snapshots under `.latexai/recovery/` so unsaved editor content is preserved when a disk conflict blocks a save.
6. Wired sync status through typed IPC, preload, app state, toolbar access, and background renderer polling.
7. Added a sync status panel showing provider, lock state, Git/GitHub readiness, external changes, recovery snapshots, and synced-folder collaboration guidance.
8. Kept GitHub as the primary collaboration workflow by linking sync status to the existing Git panel for branch, remote, pull, push, history, and restore operations.
9. Added regression coverage for sync service workflows, stale-save recovery, app-level sync panel behavior, and smoke IPC availability.
10. Marked Phase 8 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm exec vitest run app/main/services/syncService.test.ts app/main/services/projectService.test.ts app/renderer/src/App.test.tsx tests/smoke/app-smoke.test.ts
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 8 sync/collaboration pass reported 4 test files passed and 46 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 23 test files passed, 1 opt-in file skipped; 121 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
9. Configured `latexmk` wrapper reported version `4.88`.
10. SQLite runtime reported version `3.51.0`.
11. Local Ollama API responded with version `0.20.2`.
12. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the sync panel/collaboration flow is covered by service, app-flow, and smoke tests rather than a localhost browser surface.

## 2026-05-19: Phase 9 Release Readiness and Local Privacy Completion

### Scope

Implemented the forty-fifth production-ready application slice:

1. Added a schema-validated local privacy contract for `.latexai/` artifact inventory, metadata-only manifest export, and clearable local data groups.
2. Added a main-process privacy service that inventories project-local settings, document index files, review cache, Git AI snapshots, advanced review reports, recovery snapshots, project locks, and privacy manifests.
3. Added metadata-only local data manifest export under `.latexai/privacy/` without manuscript content.
4. Added confirmed cleanup for generated document indexes, supervisor review cache, project locks, and recovery snapshots.
5. Preserved project settings, advanced review exports, privacy manifests, and Git AI review snapshots by default.
6. Wired privacy actions through typed IPC, preload, app state, toolbar access, and a dedicated privacy panel.
7. Added regression coverage for local data inspection, metadata-only export, cleanup safety, app-level privacy controls, and smoke IPC availability.
8. Marked Phase 9 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm exec vitest run app/main/services/privacyService.test.ts app/renderer/src/App.test.tsx tests/smoke/app-smoke.test.ts
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Focused Phase 9 privacy pass reported 3 test files passed and 21 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 24 test files passed, 1 opt-in file skipped; 125 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
9. Configured `latexmk` wrapper reported version `4.88`.
10. SQLite runtime reported version `3.51.0`.
11. Local Ollama API responded with version `0.20.2`.
12. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the privacy controls are covered by service, app-flow, and smoke tests rather than a localhost browser surface.

## 2026-05-19: Phase 10 Packaging and Release Audit Completion

### Scope

Implemented the forty-sixth production-ready application slice:

1. Added Electron Builder as the desktop packaging toolchain.
2. Added product metadata for the packaged ScholarTeX app.
3. Added `package:dir`, `dist`, and `release:audit` scripts.
4. Added Electron Builder configuration for ASAR packaging, `release/` output, and macOS/Windows/Linux targets.
5. Limited shipped files to production build outputs and package metadata.
6. Added a release audit script that validates package configuration, required build outputs, unsafe shipped-path exclusions, and packaged `app.asar` presence.
7. Added release configuration regression coverage.
8. Ignored generated release artifacts in Git and ESLint.
9. Marked Phase 10 complete in the roadmap.

### Verification

Passed:

```bash
pnpm typecheck
pnpm exec vitest run tests/release-config.test.ts tests/smoke/app-smoke.test.ts
pnpm build && pnpm release:audit
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
pnpm package:dir
pnpm release:audit
```

Results:

1. Focused Phase 10 packaging pass reported 2 test files passed and 2 tests passed.
2. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
3. Full Vitest gate reported 25 test files passed, 1 opt-in file skipped; 126 tests passed, 1 opt-in test skipped.
4. `pnpm smoke` passed.
5. Real template compile smoke passed.
6. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
7. Electron runtime reported `v39.8.10`.
8. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
9. Configured `latexmk` wrapper reported version `4.88`.
10. SQLite runtime reported version `3.51.0`.
11. Local Ollama API responded with version `0.20.2`.
12. `pnpm package:dir` built `release/mac-arm64` and the release audit passed.
13. Electron Builder reported the expected local-distribution caveats: the macOS build is unsigned because `identity` is `null`, and the default Electron icon is still in use.
14. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the packaging flow is covered by build, package-directory, release-audit, configuration, and smoke tests rather than a localhost browser surface.

## 2026-05-19: Phase 11 Distribution Identity Completion

### Scope

Implemented the forty-seventh production-ready application slice:

1. Added a deterministic ScholarTeX release icon generator.
2. Generated branded PNG release assets at 16, 32, 48, 64, 128, 256, 512, and 1024 pixels.
3. Generated macOS `.icns`, Windows `.ico`, and high-resolution PNG assets from the same deterministic source.
4. Wired Electron Builder macOS packaging to `build/icon.icns`.
5. Wired Electron Builder Windows packaging to `build/icon.ico`.
6. Wired Electron Builder Linux packaging to `build/icons/512x512.png`.
7. Added `release:assets` and made `package:dir`/`dist` regenerate assets before packaging.
8. Extended the release audit to enforce branded release assets, package icon configuration, hardened runtime readiness, and explicit unsigned-local-build warnings.
9. Added regression coverage for release asset signatures and package icon configuration.
10. Marked Phase 11 complete in the roadmap.

### Verification

Passed:

```bash
pnpm release:assets
pnpm exec vitest run tests/release-config.test.ts tests/release-assets.test.ts
pnpm release:audit
pnpm package:dir
plutil -p release/mac-arm64/ScholarTeX.app/Contents/Info.plist
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
```

Results:

1. Release asset generation passed and produced `build/icon.icns`, `build/icon.ico`, `build/icon.png`, and all required PNG sizes.
2. Focused Phase 11 distribution-identity pass reported 2 test files passed and 2 tests passed.
3. `pnpm package:dir` built `release/mac-arm64` and the release audit passed.
4. The macOS app bundle contains `Contents/Resources/icon.icns`.
5. `Info.plist` reports `CFBundleIconFile => icon.icns`, `CFBundleDisplayName => ScholarTeX`, and `CFBundleIdentifier => com.scholartex.desktop`.
6. Electron Builder no longer reports the default Electron icon warning.
7. The release audit records 11 release assets and the expected unsigned-local-build warning.
8. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
9. Full Vitest gate reported 26 test files passed, 1 opt-in file skipped; 127 tests passed, 1 opt-in test skipped.
10. `pnpm smoke` passed.
11. Real template compile smoke passed.
12. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
13. Electron runtime reported `v39.8.10`.
14. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
15. Configured `latexmk` wrapper reported version `4.88`.
16. SQLite runtime reported version `3.51.0`.
17. Local Ollama API responded with version `0.20.2`.
18. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the distribution-identity flow is covered by asset generation, package-directory, release-audit, configuration, and smoke tests rather than a localhost browser surface.

## 2026-05-19: Phase 12 Signing and Notarization Readiness Completion

### Scope

Implemented the forty-eighth production-ready application slice:

1. Added release channel metadata for stable, beta, and local distribution.
2. Added channel-aware artifact naming with version, OS, architecture, and channel placeholders.
3. Added macOS hardened-runtime entitlements under `build/entitlements.mac.plist`.
4. Wired Electron Builder to use app and inherited macOS entitlements.
5. Disabled Gatekeeper assessment during CI/package builds so it can be handled after notarization.
6. Added a release readiness script that writes `release/release-readiness.json`.
7. Added unsigned-local and signed-distribution readiness states without storing credentials in source.
8. Added `dist:signed`, gated by signing/notarization readiness checks.
9. Added a signed distribution helper that creates a temporary Electron Builder config without the local `identity: null` override.
10. Extended release audit coverage for artifact naming, entitlements, signing-readiness scripts, and release assets.
11. Added regression coverage for release channel metadata, entitlement wiring, and signed release script wiring.
12. Marked Phase 12 complete in the roadmap.

### Verification

Passed:

```bash
pnpm exec vitest run tests/release-config.test.ts tests/release-assets.test.ts tests/release-readiness.test.ts
pnpm release:assets
pnpm release:audit
pnpm release:readiness
pnpm package:dir
pnpm verify
pnpm smoke
SCHOLARTEX_REAL_TEX_SMOKE=1 pnpm exec vitest run app/main/services/templateCompileSmoke.test.ts
pnpm cache:templates --dry-run
pnpm exec electron --version
git --version
~/.scholartex/bin/latexmk -version
sqlite3 -version
curl -fsS http://127.0.0.1:11434/api/version
plutil -lint build/entitlements.mac.plist
```

Results:

1. Focused Phase 12 release-readiness pass reported 3 test files passed and 3 tests passed.
2. `pnpm package:dir` built `release/mac-arm64`, then release audit and release readiness both passed.
3. `release/release-audit.json` reports `passed`, 12 release assets, and the expected unsigned-local-build warning.
4. `release/release-readiness.json` reports `ready_for_unsigned_local_distribution`.
5. Readiness correctly reports no signing certificate environment variable and no complete Apple notarization credential set on this workstation.
6. macOS entitlements lint passed.
7. `pnpm verify` passed: typecheck, ESLint, full Vitest, and production build.
8. Full Vitest gate reported 27 test files passed, 1 opt-in file skipped; 128 tests passed, 1 opt-in test skipped.
9. `pnpm smoke` passed.
10. Real template compile smoke passed.
11. Template cache dry-run still reports 12 cacheable source packages and 2 source-only records.
12. Electron runtime reported `v39.8.10`.
13. Git runtime reported `git version 2.50.1 (Apple Git-155)`.
14. Configured `latexmk` wrapper reported version `4.88`.
15. SQLite runtime reported version `3.51.0`.
16. Local Ollama API responded with version `0.20.2`.
17. `pnpm dist:signed` was not executed because this workstation does not have signing and notarization credentials; the readiness gate is expected to block it until credentials are present.
18. Browser verification was not rerun for this slice because the app is an Electron desktop workbench and the signing-readiness flow is covered by readiness, package-directory, release-audit, configuration, and smoke tests rather than a localhost browser surface.
