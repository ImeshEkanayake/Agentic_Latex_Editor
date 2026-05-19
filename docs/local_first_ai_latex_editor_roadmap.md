# Local-First AI-Assisted LaTeX Editor — Product Summary and Production Roadmap

## 1. Executive Summary

This document defines the initial production roadmap for a local-first, Overleaf-class LaTeX editor with an integrated AI review engine. The goal is not to build another simple LaTeX text editor. The goal is to build a professional research-writing environment that supports the full LaTeX authoring workflow while also giving continuous, structured, top-tier-review-style feedback as the user writes.

The proposed system will begin as a desktop application that supports local LaTeX projects, template-based project creation, Git-backed version control, PDF compilation, bibliography management, and AI-assisted writing review. Unlike Overleaf, the first version will not depend on a central server for the core editing and compilation experience. Projects will be stored locally, and users may connect storage providers such as GitHub, Google Drive, Dropbox, iCloud Drive, or local folders for syncing and backup.

The first AI backend will use a local LLM through Ollama. The system will be designed so that future versions can support multiple AI providers, including local models, OpenAI-compatible APIs, institutional models, and private enterprise deployments. The AI layer will not stream every keystroke to a model. Instead, the system will use a structured document-analysis pipeline that combines local parsing, incremental indexing, deterministic checks, cached context, and checkpoint-based LLM review. This design reduces cost, avoids unnecessary token usage, improves consistency, and prevents the feedback from changing randomly after every small edit.

The key product differentiation is the live academic review engine. It will detect writing-flow issues, missing definitions, sudden introduction of new variables, weak motivation, unsupported claims, section imbalance, inconsistency between introduction and experiments, unintroduced datasets or baselines, and reviewer-facing weaknesses. For conference writing, the system will support venue-specific review profiles such as CVPR, NeurIPS, ICML, ACL, SIGIR, CIKM, CHI, FAccT, AIES, IEEE journals, ACM journals, and thesis-style writing. The AI feedback will be delivered as structured comments, severity levels, section-level diagnostics, and actionable rewrite suggestions.

The system should be built in phases. The first production milestone should focus on a reliable local LaTeX editor, compiler, template manager, Git integration, document parser, and Ollama-based review engine. Later milestones should add collaboration, peer-to-peer sync, cloud connectors, advanced reviewer profiles, citation verification, table/figure consistency checks, and project-level writing intelligence.

---

## 2. Product Vision

The product vision is to create a local-first academic writing environment for researchers, students, and technical writers who use LaTeX and want expert-level feedback while drafting.

The application should feel as capable as Overleaf for LaTeX writing and compilation, but it should go beyond Overleaf by adding intelligent document understanding. The editor should not merely identify syntax errors. It should understand whether a paper reads like a strong research contribution, whether the motivation is convincing, whether the method has been introduced clearly, whether claims are supported by experiments, and whether the document would survive a strict conference review.

The long-term vision is:

> A production-grade LaTeX writing workbench that combines local compilation, template management, version control, structured document intelligence, and AI reviewer feedback inside one desktop environment.

---

## 3. Core Product Goals

### 3.1 Functional Goals

The first production version should support the following capabilities:

1. Create, open, edit, compile, and export LaTeX projects locally.
2. Provide an Overleaf-like project tree, source editor, PDF preview, logs panel, and bibliography support.
3. Provide access to a template library for conferences, journals, theses, reports, books, posters, and presentations.
4. Support Git-based version control for project tracking and collaboration.
5. Integrate a local LLM through Ollama for AI writing review.
6. Avoid continuous LLM streaming and instead use checkpoint-based review.
7. Maintain document-level consistency through incremental parsing and persistent project memory.
8. Provide structured feedback on flow, argumentation, definitions, variables, claims, citations, tables, figures, and reviewer risks.
9. Allow venue-specific writing-review modes.
10. Keep the user’s files private by default.

### 3.2 Non-Functional Goals

The system should satisfy the following non-functional goals:

1. Local-first operation.
2. Reliable LaTeX compilation.
3. Fast editor response time.
4. Stable and reproducible AI feedback.
5. Clear error recovery when compilation fails.
6. Privacy-preserving document processing.
7. Modular backend design.
8. Extensible AI provider interface.
9. Cross-platform support for macOS, Windows, and Linux.
10. Production-grade project persistence and backup safety.

---

## 4. Target Users

### 4.1 Primary Users

The primary users are:

1. PhD students writing papers, theses, proposals, and reports.
2. Academic researchers writing conference and journal papers.
3. Research groups preparing collaborative LaTeX documents.
4. Graduate students learning academic writing.
5. Technical writers preparing mathematical or scientific documentation.

### 4.2 Secondary Users

Secondary users include:

1. University supervisors reviewing student writing.
2. Research labs managing paper drafts.
3. Industry R&D teams writing technical reports.
4. Open-source project teams writing formal documentation.
5. Conference workshop authors preparing short papers.

---

## 5. Key Product Differentiation

The main differentiation from existing tools is not local LaTeX editing alone. Existing editors such as TeXstudio, TeXmaker, VS Code LaTeX Workshop, and Overleaf already support LaTeX authoring. The differentiation is the combination of:

1. Overleaf-like usability.
2. Local-first privacy.
3. Template-driven project setup.
4. Git-native project management.
5. Local LLM support through Ollama.
6. Structured academic review intelligence.
7. Venue-specific reviewer simulation.
8. Consistency-aware feedback across the entire document.
9. Efficient checkpoint-based AI review instead of constant streaming.
10. Long-document project memory.

---

## 6. Product Architecture Summary

The system should use a modular architecture with the following major components:

1. Desktop shell.
2. Editor engine.
3. LaTeX project manager.
4. Template manager.
5. Compilation engine.
6. PDF preview engine.
7. Document parser.
8. Incremental document index.
9. Local rule-based analysis engine.
10. LLM orchestration engine.
11. Ollama connector.
12. Feedback engine.
13. Git/version-control service.
14. Storage/sync connector layer.
15. Settings and profile manager.
16. Plugin system.

