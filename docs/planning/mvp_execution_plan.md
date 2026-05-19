# Local-First AI LaTeX Editor MVP Execution Plan

This plan converts the product roadmap into an implementation path for the first shippable milestone:

> A local desktop LaTeX editor that can create/open projects, edit files, compile with `latexmk`, preview PDFs, parse document structure, ingest project knowledge, and run cached Ollama-powered supervisor-style section reviews with source-linked feedback.

## 0. Production Planning Standard

This project should be planned as production software from day one, even while the first release is intentionally narrow. Every milestone must include:

1. A clear user journey.
2. A typed service contract.
3. Unit tests for domain logic.
4. Integration tests for service boundaries.
5. End-to-end smoke tests for the user flow.
6. Error, empty, loading, and recovery states.
7. Local-first privacy review.
8. Accessibility and keyboard-navigation checks for UI work.
9. Visual regression checks for major workbench surfaces.
10. A release note describing what changed and how it was verified.

No implementation slice is considered complete until the relevant test suite has been run and the result is recorded.

## 1. Product Boundary

### MVP Must Prove

1. A user can create or open a local LaTeX project.
2. A user can edit `.tex` and `.bib` files in a professional editor.
3. A user can compile the project locally and see the resulting PDF.
4. Compile errors are parsed into actionable file/line diagnostics.
5. The app can index the document into sections, citations, labels, figures, tables, acronyms, and basic variables.
6. The app can run deterministic checks before AI review.
7. The app can ingest supporting project knowledge, including code notes, experiment logs, raw result documents, supervisor notes, and dataset descriptions.
8. The app can connect to Ollama and run manual section-level academic review.
9. AI feedback is stored, cached, filterable, dismissible, and linked back to source ranges.
10. Feedback appears inline with Grammarly-style highlighting by category and severity.
11. Basic Git status and commit support works for local versioning.

### MVP Explicitly Defers

1. Real-time collaboration.
2. Cloud compilation.
3. Multi-provider AI billing or external AI providers.
4. Deep citation verification against online indexes.
5. Full whole-document reviewer simulation.
6. Template marketplace.
7. Mobile or browser-only version.
8. CRDT/OT editing.
9. Autonomous background edits to user documents without explicit approval.
10. Full multi-agent marketplace or external hosted agent runtime.

## 2. Initial Technical Decisions

### Application Stack

- Desktop shell: Electron.
- Frontend: React + TypeScript + Vite.
- Editor: Monaco Editor.
- State: Zustand.
- Main process services: Node.js TypeScript.
- Local database: SQLite.
- Git: native `git` CLI wrapper for MVP, with clear command boundaries.
- Compilation: `latexmk`.
- PDF preview: embedded PDF viewer in renderer.
- AI provider: Ollama HTTP API.
- Knowledge retrieval: SQLite FTS5 for MVP, with a provider boundary for later vector search.
- Agentic workflow: local task runner with versioned skills, explicit permissions, and auditable tool calls.

Electron is the practical first choice because the MVP needs reliable filesystem access, process execution, mature editor integration, and fast iteration.

### Package/Layout Direction

Use a single repository with clear app/service boundaries:

```text
app/
  main/
    services/
    ipc/
  renderer/
    components/
    features/
    stores/
  shared/
    types/
    schemas/
templates/
docs/
```

Keep domain logic out of React components. React should call typed IPC commands, while parsing, compilation, Git, database, and AI orchestration live in main-process services.

### Production Engineering Defaults

Use the following defaults unless a specific technical reason forces a change:

1. Shared TypeScript schemas for every IPC boundary.
2. Runtime validation for all external inputs, including AI responses.
3. Database migrations with rollback-safe development workflow.
4. Local crash-safe writes for project settings and cache files.
5. Structured logs stored locally, with document content redacted unless the user opts in.
6. Feature flags for unfinished AI, sync, and agentic capabilities.
7. Deterministic fixtures for parser, compiler-log, and review-output tests.
8. Mock providers for Ollama, Git, filesystem, and compiler integration tests.

## 3. Core Architecture Slices

### Project Service

Responsibilities:

1. Create a project from a minimal built-in template.
2. Open an existing folder.
3. Detect main `.tex` file.
4. Read/write files safely.
5. Maintain `.latexai/settings.json`.
6. Track recent projects.