A high-level architecture is shown below.

```text
+-------------------------------------------------------+
|                    Desktop Application                |
|  Project Tree | LaTeX Editor | PDF Preview | Feedback |
+-------------------------------------------------------+
                         |
                         v
+-------------------------------------------------------+
|                  Application Services                 |
| Project Manager | Compiler | Template Manager | Git   |
+-------------------------------------------------------+
                         |
                         v
+-------------------------------------------------------+
|              Document Intelligence Layer              |
| LaTeX Parser | AST Index | Citation Index | Claim Map |
+-------------------------------------------------------+
                         |
                         v
+-------------------------------------------------------+
|                  Review Orchestration                 |
| Local Rules | Context Cache | Review Scheduler | LLM   |
+-------------------------------------------------------+
                         |
                         v
+-------------------------------------------------------+
|                  AI Backend Providers                 |
| Ollama Local LLM | Future API Providers | Enterprise |
+-------------------------------------------------------+
```

---

## 7. Recommended Technology Stack

### 7.1 Desktop Application

Recommended initial approach:

- **Framework:** Electron or Tauri.
- **Frontend:** React + TypeScript.
- **Editor:** Monaco Editor or CodeMirror 6.
- **State management:** Zustand, Redux Toolkit, or Jotai.
- **Build system:** Vite.
- **Package manager:** pnpm.
- **Database:** SQLite for local project metadata and AI review cache.

Tauri is attractive because it produces smaller applications and can access native system capabilities through Rust. Electron is attractive because of its mature ecosystem, easier Node.js integration, and better compatibility with existing editor tooling. For a first production build, Electron + React + TypeScript is the most practical choice. Tauri can be considered later if application size and memory usage become major concerns.

### 7.2 Backend Services

Recommended backend approach:

- **Runtime:** Node.js inside Electron main process.
- **Local services:** Background worker processes.
- **Parser:** Tree-sitter where possible, plus LaTeX-specific parsing libraries.
- **Database:** SQLite.
- **Search index:** SQLite FTS5 or Tantivy.
- **Git integration:** isomorphic-git or native Git wrapper.
- **Compilation:** latexmk with TeX Live or MiKTeX.

### 7.3 AI Layer

Initial AI backend:

- **Local LLM server:** Ollama.
- **Default models:** Llama 3.1/3.2, Qwen, Mistral, DeepSeek, or other Ollama-compatible models selected by user hardware.
- **Communication:** HTTP API to local Ollama service.
- **Prompting style:** structured JSON output.
- **Review mode:** checkpoint-based and section-based.

The application should not assume a specific model. It should expose a provider interface so that each model can be configured with context length, temperature, output format, and expected latency.

---

## 8. Template System

### 8.1 Template Goals

The template system should allow users to start a project quickly using a correct LaTeX structure. It should support:

1. Conference templates.
2. Journal templates.
3. Thesis templates.
4. Report templates.
5. Book templates.
6. Beamer presentation templates.
7. Poster templates.
8. User-created templates.
9. Lab-created templates.
10. Institution-specific templates.

### 8.2 Template Sources

The system can support templates from:

1. Built-in local template library.
2. GitHub template repositories.
3. User-imported ZIP files.
4. Local folders.
5. Institutional template packs.
6. Future marketplace or public template registry.

### 8.3 Template Metadata

Each template should include a metadata file.

Example:

```yaml
template_id: acm-sigconf
name: ACM SIGCONF Paper
category: conference
publisher: ACM
default_compiler: pdflatex
bibliography_engine: bibtex
main_file: main.tex
supports_blind_review: true
recommended_for:
  - CIKM
  - SIGIR
  - KDD
  - WWW
files:
  - main.tex
  - sample.bib
  - sections/introduction.tex
  - sections/method.tex
  - sections/experiments.tex
  - sections/conclusion.tex
```

### 8.4 Template Validation

The application should validate templates before project creation. Validation should check:

1. Main `.tex` file exists.
2. Required class file or package exists or can be installed.
3. Bibliography file exists or can be created.
4. Compiler is supported.
5. Template compiles successfully in a test run.
6. Required assets are present.
7. Metadata is valid.

---

## 9. LaTeX Compilation System

### 9.1 Compiler Requirements

The application should support:

1. pdfLaTeX.
2. XeLaTeX.
3. LuaLaTeX.
4. BibTeX.
5. Biber.
6. latexmk.
7. Makefile-based projects.
8. Custom compile commands.

The default production approach should use `latexmk`, because it handles repeated compilation passes, bibliography generation, cross-reference updates, and dependency tracking.

### 9.2 Compilation Workflow

A standard compile workflow should be:

1. Detect main file.
2. Detect compiler setting.
3. Run `latexmk`.
4. Capture logs.
5. Parse warnings and errors.
6. Update PDF preview.
7. Store compile result metadata.
8. Connect errors to editor line numbers.
9. Provide actionable diagnostics.

### 9.3 Error Handling

The compilation engine should classify errors into:

1. Syntax errors.
2. Missing package errors.
3. Missing file errors.
4. Citation errors.
5. Reference errors.
6. Figure path errors.
7. Table syntax errors.
8. Unicode/font errors.
9. Bibliography engine mismatch.
10. Template compatibility errors.

Each error should be shown with:

1. File name.
2. Line number.
3. Error message.
4. Likely cause.
5. Suggested fix.
6. Link to jump to source.

---

## 10. Document Intelligence Layer

The document intelligence layer is the foundation of consistent AI feedback. The LLM should not be asked to understand the full raw document from scratch every time. Instead, the application should maintain a structured representation of the project.

### 10.1 Document Model

The internal document model should track:

1. Project files.
2. Main file.
3. Section hierarchy.
4. Abstract.
5. Introduction.
6. Related work.
7. Method.
8. Experiments.
9. Results.
10. Discussion.
11. Conclusion.
12. Appendix.
13. Figures.
14. Tables.
15. Equations.
16. Variables.
17. Acronyms.
18. Citations.
19. Claims.
20. Contributions.
21. Datasets.
22. Baselines.
23. Metrics.
24. Limitations.
25. Future work.

### 10.2 Incremental Parsing

The parser should update only changed parts of the document. This avoids unnecessary recomputation and supports fast feedback.

The system should maintain:

1. File content hashes.
2. Section hashes.
3. Paragraph hashes.
4. AST node IDs.
5. Citation index.
6. Equation index.
7. Variable index.
8. claim-to-evidence links.
9. feedback-to-source links.

### 10.3 Local Deterministic Checks

Before calling the LLM, the system should run deterministic checks. These are cheaper, faster, and more consistent.

Examples:

1. Undefined acronym detection.
2. Acronym used before definition.
3. Variable used before definition.
4. Citation key missing in `.bib`.
5. Reference label missing.
6. Figure referenced but not included.
7. Table referenced but not included.
8. Dataset mentioned only in experiments but not introduced.
9. Baseline appears in results but not method.
10. Metric appears in table but not explained.
11. Section is too short or too long.
12. Abstract missing problem/method/result/contribution.
13. Introduction missing research gap.
14. Conclusion introduces new major claims.
15. Claim has no citation or experiment support.

---

## 11. AI Review Engine

### 11.1 Purpose

The AI review engine should provide high-level writing and reviewer feedback that deterministic rules cannot fully capture. It should assess:

1. Argument flow.
2. Contribution clarity.
3. Novelty framing.
4. Top-tier venue readiness.
5. Reviewer risk.
6. Missing motivation.
7. Weak transitions.
8. Unclear method explanation.
9. Unsupported claims.
10. Overclaiming.
11. Inconsistent terminology.
12. Weak abstract.
13. Poor section balance.
14. Lack of experimental justification.
15. Methodological gaps.

### 11.2 Review Units

The system should not send the entire document on every change. It should review at different granularities:

1. Paragraph-level review.
2. Section-level review.
3. Cross-section review.
4. Whole-document review.
5. Venue-specific review.
6. Final pre-submission review.

### 11.3 Review Scheduling

The AI should be triggered by stable checkpoints, not by every keystroke.

Recommended triggers:

1. User manually clicks “Review section”.
2. User stops editing for a configurable delay.
3. A section hash changes significantly.
4. A new section is added.
5. A new variable/equation/dataset/baseline appears.
6. The document compiles successfully.
7. The user requests venue-specific review.
8. Before export/submission checklist.

### 11.4 No Continuous Streaming Requirement

The system should avoid continuous streaming for the first production version.

Instead, it should use:

1. Batched section analysis.
2. Cached summaries.
3. Structured JSON responses.
4. Deterministic post-processing.
5. Review versioning.
6. Feedback stability controls.

### 11.5 Feedback Stability

To prevent inconsistent feedback, each review should be tied to:

1. Model name.
2. Model version.
3. Prompt version.
4. Section hash.
5. Document summary hash.
6. Review profile.
7. Temperature setting.
8. Timestamp.
9. User action state.

For production, the default LLM temperature should be low, usually between 0.0 and 0.3, to improve consistency.

---

## 12. Context and Caching Strategy

### 12.1 Why Caching Is Essential

LLM review can become expensive and inconsistent if the full document is repeatedly sent to the model. The system should use a project memory cache.

### 12.2 Cached Objects

The system should cache:

1. Section summaries.
2. Contribution summary.
3. Problem statement.
4. Research gap.
5. Method summary.
6. Experiment summary.
7. Claim map.
8. Terminology map.
9. Variable map.
10. Citation map.
11. Previous feedback.
12. Resolved feedback.
13. Open reviewer risks.
14. Venue profile.
15. User writing preferences.

### 12.3 Cache Invalidation

Cache entries should be invalidated when:

1. Section hash changes.
2. Main file changes.
3. Bibliography changes.
4. Template changes.
5. Venue profile changes.
6. Model changes.
7. User manually requests refresh.
8. Compile result changes from failed to successful.

### 12.4 Feedback Versioning

Each feedback item should have:

1. Feedback ID.
2. Source file.
3. Source range.
4. Section ID.
5. Severity.
6. Category.
7. Message.
8. Suggested action.
9. Status.
10. Created timestamp.
11. Last validated timestamp.
12. Related document hash.

Feedback statuses:

1. Open.
2. Accepted.
3. Dismissed.
4. Resolved automatically.
5. Stale.
6. Needs recheck.

---

## 13. Review Categories

The AI reviewer should classify feedback into clear categories.

### 13.1 Flow and Coherence

Detects:

1. Abrupt paragraph transitions.
2. Weak logical sequence.
3. Missing bridge sentences.
4. Repeated ideas.
5. Unclear paragraph purpose.
6. Misplaced discussion.

### 13.2 Concept Introduction

Detects:

1. New concept introduced too late.
2. Variable introduced without definition.
3. Dataset introduced without context.
4. Baseline introduced only in results.
5. Metric introduced without explanation.
6. Abbreviation used before definition.

### 13.3 Research Contribution

Detects:

1. Unclear contribution.
2. Contribution not differentiated from prior work.
3. Overclaiming novelty.
4. Weak problem framing.
5. Missing research gap.
6. Claims not aligned with results.

### 13.4 Methodological Soundness

Detects:

1. Missing assumptions.
2. Unclear algorithm description.
3. Missing complexity discussion.
4. Missing ablation.
5. Weak baseline selection.
6. Poor metric justification.

### 13.5 Experimental Validation

Detects:

1. Results table not explained.
2. Dataset choice not justified.
3. Missing statistical reporting.
4. Missing comparison.
5. Unsupported performance claim.
6. Unclear train/test split.

### 13.6 Reviewer Risk

Detects issues likely to appear in peer review:

1. “This seems incremental.”
2. “The novelty is unclear.”
3. “The experiments are insufficient.”
4. “The baselines are weak.”
5. “The writing is hard to follow.”
6. “The method is underspecified.”
7. “The contribution does not match the venue.”