Early acceptance:

- Open folder.
- Show files.
- Select file.
- Edit and save.
- Reopen project with the same settings.

### Compilation Service

Responsibilities:

1. Validate `latexmk` availability.
2. Run compile command in project root.
3. Capture stdout/stderr.
4. Parse common LaTeX errors and warnings.
5. Resolve diagnostics to files and line numbers.
6. Emit compile status and produced PDF path.

Early acceptance:

- Compile sample project.
- Preview PDF.
- Show failure with useful error message when `latexmk` is missing or compilation fails.

### Parser and Index Service

Responsibilities:

1. Parse project files into section records.
2. Extract citations and bibliography keys.
3. Extract labels and references.
4. Extract figures and tables.
5. Detect acronyms and simple variable definitions/usages.
6. Hash files and sections.
7. Persist index to SQLite.

Early acceptance:

- Outline panel updates after edits.
- Missing label and missing citation checks work.
- Acronym used before definition is flagged.

### Review Service

Responsibilities:

1. Check Ollama health.
2. List local models.
3. Build section-review prompts from indexed context and project knowledge.
4. Request non-streaming JSON responses.
5. Validate and normalize response schema.
6. Cache feedback by section hash, prompt version, model, and profile.
7. Persist feedback status changes.
8. Separate supervisor-style feedback from general reviewer feedback.
9. Track evidence used for every high-severity claim.

Early acceptance:

- User chooses model.
- User reviews current section.
- Feedback appears in panel.
- Re-running without content changes uses cached result.
- Invalid JSON and timeouts do not corrupt feedback state.
- Every high-severity supervisor comment links to document evidence, project knowledge, or an explicit "evidence missing" reason.

### Knowledge Ingestion Service

Responsibilities:

1. Let users add project context beyond the paper draft.
2. Support local folders, Markdown, text, CSV, JSON, PDF notes, experiment summaries, logs, and code metadata.
3. Index uploaded knowledge without sending it to external services by default.
4. Extract experiment facts, dataset names, baseline names, metrics, result values, claims, and limitations.
5. Link extracted facts to source files and timestamps.
6. Make retrieved context available to deterministic checks and AI review.

Early acceptance:

- User can attach an experiment summary or raw notes folder.
- The system indexes the content locally.
- The supervisor review can cite that knowledge when evaluating the paper.
- The user can remove attached knowledge and delete its index.

### Agentic Skill Service

Responsibilities:

1. Provide a controlled local "skills" system for repeatable review workflows.
2. Treat each skill as a versioned prompt, schema, tool policy, and evaluation rubric.
3. Support skills such as supervisor review, experiment consistency check, claim-evidence audit, abstract rewrite critique, and submission checklist.
4. Require explicit user approval before editing source documents.
5. Record each agent run with input hashes, retrieved context, tools used, model, prompt version, and output schema version.

Early acceptance:

- A skill can run against the current section and project knowledge.
- The result is auditable and reproducible for unchanged inputs.
- The skill can suggest edits, but the user must accept them.

### Git Service

Responsibilities:

1. Detect repository status.
2. Initialize Git.
3. Show changed files.
4. Commit selected/all changes.
5. Surface conflicts and command failures clearly.

Early acceptance:

- Git status panel displays changed files.
- User can initialize and commit locally.

## 4. UI Plan

### Main Workbench

Initial screen should be the usable editor workbench, not a marketing page:

1. Left project tree.
2. Center Monaco editor.
3. Right PDF preview.
4. Bottom panel for compile logs and diagnostics.
5. Feedback panel as a right-side tab or drawer.
6. Top toolbar for compile, review section, Git status, and settings.

### Overleaf-Class Interaction Model

The UI should be planned against the Overleaf mental model first:

1. Project tree on the left with files, folders, upload, rename, delete, and search.
2. Source editor in the center with LaTeX syntax highlighting, autocomplete, snippets, and line diagnostics.
3. PDF preview on the right with sync from source to PDF and PDF to source.
4. Compile action always visible, with compile state and log access.
5. Logs/errors panel that can jump to the source line.
6. Outline/navigation panel for sections, figures, tables, labels, and references.
7. Project settings for compiler, main file, bibliography engine, and review profile.
8. Git panel for local status, commits, and history.