---

## 14. Venue-Specific Review Profiles

The application should support review profiles.

### 14.1 Example Profiles

Initial profiles:

1. Generic Academic Paper.
2. CVPR / ICCV / ECCV.
3. NeurIPS / ICML / ICLR.
4. ACL / EMNLP / NAACL.
5. SIGIR / CIKM / KDD / WWW.
6. CHI / CSCW.
7. FAccT / AIES.
8. IEEE Journal.
9. ACM Journal.
10. Thesis Chapter.
11. System Design Document.
12. Literature Review.

### 14.2 Profile Configuration

Each profile should define:

1. Expected paper structure.
2. Review criteria.
3. Common rejection reasons.
4. Required evidence level.
5. Preferred writing style.
6. Expected experiment depth.
7. Required ethical considerations.
8. Citation density expectations.
9. Limitations expectations.
10. Formatting constraints.

Example:

```yaml
profile_id: cikm-short-paper
name: CIKM Short Paper
paper_type: short_conference
expected_length_pages: 4
review_focus:
  - novelty
  - technical soundness
  - concise contribution
  - relevance to information and knowledge management
common_rejection_risks:
  - unclear novelty
  - too ambitious for short format
  - weak experimental validation
  - insufficient baselines
  - poor connection to CIKM scope
style_rules:
  - simple present tense
  - concise claims
  - avoid overclaiming
  - define contribution early
```

---

## 15. User Interface Requirements

### 15.1 Main Layout

The main interface should include:

1. Left project tree.
2. Central LaTeX editor.
3. Right PDF preview.
4. Bottom compile logs.
5. AI feedback panel.
6. Outline/navigation panel.
7. Git status panel.
8. Template/project settings panel.

### 15.2 AI Feedback Panel

The AI feedback panel should support:

1. Severity filters.
2. Category filters.
3. Section filters.
4. Open/resolved feedback.
5. Accept/dismiss actions.
6. Jump to source.
7. Suggested rewrite.
8. Reviewer-risk summary.
9. Whole-document score.
10. Venue-readiness checklist.

### 15.3 Inline Feedback

Inline comments should appear as:

1. Underlines.
2. Margin markers.
3. Hover popups.
4. Comment cards.
5. Quick-fix actions.

### 15.4 Review Dashboard

The review dashboard should display:

1. Document readiness score.
2. Section completeness.
3. Contribution clarity score.
4. Experiment strength score.
5. Flow/coherence score.
6. Citation support score.
7. Reviewer-risk list.
8. Submission checklist.

---

## 16. Project and File Management

### 16.1 Project Structure

A recommended default project structure:

```text
project-root/
  main.tex
  references.bib
  sections/
    01_introduction.tex
    02_related_work.tex
    03_method.tex
    04_experiments.tex
    05_results.tex
    06_discussion.tex
    07_conclusion.tex
  figures/
  tables/
  styles/
  build/
  .latexai/
    project.db
    review_cache/
    profiles/
    settings.json
```

### 16.2 Project Metadata

The `.latexai/settings.json` file should store:

```json
{
  "projectName": "My Research Paper",
  "mainFile": "main.tex",
  "compiler": "latexmk",
  "engine": "pdflatex",
  "bibEngine": "bibtex",
  "reviewProfile": "generic-academic-paper",
  "aiProvider": "ollama",
  "model": "llama3.1",
  "reviewMode": "checkpoint",
  "autoReview": true,
  "gitEnabled": true
}
```

---

## 17. Git and Version Control

### 17.1 Git Goals

Git support should be first-class. The system should support:

1. Initialize Git repository.
2. Clone repository.
3. Commit changes.
4. View file diffs.
5. Branch management.
6. Pull and push.
7. Conflict detection.
8. GitHub authentication.
9. Remote repository linking.
10. Commit AI review snapshots.

### 17.2 Collaboration Without Real-Time Editing

The initial collaboration model should be Git-based, not real-time. This avoids the complexity of Operational Transformation or CRDT-based collaborative editing.

Users can:

1. Work locally.
2. Commit changes.
3. Push to GitHub.
4. Pull changes from collaborators.
5. Resolve conflicts.
6. Review AI comments attached to document versions.

This model is suitable for academic writing because many research teams already use Git-style workflows for papers and code.

---

## 18. Storage and Sync Connectors

### 18.1 Initial Sync Strategy

The first version should support local folder storage and GitHub. Cloud storage connectors can be added after the core system is stable.

Recommended order:

1. Local folder.
2. GitHub.
3. Dropbox.
4. Google Drive.
5. iCloud Drive.
6. OneDrive.

### 18.2 Sync Risks

Cloud storage can create conflicts if multiple users edit the same files simultaneously. The system should detect:

1. External file changes.
2. Conflicting file versions.
3. Deleted files.
4. Renamed files.
5. Sync provider placeholders.
6. Partial downloads.

The system should warn users before overwriting externally changed files.

---

## 19. Ollama Integration

### 19.1 Local LLM Requirements

The app should detect whether Ollama is installed and running.

The system should support:

1. Ollama status check.
2. Available model listing.
3. Model selection.
4. Model download guidance.
5. Context-window detection.
6. Prompt testing.
7. Review latency monitoring.
8. Failure handling.

### 19.2 Ollama Request Pattern

The app should send structured prompts and expect structured JSON.

Example request structure:

```json
{
  "model": "llama3.1",
  "prompt": "Structured review prompt goes here",
  "stream": false,
  "options": {
    "temperature": 0.2,
    "num_ctx": 8192
  }
}
```

### 19.3 Failure Handling

The system should handle:

1. Ollama not installed.
2. Ollama not running.
3. Model not found.
4. Model too slow.
5. Context length exceeded.
6. Invalid JSON response.
7. Timeout.
8. Hardware memory limit.
9. Repeated failure.
10. User cancellation.

---

## 20. Prompt Engineering Strategy

### 20.1 Prompt Principles

Prompts should be:

1. Structured.
2. Versioned.
3. Role-specific.
4. Output-constrained.
5. Low-temperature.
6. Context-minimized.
7. Profile-aware.
8. Consistency-aware.

### 20.2 Example Section Review Prompt

```text
You are an expert academic reviewer for the selected venue profile.

Review the provided section in relation to:
1. The project summary.
2. The section purpose.
3. Previously introduced concepts.
4. The venue review criteria.
5. Existing unresolved feedback.

Return only valid JSON.

Assess:
- flow and coherence
- missing definitions
- concepts introduced too late
- unsupported claims
- contribution clarity
- reviewer risks
- specific actionable fixes

Do not rewrite the whole section unless explicitly requested.
Do not invent citations.
Do not claim missing evidence unless it is actually absent from the provided context.
```

### 20.3 Output Schema

```json
{
  "section_id": "introduction",
  "overall_assessment": "The section motivates the problem but does not clearly separate the gap from the contribution.",
  "feedback": [
    {
      "severity": "high",
      "category": "contribution_clarity",
      "source_range": {
        "file": "sections/01_introduction.tex",
        "start_line": 42,
        "end_line": 48
      },
      "message": "The claimed contribution is introduced before the limitation of prior work is clearly established.",
      "suggested_action": "Move the prior-work limitation before the contribution paragraph and state the gap explicitly.",
      "reviewer_risk": "A reviewer may find the novelty unclear."
    }
  ],
  "score": {
    "flow": 7,
    "clarity": 6,
    "venue_readiness": 5
  }
}
```

---

## 21. Privacy and Security

### 21.1 Privacy Principles

The product should follow privacy-by-default principles.

1. Files stay local unless the user enables sync.
2. Ollama-based review runs locally.
3. No document content is sent to external APIs by default.
4. Users must explicitly enable external AI providers.
5. Project metadata should be stored locally.
6. API keys should be stored securely using OS keychain services.
7. Sensitive files should not be uploaded automatically.
8. Users should be able to delete AI caches.

### 21.2 Security Requirements

The system should implement:

1. Secure local storage.
2. OS keychain integration.
3. Safe Git credential handling.
4. Sandboxed compilation where feasible.
5. File path traversal protection.
6. Template validation.
7. Permission checks for external folders.
8. Clear audit log for external AI calls.

---

## 22. Production Roadmap

## Phase 1 — Core Local LaTeX Editor

### Goal

Build a reliable local-first LaTeX editor with project management and compilation.

### Deliverables

1. Desktop application shell.
2. Project creation/opening.
3. Project file tree.
4. Monaco or CodeMirror editor.
5. PDF preview.
6. Compile button.
7. latexmk integration.
8. Error log parser.
9. Settings panel.
10. Local project metadata.

### Acceptance Criteria

1. User can create a LaTeX project.
2. User can edit `.tex` files.
3. User can compile to PDF.
4. User can view compilation errors.
5. User can preview the PDF.
6. Project can be closed and reopened without data loss.

---

## Phase 2 — Template Library

### Goal

Add Overleaf-like template project creation.

### Deliverables

1. Built-in template gallery.
2. Template metadata schema.
3. Template validation.
4. Template preview with metadata, readiness badges, tags, and starter source.
5. Template import from ZIP with safe extraction and rollback.
6. Template import from public GitHub repositories through the safe ZIP importer.
7. User template saving with safe text snapshots, local manifests, and offline reuse from the template picker.
8. Template category filters with accessible counted chips for article, conference, journal, and thesis discovery.
9. Official venue/publisher source provenance for ranked venue templates.
10. Offline official-template cache download with SHA-256 verification.
11. Cache readiness filters and stale/missing/source-only status in the template picker.

### Acceptance Criteria

1. User can create a project from a template.
2. Template compiles successfully after creation.
3. User can import a custom template.
4. Invalid templates are rejected with clear messages.
5. Official-template downloads are cacheable offline only when redistribution and direct package access allow it.
6. Stale or unsafe cached packages are not copied into new projects.

### Status

Complete as of 2026-05-19. The implementation includes service, component, app, smoke, real-TeX, cache dry-run, and production-build verification for built-in templates, CORE/ICORE venue templates, official cache handling, safe ZIP imports, GitHub imports, user-saved templates, template previews, category filters, and cache-readiness filters.

---

## Phase 3 — Document Parser and Index

### Goal

Create the internal document intelligence layer.

### Deliverables

1. LaTeX section parser.
2. Citation parser.
3. Equation parser.
4. Label/reference parser.
5. Figure/table parser.
6. Variable and acronym extraction.
7. Section hash tracking.
8. SQLite metadata database.
9. Project outline panel.
10. Deterministic diagnostics.

### Acceptance Criteria

1. The system detects sections and subsections.
2. The system identifies citations and bibliography keys.
3. The system detects undefined labels.
4. The system detects acronyms used before definition.
5. The index updates after file edits.

### Status

Complete as of 2026-05-19. The implementation extracts sections, citations, bibliography entries, labels, references, equations, figures, tables, acronyms, variables, and section content hashes; persists the normalized index to a local SQLite database under `.latexai/`; powers the project outline and deterministic diagnostics; and includes focused parser, UI, smoke, production-build, and real-template verification.

---

## Phase 4 — Ollama AI Review MVP

### Goal

Integrate local LLM review using Ollama.

### Deliverables

1. Ollama connection manager.
2. Model selection UI.
3. Section review command.
4. Structured prompt system.
5. JSON response parser.
6. Feedback panel.
7. Feedback source linking.
8. Review cache.
9. Review status tracking.
10. Manual refresh.

### Acceptance Criteria

1. User can select an Ollama model.
2. User can review a section.
3. AI feedback appears in the feedback panel.
4. Feedback links to source lines.
5. Cached feedback is reused when the section has not changed.
6. Invalid AI responses are handled safely.

### Status

Complete as of 2026-05-19. The implementation includes runtime Ollama URL/model settings, local Ollama health/model discovery, section-scoped chat review, structured supervisor prompts, schema-validated JSON responses, source-linked approval-only suggested edits, manual review refresh through chat prompts, durable unchanged-section review caching under `.latexai/review-cache/`, visible cache status, invalid-response handling, and focused/full production verification.

---

## Phase 5 — Reviewer Profiles

### Goal

Add top-tier conference and journal review modes.

### Deliverables

1. Generic academic review profile.
2. CVPR profile.
3. NeurIPS/ICML profile.
4. ACL profile.
5. CIKM/SIGIR/KDD profile.
6. IEEE journal profile.
7. ACM journal profile.
8. Thesis profile.
9. Profile selection UI.
10. Profile-specific checklist.

### Acceptance Criteria

1. User can select a review profile.
2. Feedback changes according to venue expectations.
3. Reviewer-risk categories are profile-specific.
4. Profile configuration is editable.

### Status

Complete as of 2026-05-19. The implementation includes a typed reviewer-profile catalog for generic academic, CVPR/ICCV/ECCV, NeurIPS/ICML/ICLR, ACL/EMNLP/NAACL, CIKM/SIGIR/KDD/WWW-style information venues, IEEE journal, ACM journal, and thesis review; profile-specific structures, criteria, rejection risks, evidence expectations, ethics/citation/limitation expectations, and checklists; chat-side profile selection; an editable checklist field; profile-aware supervisor prompts; profile-aware review-cache keys; visible profile metadata in successful review results; and focused production regression coverage.

---

## Phase 6 — Git Integration

### Goal

Support Git-based project versioning and collaboration.

### Deliverables

1. Git status panel.
2. Commit UI.
3. Branch UI.
4. Diff viewer.
5. GitHub remote support.
6. Pull/push support.
7. Conflict detection.
8. AI feedback snapshot per commit.
9. Project history timeline.
10. Restore previous version.

### Acceptance Criteria

1. User can initialize Git.
2. User can commit changes.
3. User can view diffs.
4. User can connect to GitHub.
5. User can pull and push.
6. Merge conflicts are detected and displayed.

### Status

Complete as of 2026-05-19. The implementation includes a native Git CLI main-process service with bounded structured command execution, typed IPC/preload channels, Git availability and repository status checks, repository initialization, changed-file status and conflict detection, full/file diff preview, commit-all workflow with `.latexai/git-snapshots/` AI review snapshots, branch creation/checkout, GitHub `origin` remote validation and connection, fast-forward-only pull, push with upstream tracking, recent history timeline, active-file/project restore from commit, Git toolbar entry, Git panel UI, and focused/full production verification.

---

## Phase 7 — Advanced AI Review

### Goal

Move from section review to project-level writing intelligence.

### Deliverables

1. Whole-document review.
2. Abstract-introduction alignment check.
3. Contribution-experiment alignment check.
4. Claim-evidence map.
5. Table/figure narrative check.
6. Related-work gap check.
7. Reviewer simulation.
8. Submission readiness report.
9. Revision plan generator.
10. AI-assisted rewrite suggestions.

### Acceptance Criteria

1. User can run full paper review.
2. The system produces a structured reviewer-risk report.
3. Claims are linked to evidence or flagged as unsupported.
4. The system identifies section-level inconsistency.
5. The review report can be exported.

### Status

Complete as of 2026-05-19. The implementation includes a schema-validated advanced-review contract, deterministic whole-paper review service, project-knowledge evidence retrieval, abstract/introduction alignment, contribution/experiment coverage, claim-evidence mapping, table/figure narrative checks, related-work gap checks, reviewer-risk simulation, submission readiness scoring, revision-plan and rewrite-target generation, Markdown report export, chat-panel report rendering, app/preload/IPC wiring, and focused/full production verification.

---

## Phase 8 — Sync and Collaboration

### Goal

Add optional external storage and collaboration workflows.

### Deliverables

1. GitHub-first collaboration.
2. Dropbox connector.
3. Google Drive connector.
4. iCloud folder support.
5. External change detection.
6. Conflict warning.
7. Project lock indicator.
8. File recovery system.
9. Sync status panel.
10. Collaboration documentation.

### Acceptance Criteria

1. User can place projects in synced folders.
2. External changes are detected.
3. Conflicts are not silently overwritten.
4. GitHub collaboration works reliably.

### Status

Complete as of 2026-05-19. The implementation includes a schema-validated sync/collaboration contract, provider detection for Dropbox, Google Drive, iCloud Drive, OneDrive, Git/GitHub, and local folders, active-file external-change detection, project-tree change signals, project lock heartbeat with foreign/stale lock handling, stale-save recovery snapshots under `.latexai/recovery/`, sync status panel UI, toolbar access, GitHub-first collaboration guidance, typed IPC/preload wiring, background renderer polling, collaboration documentation, and focused/full production verification.

---

## Phase 9 — Release Readiness and Local Privacy

### Goal

Make local project metadata auditable, exportable, and safely clearable before packaging and wider testing.

### Deliverables

1. Local `.latexai/` data inventory.
2. Metadata-only privacy manifest export.
3. Generated-cache cleanup.
4. Recovery snapshot cleanup.
5. Cleanup confirmation flow.
6. Privacy status panel.
7. IPC/preload schema validation for privacy actions.
8. Regression coverage for local data deletion and export.
9. Documentation for local storage behavior.

### Acceptance Criteria

1. User can inspect what local project metadata exists.
2. User can export a manifest without leaking manuscript content.
3. User can clear generated caches without deleting settings, reports, or Git snapshots.
4. Destructive cleanup requires explicit confirmation.
5. Full production verification passes.

### Status

Complete as of 2026-05-19. The implementation includes a schema-validated local privacy contract, main-process `.latexai/` artifact inventory, metadata-only manifest export under `.latexai/privacy/`, confirmed cleanup for document index files, review cache, project lock, and recovery snapshots, preserved settings/reports/Git snapshots/privacy manifests, privacy toolbar access, privacy panel UI, typed IPC/preload wiring, regression coverage for export and cleanup safety, and focused/full production verification.