The first production version does not need every Overleaf feature, but the layout, keyboard flow, and compile/edit/preview loop should feel familiar to Overleaf users.

### Grammarly-Style Feedback Model

Feedback should be visible directly in the writing surface, with category-specific highlight types instead of one generic AI comment style.

Initial highlight categories:

1. Compile error: red underline, blocking.
2. LaTeX warning: amber underline, non-blocking.
3. Grammar/spelling: blue underline.
4. Clarity/flow: yellow underline.
5. Missing definition or introduced-too-late concept: purple underline.
6. Citation/reference issue: orange underline.
7. Claim without evidence: pink underline.
8. Experiment or result inconsistency: teal underline.
9. Supervisor concern: dark violet margin marker.
10. Venue-readiness risk: red margin marker.

Each inline item should support:

1. Hover summary.
2. Click-to-open detail card.
3. Evidence/source links.
4. Suggested action.
5. Accept, dismiss, mark resolved, and recheck.
6. Category and severity filters.

The feedback panel should group comments by severity, category, section, source file, and status. It should feel closer to Grammarly plus supervisor margin notes than a chatbot.

### Supervisor Review Mode

The main AI experience should be framed as "Supervisor Review", not "general AI reviewer".

Supervisor review should evaluate the draft against:

1. The user's stated research goal.
2. The claimed contribution.
3. Project knowledge uploaded by the user.
4. Experiment raw notes and results.
5. Code or implementation notes.
6. Dataset and baseline descriptions.
7. Prior feedback from the supervisor profile.
8. The target venue or document type.

The supervisor should ask:

1. Is this claim supported by the project evidence?
2. Is the experiment described consistently with the raw notes?
3. Are the methods, variables, datasets, and baselines introduced before use?
4. Does the paper tell the same story across abstract, introduction, method, experiments, and conclusion?
5. What would a real supervisor ask the student to fix before submission?

### First UI States

Build these states early:

1. No project open.
2. Project loading.
3. File selected.
4. Dirty file.
5. Compiling.
6. Compile success.
7. Compile failure.
8. Ollama unavailable.
9. Review running.
10. Feedback empty/error/success.

## 5. Data Model MVP

Start with these SQLite tables:

1. `projects`
2. `files`
3. `sections`
4. `citations`
5. `labels`
6. `figures`
7. `tables`
8. `acronyms`
9. `diagnostics`
10. `review_runs`
11. `feedback_items`
12. `review_profiles`
13. `knowledge_sources`
14. `knowledge_chunks`
15. `evidence_items`
16. `agent_skills`
17. `agent_runs`
18. `settings`

Use JSON columns sparingly for provider-specific metadata and normalized tables for source-linked records.

Knowledge and agent tables must preserve provenance. Every retrieved fact used by AI review should be traceable to a local source path, source type, extracted range, content hash, and ingestion timestamp.

## 6. Milestones

### Milestone 0: Repo Bootstrap

Deliver:

1. Electron + React + TypeScript + Vite scaffold.
2. Linting, formatting, and test command.
3. Basic IPC pattern.
4. App shell with empty workbench.

Done when:

- `pnpm dev` starts the desktop app.
- Main and renderer TypeScript compile.
- One IPC smoke test works.

### Milestone 1: Local Project Editing

Deliver:

1. Open folder.
2. Create project from minimal article template.
3. Project tree.
4. Monaco editor.
5. File save.
6. `.latexai/settings.json`.

Done when:

- A sample project can be created, edited, saved, closed, and reopened.

### Milestone 2: Compile and Preview

Deliver:

1. `latexmk` availability check.
2. Compile command.
3. Compile logs panel.
4. Parsed diagnostics.
5. PDF preview.

Done when:

- A valid project compiles and previews.
- A broken project shows file/line diagnostics.

### Milestone 3: Template MVP

Deliver:

1. Built-in minimal templates.
2. Template metadata schema.
3. Template validation.
4. Create project from selected template.

Done when:

- At least article, conference paper, and thesis skeleton templates can create compiling projects.

### Milestone 4: Parser and Deterministic Checks

Deliver:

1. Section extraction.
2. Citation and `.bib` key extraction.
3. Label/reference extraction.
4. Figure/table extraction.
5. Acronym checks.
6. SQLite index.
7. Outline panel.

Done when:

- Editing a file updates the outline and deterministic diagnostics.