---

## Phase 10 — Packaging and Release Audit

### Goal

Make local desktop packaging reproducible, auditable, and safe to hand to testers without accidentally shipping source-only project files or private/generated data.

### Deliverables

1. Electron Builder packaging configuration.
2. Product metadata for the packaged desktop app.
3. Local package-directory command for repeatable package smoke testing.
4. Distribution command for macOS, Windows, and Linux targets.
5. ASAR packaging for production application files.
6. Release audit script for package metadata, build outputs, shipped-file boundaries, and ASAR presence.
7. Regression coverage for release configuration.
8. Generated release artifact ignore rules.
9. Documentation for packaging commands and remaining distribution caveats.

### Acceptance Criteria

1. `pnpm package:dir` builds a local Electron package successfully.
2. Release output uses `out/**` and `package.json` as the shipped file boundary.
3. Packaged output includes `app.asar`.
4. Source-only and private/generated directories such as `docs/`, `tests/`, `.latexai/`, `template-cache/`, and app source folders are not shipped.
5. `pnpm release:audit` writes an audit report and fails on unsafe release contents.
6. Full production verification passes.

### Status

Complete as of 2026-05-19. The implementation includes Electron Builder configuration for local package directories and macOS/Windows/Linux distribution targets, product metadata, ASAR packaging, `package:dir`, `dist`, and `release:audit` scripts, generated release artifact ignore rules, release configuration regression coverage, and a release audit that verifies package metadata, production build outputs, shipped-file boundaries, and ASAR presence. The initial macOS package was an unsigned local build and used the default Electron icon; branded release assets and package identity are handled in Phase 11, while code signing and notarization remain distribution-polish work before public installer release.

---

## Phase 11 — Distribution Identity

### Goal

Replace default desktop packaging identity with reproducible ScholarTeX release assets and make the package audit enforce branded icons and signing-readiness metadata.

### Deliverables

1. Deterministic release icon generator.
2. Branded PNG icon sizes for packaging and inspection.
3. macOS `.icns` release icon.
4. Windows `.ico` release icon.
5. Linux package icon configuration.
6. Electron Builder icon wiring for macOS, Windows, and Linux.
7. Release audit coverage for required icon assets and package icon configuration.
8. Regression coverage for generated release assets.
9. Documentation for release identity and remaining signing/notarization work.

### Acceptance Criteria

1. `pnpm release:assets` generates all required icon assets.
2. macOS packaging uses `build/icon.icns`.
3. Windows packaging uses `build/icon.ico`.
4. Linux packaging uses `build/icons/512x512.png`.
5. `pnpm package:dir` includes `icon.icns` in the macOS app bundle.
6. Electron Builder no longer falls back to the default Electron icon.
7. Full production verification passes.

### Status

Complete as of 2026-05-19. The implementation includes a deterministic ScholarTeX icon generator, generated PNG/icon/ICO/ICNS release assets, Electron Builder icon wiring for macOS/Windows/Linux, release audit enforcement for icon assets and signing-readiness metadata, regression coverage for release asset signatures and package icon configuration, documentation updates, and package-directory verification. The current macOS package remains intentionally unsigned for local tester builds; code signing and notarization are still required before public installer distribution.

---

## Phase 12 — Signing and Notarization Readiness

### Goal

Prepare the release pipeline for credentialed signed distribution while keeping local QA packaging reproducible and unsigned by default.

### Deliverables

1. Release channel metadata for stable, beta, and local builds.
2. Artifact naming policy with version, OS, architecture, and release channel.
3. macOS hardened-runtime entitlements file.
4. Electron Builder entitlements and Gatekeeper assessment configuration.
5. Signing and notarization environment contract.
6. Release readiness report for local unsigned and credentialed signed states.
7. Signed distribution command path that removes the local unsigned identity override.
8. Release audit coverage for entitlements, artifact naming, channel-aware scripts, and readiness checks.
9. Regression coverage for release readiness configuration.

### Acceptance Criteria

1. `release.config.json` defines stable, beta, and local release channels.
2. Package artifact names include version, OS, architecture, and channel placeholders.
3. macOS packaging uses `build/entitlements.mac.plist` for app and inherited entitlements.
4. `pnpm release:readiness` writes a readiness report without requiring secrets.
5. `pnpm dist:signed` is blocked by readiness checks until signing and notarization credentials are present.
6. Signed distribution runs through a temporary config that does not use the local `identity: null` override.
7. Full production verification passes.

### Status

Complete as of 2026-05-19. The implementation includes release channel metadata, channel-aware artifact naming, macOS hardened-runtime entitlements, Electron Builder entitlement/Gatekeeper configuration, a release readiness script with unsigned-local and signed-distribution states, a credential-gated `dist:signed` path that builds from a temporary signed config, release audit enforcement for signing-readiness metadata, regression coverage, and package-directory verification. The current workstation reports `ready_for_unsigned_local_distribution`; public macOS distribution still requires external Apple signing and notarization credentials.

---

## 23. MVP Scope

The MVP should include only what is needed to prove the product.

### In Scope

1. Desktop app.
2. Local project editing.
3. PDF compilation.
4. Template creation.
5. Document parser.
6. Deterministic checks.
7. Ollama section review.
8. Feedback panel.
9. Review cache.
10. Basic Git support.

### Out of Scope for MVP

1. Real-time multi-user editing.
2. Full CRDT collaboration.
3. Paid template marketplace.
4. Cloud-hosted compilation.
5. Mobile app.
6. Browser-only version.
7. Automatic citation verification.
8. Full reviewer simulation.
9. Enterprise admin console.
10. Multi-provider AI billing.

---

## 24. Major Technical Challenges

### 24.1 LaTeX Parsing Is Hard

LaTeX is flexible and macro-heavy. The parser must handle common structures without pretending to fully understand every possible macro. The product should combine best-effort parsing with compiler-derived diagnostics.

### 24.2 Compilation Environments Vary