### Milestone 5: Project Knowledge Base

Deliver:

1. Knowledge source attachment UI.
2. Local ingestion for Markdown, text, CSV, JSON, and PDF notes.
3. SQLite FTS5 index.
4. Evidence item extraction for experiments, datasets, baselines, metrics, and result values.
5. Knowledge source management and deletion.
6. Retrieval API for review prompts.

Done when:

- User can attach experiment notes and supervisor notes.
- The system can retrieve relevant context for the current section.
- Removed sources no longer appear in review context.

### Milestone 6: Supervisor Review MVP

Deliver:

1. Ollama status check.
2. Model list and selection.
3. Review current section using paper context and project knowledge.
4. Versioned prompt.
5. JSON schema validation.
6. Grammarly-style inline highlight model.
7. Feedback cache.
8. Supervisor profile.
9. Evidence links for feedback.

Done when:

- User can run a local supervisor review and navigate from a feedback item to the source line or supporting knowledge source.

### Milestone 7: Basic Git Support

Deliver:

1. Git status.
2. Init repository.
3. Commit UI.
4. Changed-file list.

Done when:

- User can initialize Git and commit the current paper state from the app.

### Milestone 8: Production Hardening and Packaging

Deliver:

1. Error recovery flows.
2. Settings screen.
3. Empty/loading/error states.
4. Basic app packaging.
5. End-to-end smoke tests.
6. Accessibility pass.
7. Visual regression pass.
8. Migration tests.
9. Security/privacy review.

Done when:

- A new user can complete the core path without terminal access: create, edit, compile, review, commit.
- The full production test gate passes.

## 7. Suggested Sprint Plan

### Sprint 1: Bootstrap and Workbench

Focus:

- Project scaffold.
- Main/renderer process structure.
- Workbench layout.
- IPC conventions.

Exit demo:

- Desktop app opens with project tree, editor area, PDF area, and logs area placeholders.

### Sprint 2: File Projects

Focus:

- Open folder.
- Create minimal template project.
- File tree.
- Monaco editor.
- Save/reopen.

Exit demo:

- Create an article project, edit `main.tex`, save it, reopen it.

### Sprint 3: Compilation

Focus:

- `latexmk` integration.
- Logs.
- Error parser.
- PDF preview.

Exit demo:

- Compile good and broken projects, preview PDF, jump to error line.

### Sprint 4: Parser Index

Focus:

- Section/citation/label extraction.
- SQLite persistence.
- Outline panel.
- Deterministic diagnostics.

Exit demo:

- Add a section/citation/reference and see index + diagnostics update.

### Sprint 5: Project Knowledge Base

Focus:

- Knowledge source attachment.
- Local text/Markdown/CSV/JSON/PDF-note ingestion.
- SQLite FTS5 indexing.
- Evidence extraction for experiments, datasets, metrics, baselines, and results.
- Retrieval API for review prompts.

Exit demo:

- Attach experiment notes and retrieve relevant evidence while editing the related section.

### Sprint 6: Supervisor Review

Focus:

- Ollama provider.
- Model selection.
- Supervisor-style section review prompt.
- Feedback schema.
- Project knowledge retrieval.
- Grammarly-style highlight categories.
- Cache.

Exit demo:

- Review introduction section and display source-linked feedback plus evidence-linked supervisor concerns.

### Sprint 7: Git and MVP Hardening

Focus:

- Git status/commit.
- Settings.
- Failure states.
- Packaging.
- Smoke tests.

Exit demo:

- Complete end-to-end MVP flow from project creation to Git commit.

## 8. Required Test Gates

Every implementation slice must finish with the relevant test gate. The exact command names can change after the repository is scaffolded, but the categories should remain.

### Always Run

1. Type check.
2. Lint.
3. Unit tests for changed domain logic.
4. Relevant integration tests.
5. Smoke test for the affected user journey.

### UI Changes

Run:

1. Component tests.
2. End-to-end browser or Electron workflow test.
3. Accessibility checks for keyboard navigation, labels, focus state, and contrast.
4. Visual regression screenshots for project tree, editor, PDF preview, logs, feedback panel, and settings surfaces touched by the change.

### Parser and Knowledge Changes

Run:

1. Parser fixture tests for common LaTeX structures.
2. Bibliography, label, reference, figure, table, acronym, and variable extraction tests.
3. Knowledge ingestion fixture tests.
4. Retrieval relevance tests against small known corpora.
5. Cache invalidation tests.

### Compiler Changes

Run:

1. `latexmk` availability and failure-mode tests with mocks.
2. Compile-log parser fixture tests.
3. Integration test against a small valid LaTeX project when a TeX distribution is available.
4. Broken-project diagnostic test.

### AI and Agentic Changes

Run:

1. AI provider contract tests with mocked Ollama.
2. JSON schema validation tests.
3. Invalid-response and timeout tests.
4. Prompt snapshot tests.
5. Review cache tests.
6. Skill-run audit log tests.
7. Evidence-link tests for supervisor feedback.

### Database Changes

Run:

1. Migration tests from an empty database.
2. Migration tests from the previous schema.
3. Round-trip persistence tests.
4. Delete/export privacy tests for caches and knowledge sources.

### Packaging or Release Changes

Run:

1. Clean install.
2. App launch smoke test.
3. Create/open/compile/review/commit end-to-end test.
4. Settings persistence test.
5. Local data deletion test.

### Definition of Done

A task is done only when:

1. Code is implemented.
2. Tests above have passed or skipped tests are explicitly justified.
3. The user journey works manually for the changed feature.
4. Failure states are handled.
5. Privacy impact is understood.
6. Documentation or planning notes are updated if behavior changed.

## 9. Key Risks and Mitigations

### LaTeX Environment Risk

Risk:

- User may not have `latexmk`, TeX Live, MiKTeX, or MacTeX installed.

Mitigation:

- Add setup checks before compile.
- Provide clear install guidance.
- Keep compile command configurable.

### Parser Accuracy Risk

Risk:

- LaTeX macros make perfect parsing unrealistic.

Mitigation:

- Start with best-effort parsing for common paper structures.
- Use compiler diagnostics as truth for syntax errors.
- Keep parser outputs confidence-aware where needed.

### AI Reliability Risk

Risk:

- Local models may return invalid JSON or weak feedback.

Mitigation:

- Validate schema.
- Retry once with repair prompt.
- Keep deterministic checks separate.
- Cache by content hash and prompt version.

### Supervisor Trust Risk

Risk:

- If the AI gives generic comments, users will not trust it as a supervisor.

Mitigation:

- Make every important comment refer to the paper, uploaded project knowledge, experiment evidence, or an explicit missing-evidence gap.
- Support supervisor profiles that encode the user's research goal, contribution, standards, and prior comments.
- Prefer targeted, source-linked comments over broad essay feedback.

### Knowledge Privacy Risk

Risk:

- Uploaded project notes, raw experiment files, and code summaries may contain sensitive unpublished research.

Mitigation:

- Store knowledge locally by default.
- Show which sources are attached to a project.
- Allow deleting a source and its derived index.
- Require explicit opt-in before external AI or sync uses project knowledge.

### UX Complexity Risk

Risk:

- Too many panels can overwhelm the first version.

Mitigation:

- Ship a stable workbench first.
- Make feedback, logs, outline, and Git panels collapsible.

## 10. Immediate Next Steps

1. Scaffold Electron + React + TypeScript + Vite with `pnpm`.
2. Add the test harness immediately: type check, lint, unit test, integration test, and Electron smoke test.
3. Add initial Overleaf-style workbench layout.
4. Define shared TypeScript types for projects, files, compile results, diagnostics, sections, feedback, knowledge sources, and agent runs.
5. Implement a typed IPC helper pattern.
6. Add minimal project creation from a built-in `article` template.
7. Add the first compile service spike using `latexmk`.
8. Record the test gate result after each implementation slice.

## 11. First Implementation Rule

Do not start with AI UI alone. Build the local LaTeX workbench, testing harness, and project model first. The AI layer becomes valuable only after the app can reliably manage files, compile projects, parse structure, ingest project knowledge, and link feedback to stable source ranges.

## 12. Product North Star

The editor should not feel like a chatbot next to a LaTeX editor. It should feel like Overleaf plus Grammarly plus a careful supervisor who knows the student's project, experiments, code context, and target venue.

The core promise is:

> "Show me exactly where the paper is weak, why it is weak based on the project evidence, and what my supervisor would ask me to fix before submission."