Different users may have TeX Live, MiKTeX, MacTeX, or no LaTeX distribution installed. The system needs strong onboarding and clear setup validation.

### 24.3 LLM Feedback Can Be Inconsistent

The solution is to use low-temperature prompts, structured output, cached context, versioned prompts, and checkpoint-based review.

### 24.4 Long Documents Exceed Context Limits

The solution is section summarization, claim maps, cached project memory, and retrieval-based context construction.

### 24.5 AI Should Not Invent Citations

The AI reviewer should be explicitly prevented from inventing references. Citation checking should use the bibliography file and optional future external verification.

### 24.6 Collaboration Can Cause Conflicts

The first production version should use Git-based collaboration rather than real-time co-editing.

### 24.7 User Trust Is Critical

Every AI suggestion should be explainable, dismissible, and linked to document evidence.

---

## 25. Data Model Summary

### 25.1 Core Tables

The local SQLite database should include:

1. projects.
2. files.
3. sections.
4. citations.
5. labels.
6. figures.
7. tables.
8. equations.
9. variables.
10. acronyms.
11. claims.
12. feedback_items.
13. review_runs.
14. ai_models.
15. review_profiles.
16. git_snapshots.
17. settings.

### 25.2 Feedback Table Fields

```sql
CREATE TABLE feedback_items (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  section_id TEXT,
  start_line INTEGER,
  end_line INTEGER,
  severity TEXT NOT NULL,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  suggested_action TEXT,
  reviewer_risk TEXT,
  status TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  review_run_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

---

## 26. API Design Summary

### 26.1 Internal Service APIs

The application should expose internal service methods such as:

```ts
ProjectService.openProject(path: string): Promise<Project>
ProjectService.createFromTemplate(templateId: string, path: string): Promise<Project>
CompileService.compile(projectId: string): Promise<CompileResult>
ParserService.reindex(projectId: string): Promise<DocumentIndex>
ReviewService.reviewSection(projectId: string, sectionId: string): Promise<ReviewResult>
ReviewService.reviewDocument(projectId: string): Promise<ReviewResult>
GitService.commit(projectId: string, message: string): Promise<GitCommit>
TemplateService.importTemplate(path: string): Promise<Template>
```

### 26.2 AI Provider Interface

```ts
interface AIProvider {
  id: string;
  name: string;
  listModels(): Promise<AIModel[]>;
  generate(request: AIRequest): Promise<AIResponse>;
  healthCheck(): Promise<ProviderStatus>;
}
```

This allows Ollama to be the first provider without locking the product into Ollama forever.

---

## 27. Quality Assurance Plan

### 27.1 Unit Tests

Test:

1. Template validation.
2. LaTeX parsing.
3. Citation extraction.
4. Acronym detection.
5. Variable detection.
6. Compile log parsing.
7. Feedback cache invalidation.
8. JSON response parsing.
9. Git status handling.
10. Settings persistence.

### 27.2 Integration Tests

Test:

1. Create project from template.
2. Edit and compile project.
3. Add citation and reindex.
4. Run Ollama review.
5. Store and reload feedback.
6. Commit changes to Git.
7. Reopen project.
8. Recover from failed compilation.

### 27.3 End-to-End Tests

Test user journeys:

1. New user creates a conference paper from template.
2. User writes introduction and receives flow feedback.
3. User compiles and fixes LaTeX errors.
4. User runs venue-specific review.
5. User commits project to GitHub.
6. User exports PDF and review report.

---

## 28. Monetization Possibilities

The first product can be local-first and free or open-core. Later monetization could include:

1. Premium reviewer profiles.
2. Advanced AI orchestration.
3. Team collaboration.
4. Institutional deployment.
5. Cloud backup.
6. Private template libraries.
7. Supervisor review workflows.
8. Enterprise compliance features.
9. API provider management.
10. Hosted collaboration server.

---

## 29. Recommended Initial Development Sequence

The practical build order should be:

1. Build the desktop shell.
2. Add file tree and editor.
3. Add local project open/save.
4. Add LaTeX compile with latexmk.
5. Add PDF preview.
6. Add compile log parsing.
7. Add template creation.
8. Add document parser.
9. Add local deterministic diagnostics.
10. Add Ollama provider.
11. Add section review.
12. Add feedback panel.
13. Add review cache.
14. Add Git status and commits.
15. Add venue profile system.

---

## 30. Initial Product Name Ideas

Possible product names:

1. TeXPilot.
2. LaTeX Studio AI.
3. ScholarTeX.
4. ReviewTeX.
5. DraftPilot.
6. PaperForge.
7. TeXForge.
8. ManuscriptOS.
9. PaperPilot.
10. LocalLeaf.

The most directly positioned names are **ScholarTeX**, **PaperForge**, and **ReviewTeX**.

---

## 31. Immediate Next Document Sections to Complete

The current document gives the summary and implementation outline. The next detailed documents should be produced in this order:

1. Full Product Requirements Document.
2. Technical Architecture Document.
3. Database Schema Specification.
4. AI Review Engine Specification.
5. Ollama Integration Specification.
6. LaTeX Parser Specification.
7. Template System Specification.
8. Git and Sync Specification.
9. UI/UX Wireframe Specification.
10. MVP Sprint Plan.
11. Testing and QA Plan.
12. Security and Privacy Plan.

---

## 32. Final Build Recommendation

This product is technically feasible. The best first version should not attempt to replicate all of Overleaf plus real-time collaboration plus AI review at once. The correct strategy is to build a reliable local LaTeX editor first, add template and compile support, then add document intelligence and Ollama-based review.

The AI feature should be designed as a structured reviewer system, not a chatbot bolted onto an editor. The system should understand the project structure, track definitions and claims, cache section summaries, and only ask the LLM to perform targeted reviews when the document state is stable.

The first production milestone should be:

> A local desktop LaTeX editor that can create projects from templates, compile them reliably, parse document structure, and provide Ollama-powered section-level academic feedback with cached, source-linked comments.

That milestone is strong enough to demonstrate the core product and different enough from Overleaf to justify further development.
