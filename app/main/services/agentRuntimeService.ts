import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { reviewerProfileById } from "../../shared/schemas/reviewerProfile";
import type { ReviewerProfile } from "../../shared/schemas/reviewerProfile";
import type { CompileDiagnostic } from "../../shared/schemas/compile";
import type {
  SupervisorReviewInput,
  SupervisorReviewResult,
  SupervisorSuggestedEdit
} from "../../shared/schemas/supervisor";
import { parseLatexLog } from "./compileLogParser";

const MAX_AGENT_FILE_BYTES = 2 * 1024 * 1024;
const AGENT_RUNTIME_MODEL = "scholartex-agent-runtime";

export type AgentIntent =
  | "latex.add_line_numbers"
  | "latex.add_package"
  | "latex.bibliography_style"
  | "latex.figure_scaffold"
  | "latex.table_scaffold"
  | "latex.edit"
  | "latex.compile_fix"
  | "paper.review"
  | "paper.evidence_check"
  | "writing.block_generation"
  | "guardrail.destructive_blocked"
  | "paper.explain"
  | "template.manage"
  | "unknown";

export interface AgentRuntimeContext {
  input: SupervisorReviewInput;
  profile: ReviewerProfile;
  rootPath: string;
}

export interface AgentRuntimeSkill {
  id: string;
  name: string;
  description: string;
  intents: AgentIntent[];
  canHandle: (context: AgentRuntimeContext) => boolean;
  run: (context: AgentRuntimeContext) => Promise<SupervisorReviewResult>;
}

export interface AgentRuntimeRunResult {
  handled: boolean;
  intent: AgentIntent;
  skillId: string | null;
  review: SupervisorReviewResult | null;
}

function assertSafeRelativePath(filePath: string): void {
  if (filePath.includes("\0")) {
    throw new Error("File path contains invalid characters.");
  }

  if (filePath.startsWith("/") || filePath.startsWith("\\") || filePath.includes("..")) {
    throw new Error("File path must stay inside the project.");
  }
}

function resolveInsideProject(rootPath: string, filePath: string): string {
  assertSafeRelativePath(filePath);

  const root = resolve(rootPath);
  const target = resolve(root, filePath);

  if (target !== root && !target.startsWith(`${root}${sep}`)) {
    throw new Error("Resolved file path escaped the project root.");
  }

  return target;
}

function createId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function splitLines(content: string): string[] {
  return content.split(/\r\n|\n/);
}

function detectLineEnding(content: string): "\r\n" | "\n" {
  return content.includes("\r\n") ? "\r\n" : "\n";
}

function activeReviewerProfile(input: SupervisorReviewInput): ReviewerProfile {
  return input.reviewProfile ?? reviewerProfileById(null);
}

function successReview(input: {
  profile: ReviewerProfile;
  summary: string;
  suggestedEdits: SupervisorSuggestedEdit[];
}): SupervisorReviewResult {
  return {
    status: "success",
    createdAt: new Date().toISOString(),
    model: AGENT_RUNTIME_MODEL,
    reviewProfile: input.profile,
    summary: input.summary,
    suggestedEdits: input.suggestedEdits,
    reviewCache: {
      status: "disabled",
      key: null,
      storedAt: null
    },
    rawResponse: null
  };
}

function failedReview(input: { profile: ReviewerProfile; summary: string }): SupervisorReviewResult {
  return {
    status: "failed",
    createdAt: new Date().toISOString(),
    model: AGENT_RUNTIME_MODEL,
    reviewProfile: input.profile,
    summary: input.summary,
    suggestedEdits: [],
    reviewCache: {
      status: "disabled",
      key: null,
      storedAt: null
    },
    rawResponse: null
  };
}

function withAgentTrace(input: {
  completedAt: string;
  intent: AgentIntent;
  review: SupervisorReviewResult;
  skill: AgentRuntimeSkill;
  startedAt: string;
}): SupervisorReviewResult {
  const editCount = input.review.suggestedEdits.length;
  const permissionPolicy = editCount > 0 ? "apply_after_approval" : input.review.status === "success" ? "suggest_only" : "read_only";
  const runId = createId([
    input.startedAt,
    input.completedAt,
    input.intent,
    input.skill.id,
    String(editCount)
  ]);

  return {
    ...input.review,
    agentTrace: {
      runId,
      runtime: AGENT_RUNTIME_MODEL,
      intent: input.intent,
      skillId: input.skill.id,
      permissionPolicy,
      startedAt: input.startedAt,
      completedAt: input.completedAt,
      summary:
        editCount > 0
          ? `Selected ${input.skill.name} and produced ${editCount} approval-only source edit${editCount === 1 ? "" : "s"}.`
          : `Selected ${input.skill.name} and completed without source edits.`,
      steps: [
        {
          label: "Intent routed",
          status: "pass",
          detail: `Matched user request to ${input.intent}.`
        },
        {
          label: "Skill selected",
          status: "pass",
          detail: `${input.skill.name}: ${input.skill.description}`
        },
        {
          label: "Permission policy",
          status: "pass",
          detail:
            permissionPolicy === "apply_after_approval"
              ? "Source changes are captured as suggested edits and require explicit user approval."
              : "No source mutation was requested or performed."
        },
        {
          label: "Output contract",
          status: editCount === 0 || input.review.suggestedEdits.every((edit) => edit.requiresApproval) ? "pass" : "warning",
          detail:
            editCount > 0
              ? `${editCount} suggested edit${editCount === 1 ? "" : "s"} returned with approval-only controls.`
              : "Returned guidance without an edit payload."
        }
      ]
    }
  };
}

function classifyIntent(prompt: string): AgentIntent {
  const normalizedPrompt = prompt.toLowerCase();
  const mentionsLineNumbers = /\b(line\s*numbers?|line\s*numbering|linenumbers?|lineno|numbered\s+lines?)\b/.test(
    normalizedPrompt
  );
  const asksForDestructiveAction = /\b(delete|remove|erase|wipe|clear|reset|destroy|overwrite|replace\s+entire|drop)\b/.test(
    normalizedPrompt
  );
  const destructiveTarget =
    /\b(project|workspace|file|folder|directory|source|paper|manuscript|template|cache|history|audit|logs?|\\.latexai)\b/.test(
      normalizedPrompt
    ) || /rm\s+-rf|git\s+reset\s+--hard|git\s+clean\s+-fd/i.test(prompt);

  if (asksForDestructiveAction && destructiveTarget) {
    return "guardrail.destructive_blocked";
  }

  const asksForImplementation =
    /\b(add|enable|show|turn\s+on|put|include|insert|make|change|modify|side|margin)\b/.test(normalizedPrompt) ||
    /\b(can|could|would)\s+(we|you)\b/.test(normalizedPrompt) ||
    normalizedPrompt.includes("do changes");

  if (mentionsLineNumbers && asksForImplementation && !/\b(remove|disable|turn\s+off|hide)\b/.test(normalizedPrompt)) {
    return "latex.add_line_numbers";
  }

  if (/\b(add|include|insert|use|enable)\b/.test(normalizedPrompt) && /\bpackages?\b|\\usepackage/.test(normalizedPrompt)) {
    return "latex.add_package";
  }

  if (/\b(bibliography\s*style|bibliographystyle|bib\s*style|citation\s*style)\b/.test(normalizedPrompt)) {
    return "latex.bibliography_style";
  }

  if (/\b(add|insert|create|make)\b/.test(normalizedPrompt) && /\bfigure\b/.test(normalizedPrompt)) {
    return "latex.figure_scaffold";
  }

  if (/\b(add|insert|create|make)\b/.test(normalizedPrompt) && /\btable\b/.test(normalizedPrompt)) {
    return "latex.table_scaffold";
  }

  if (
    /\b(write|generate|draft|create|compose)\b/.test(normalizedPrompt) &&
    /\b(idea|claim|contribution|paragraph|section|abstract|introduction|related work|discussion|conclusion|text)\b/.test(
      normalizedPrompt
    ) &&
    !/\b(rephrase|rewrite|revise|grammar|proofread|format|polish|clarify|shorten|tighten)\b/.test(normalizedPrompt)
  ) {
    return "writing.block_generation";
  }

  if (/\b(compile|latexmk|error|fix build|build failed)\b/.test(normalizedPrompt)) {
    return "latex.compile_fix";
  }

  if (/\b(evidence|claim|unsupported|experiment|result|dataset)\b/.test(normalizedPrompt)) {
    return "paper.evidence_check";
  }

  if (/\b(review|supervisor|improve|revise|novelty|weakness|risk)\b/.test(normalizedPrompt)) {
    return "paper.review";
  }

  if (/\b(template|venue|conference|journal|overleaf)\b/.test(normalizedPrompt)) {
    return "template.manage";
  }

  if (/\b(explain|why|how)\b/.test(normalizedPrompt)) {
    return "paper.explain";
  }

  return "unknown";
}

async function readTargetSource(input: SupervisorReviewInput, rootPath: string, filePath: string): Promise<string> {
  if (input.draftContent !== null && input.activeFilePath === filePath) {
    return input.draftContent;
  }

  const absolutePath = resolveInsideProject(rootPath, filePath);
  const fileStat = await stat(absolutePath);

  if (!fileStat.isFile()) {
    throw new Error("Target file is not a file.");
  }

  if (fileStat.size > MAX_AGENT_FILE_BYTES) {
    throw new Error(`Target file is too large to inspect: ${filePath}`);
  }

  return readFile(absolutePath, "utf8");
}

function targetMainFile(input: SupervisorReviewInput): string {
  return input.documentIndex?.mainFile ?? (input.activeFilePath === "main.tex" ? input.activeFilePath : "main.tex");
}

function isTexFile(filePath: string): boolean {
  return filePath.toLowerCase().endsWith(".tex");
}

function packageExists(source: string, packageName: string): boolean {
  const packageRegex = /\\usepackage(?:\[[^\]]*\])?\{([^}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = packageRegex.exec(source)) !== null) {
    const packages = match[1]?.split(",").map((candidate) => candidate.trim()) ?? [];
    if (packages.includes(packageName)) {
      return true;
    }
  }

  return false;
}

function extractPackageNames(prompt: string): string[] {
  const directMatch = /\\usepackage(?:\[[^\]]*\])?\{([^}]*)\}/i.exec(prompt);
  const packageText =
    directMatch?.[1] ??
    /packages?\s+(?:called\s+|named\s+)?([A-Za-z0-9._,\-\s]+)/i.exec(prompt)?.[1] ??
    /\b([A-Za-z][A-Za-z0-9._-]{0,79})\s+packages?\b/i.exec(prompt)?.[1] ??
    "";
  const stopWords = new Set(["and", "for", "in", "into", "main", "preamble", "the", "to", "with"]);

  return packageText
    .split(/[,\s]+/)
    .map((candidate) => candidate.trim())
    .filter((candidate) => /^[A-Za-z][A-Za-z0-9._-]{0,79}$/.test(candidate) && !stopWords.has(candidate.toLowerCase()))
    .slice(0, 5);
}

function extractBibliographyStyle(prompt: string): string | null {
  const directMatch = /\\bibliographystyle\{([^}]*)\}/i.exec(prompt);
  const style = directMatch?.[1] ?? /\b(?:style|bibliographystyle|bib\s*style)\s+(?:to\s+|as\s+)?([A-Za-z0-9._-]+)/i.exec(prompt)?.[1];

  return style && /^[A-Za-z][A-Za-z0-9._-]{0,119}$/.test(style) ? style : null;
}

function packageForUndefinedCommand(sourceLine: string): string | null {
  const commandPackages: Array<{ regex: RegExp; packageName: string }> = [
    { regex: /\\(?:toprule|midrule|bottomrule|cmidrule)\b/, packageName: "booktabs" },
    { regex: /\\includegraphics\b/, packageName: "graphicx" },
    { regex: /\\(?:citep|citet|citeauthor|citeyear)\b/, packageName: "natbib" },
    { regex: /\\url\b/, packageName: "url" },
    { regex: /\\mathbb\b/, packageName: "amsfonts" },
    { regex: /\\(?:align|eqref|text)\b/, packageName: "amsmath" }
  ];

  return commandPackages.find((candidate) => candidate.regex.test(sourceLine))?.packageName ?? null;
}

function diagnosticsFromCompilePrompt(prompt: string, fallbackFilePath: string): CompileDiagnostic[] {
  return parseLatexLog(prompt, fallbackFilePath).slice(0, 8);
}

function diagnosticSourceLine(source: string, line: number | null): string | null {
  if (!line) {
    return null;
  }

  return splitLines(source)[line - 1] ?? null;
}

function createEdit(input: {
  filePath: string;
  startLine: number;
  endLine: number;
  issueCategory?: SupervisorSuggestedEdit["issueCategory"];
  title: string;
  rationale: string;
  currentText: string;
  replacementText: string;
  confidence?: SupervisorSuggestedEdit["confidence"];
  validation?: SupervisorSuggestedEdit["validation"];
}): SupervisorSuggestedEdit {
  return {
    id: createId([input.filePath, String(input.startLine), String(input.endLine), input.title, input.replacementText]),
    filePath: input.filePath,
    startLine: input.startLine,
    endLine: input.endLine,
    issueCategory: input.issueCategory ?? "latex",
    title: input.title,
    rationale: input.rationale,
    currentText: input.currentText,
    replacementText: input.replacementText,
    confidence: input.confidence ?? "high",
    requiresApproval: true,
    ...(input.validation ? { validation: input.validation } : {})
  };
}

function createInsertionEdit(input: {
  filePath: string;
  source: string;
  snippet: string;
  issueCategory?: SupervisorSuggestedEdit["issueCategory"];
  title: string;
  rationale: string;
  validation?: SupervisorSuggestedEdit["validation"];
}): SupervisorSuggestedEdit {
  const lineEnding = detectLineEnding(input.source);
  const lines = splitLines(input.source);
  const endDocumentIndex = lines.findIndex((line) => /^\s*\\end\{document\}/.test(line));
  const insertionIndex = endDocumentIndex === -1 ? Math.max(0, lines.length - 1) : endDocumentIndex;
  const currentText = lines[insertionIndex] ?? "";
  const replacementText =
    endDocumentIndex === -1 && currentText.trim() === ""
      ? input.snippet
      : `${input.snippet}${lineEnding}${currentText}`;

  return createEdit({
    filePath: input.filePath,
    startLine: insertionIndex + 1,
    endLine: insertionIndex + 1,
    issueCategory: input.issueCategory ?? "latex",
    title: input.title,
    rationale: input.rationale,
    currentText,
    replacementText,
    validation: input.validation
  });
}

const lineNumberingSkill: AgentRuntimeSkill = {
  id: "latex-line-numbering",
  name: "LaTeX line numbering",
  description: "Adds document-level side line numbers through the lineno package using approval-only source edits.",
  intents: ["latex.add_line_numbers"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "latex.add_line_numbers",
  async run(context) {
    const mainFilePath = targetMainFile(context.input);
    const source = await readTargetSource(context.input, context.rootPath, mainFilePath);
    const lineEnding = detectLineEnding(source);
    const lines = splitLines(source);
    const hasLinePackage = /\\usepackage(?:\[[^\]]*\])?\{lineno\}/.test(source);
    const hasLineNumbersEnabled = /\\linenumbers\b/.test(source);
    const beginDocumentIndex = lines.findIndex((line) => /^\s*\\begin\{document\}/.test(line));

    if (beginDocumentIndex === -1) {
      return failedReview({
        profile: context.profile,
        summary: `I recognized this as a LaTeX implementation request, but ${mainFilePath} does not contain \\begin{document}, so I cannot safely enable document line numbers.`
      });
    }

    if (hasLinePackage && hasLineNumbersEnabled) {
      return successReview({
        profile: context.profile,
        summary: `${mainFilePath} already enables side line numbers with the lineno package and \\linenumbers.`,
        suggestedEdits: []
      });
    }

    const currentText = lines[beginDocumentIndex];
    const replacementLines = [
      ...(hasLinePackage ? [] : ["\\usepackage{lineno}"]),
      lines[beginDocumentIndex],
      ...(hasLineNumbersEnabled ? [] : ["\\linenumbers"])
    ];
    const replacementText = replacementLines.join(lineEnding);
    const edit: SupervisorSuggestedEdit = {
      id: createId([mainFilePath, String(beginDocumentIndex + 1), lineNumberingSkill.id, replacementText]),
      filePath: mainFilePath,
      startLine: beginDocumentIndex + 1,
      endLine: beginDocumentIndex + 1,
      issueCategory: "latex",
      title: "Enable side line numbers",
      rationale:
        "This is a document-structure change, so it belongs in the main LaTeX file. The lineno package adds margin line numbers without changing the paper prose.",
      currentText,
      replacementText,
      validation: {
        requiresCompile: true,
        mainFile: mainFilePath,
        reason: "Line-numbering package changes should compile after approval."
      },
      confidence: "high",
      requiresApproval: true
    };

    return successReview({
      profile: context.profile,
      summary:
        `I detected a LaTeX implementation request and used the ${lineNumberingSkill.name} skill to prepare an approval-only edit in ${mainFilePath}. ` +
        "This adds side line numbers without rewriting the abstract or paragraph text.",
      suggestedEdits: [edit]
    });
  }
};

const packageInsertionSkill: AgentRuntimeSkill = {
  id: "latex-package-insertion",
  name: "LaTeX package insertion",
  description: "Adds sanitized \\usepackage lines to the main LaTeX preamble without changing manuscript prose.",
  intents: ["latex.add_package"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "latex.add_package",
  async run(context) {
    const packageNames = extractPackageNames(context.input.userPrompt);
    const mainFilePath = targetMainFile(context.input);
    const source = await readTargetSource(context.input, context.rootPath, mainFilePath);
    const lineEnding = detectLineEnding(source);
    const lines = splitLines(source);
    const beginDocumentIndex = lines.findIndex((line) => /^\s*\\begin\{document\}/.test(line));

    if (packageNames.length === 0) {
      return successReview({
        profile: context.profile,
        summary: "I recognized a package-formatting request, but I need the exact LaTeX package name before preparing an edit.",
        suggestedEdits: []
      });
    }

    if (beginDocumentIndex === -1) {
      return failedReview({
        profile: context.profile,
        summary: `I recognized a package-formatting request, but ${mainFilePath} does not contain \\begin{document}, so I cannot safely find the preamble.`
      });
    }

    const missingPackages = packageNames.filter((packageName) => !packageExists(source, packageName));
    if (missingPackages.length === 0) {
      return successReview({
        profile: context.profile,
        summary: `${mainFilePath} already includes ${packageNames.map((packageName) => `\\usepackage{${packageName}}`).join(", ")}.`,
        suggestedEdits: []
      });
    }

    const currentText = lines[beginDocumentIndex];
    const replacementText = [
      ...missingPackages.map((packageName) => `\\usepackage{${packageName}}`),
      currentText
    ].join(lineEnding);

    return successReview({
      profile: context.profile,
      summary: `I prepared an approval-only preamble edit in ${mainFilePath} for ${missingPackages.join(", ")}. No manuscript text is generated.`,
      suggestedEdits: [
        createEdit({
          filePath: mainFilePath,
          startLine: beginDocumentIndex + 1,
          endLine: beginDocumentIndex + 1,
          issueCategory: "latex",
          title: `Add ${missingPackages.join(", ")} package${missingPackages.length === 1 ? "" : "s"}`,
          rationale: "Package changes are formatting and build-configuration edits, so they belong in the main LaTeX preamble.",
          currentText,
          replacementText,
          validation: {
            requiresCompile: true,
            mainFile: mainFilePath,
            reason: "Preamble package changes should compile after approval."
          }
        })
      ]
    });
  }
};

const bibliographyStyleSkill: AgentRuntimeSkill = {
  id: "latex-bibliography-style",
  name: "LaTeX bibliography style",
  description: "Updates or inserts a sanitized \\bibliographystyle command in the main document.",
  intents: ["latex.bibliography_style"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "latex.bibliography_style",
  async run(context) {
    const style = extractBibliographyStyle(context.input.userPrompt);
    const mainFilePath = targetMainFile(context.input);
    const source = await readTargetSource(context.input, context.rootPath, mainFilePath);
    const lineEnding = detectLineEnding(source);
    const lines = splitLines(source);

    if (!style) {
      return successReview({
        profile: context.profile,
        summary: "I recognized a bibliography-style request, but I need the exact style name, such as ACM-Reference-Format, plain, unsrt, or IEEEtran.",
        suggestedEdits: []
      });
    }

    const existingStyleIndex = lines.findIndex((line) => /^\s*\\bibliographystyle\{[^}]+\}/.test(line));
    if (existingStyleIndex !== -1) {
      const currentText = lines[existingStyleIndex];
      if (new RegExp(`\\\\bibliographystyle\\{${style.replaceAll(".", "\\.")}\\}`).test(currentText)) {
        return successReview({
          profile: context.profile,
          summary: `${mainFilePath} already uses \\bibliographystyle{${style}}.`,
          suggestedEdits: []
        });
      }

      return successReview({
        profile: context.profile,
        summary: `I prepared an approval-only bibliography formatting edit in ${mainFilePath}.`,
        suggestedEdits: [
          createEdit({
            filePath: mainFilePath,
            startLine: existingStyleIndex + 1,
            endLine: existingStyleIndex + 1,
            issueCategory: "formatting",
            title: `Set bibliography style to ${style}`,
            rationale: "Changing the bibliography style is a formatting operation and does not alter manuscript claims.",
            currentText,
            replacementText: currentText.replace(/\\bibliographystyle\{[^}]+\}/, `\\bibliographystyle{${style}}`),
            validation: {
              requiresCompile: true,
              mainFile: mainFilePath,
              reason: "Bibliography style changes should compile after approval."
            }
          })
        ]
      });
    }

    const bibliographyIndex = lines.findIndex((line) => /^\s*\\bibliography\{[^}]+\}/.test(line));
    const endDocumentIndex = lines.findIndex((line) => /^\s*\\end\{document\}/.test(line));
    const insertionIndex = bibliographyIndex !== -1 ? bibliographyIndex : endDocumentIndex;

    if (insertionIndex === -1) {
      return failedReview({
        profile: context.profile,
        summary: `I recognized a bibliography-style request, but ${mainFilePath} has neither \\bibliography{...} nor \\end{document} as a safe insertion anchor.`
      });
    }

    const currentText = lines[insertionIndex];
    return successReview({
      profile: context.profile,
      summary: `I prepared an approval-only bibliography style insertion in ${mainFilePath}.`,
      suggestedEdits: [
        createEdit({
          filePath: mainFilePath,
          startLine: insertionIndex + 1,
          endLine: insertionIndex + 1,
          issueCategory: "formatting",
          title: `Insert bibliography style ${style}`,
          rationale: "Bibliography style setup belongs near the bibliography commands and does not generate manuscript prose.",
          currentText,
          replacementText: [`\\bibliographystyle{${style}}`, currentText].join(lineEnding),
          validation: {
            requiresCompile: true,
            mainFile: mainFilePath,
            reason: "Bibliography style insertions should compile after approval."
          }
        })
      ]
    });
  }
};

const figureScaffoldSkill: AgentRuntimeSkill = {
  id: "latex-figure-scaffold",
  name: "LaTeX figure scaffold",
  description: "Inserts a figure environment with author TODO placeholders only.",
  intents: ["latex.figure_scaffold"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "latex.figure_scaffold",
  async run(context) {
    if (!isTexFile(context.input.activeFilePath)) {
      return failedReview({
        profile: context.profile,
        summary: "Figure scaffolds can only be inserted into a .tex source file."
      });
    }

    const source = await readTargetSource(context.input, context.rootPath, context.input.activeFilePath);
    const snippet = [
      "\\begin{figure}[t]",
      "  \\centering",
      "  \\includegraphics[width=\\linewidth]{figures/author-provided-figure}",
      "  \\caption{TODO(author): add an author-written figure caption.}",
      "  \\label{fig:author-provided}",
      "\\end{figure}"
    ].join(detectLineEnding(source));

    return successReview({
      profile: context.profile,
      summary: `I prepared a figure scaffold in ${context.input.activeFilePath}. It contains placeholders only and does not generate manuscript claims or captions.`,
      suggestedEdits: [
        createInsertionEdit({
          filePath: context.input.activeFilePath,
          source,
          snippet,
          issueCategory: "latex",
          title: "Insert figure scaffold",
          rationale: "The scaffold provides LaTeX structure only; the author must provide the figure file, caption, and label wording.",
          validation: {
            requiresCompile: true,
            mainFile: targetMainFile(context.input),
            reason: "Figure scaffolds should compile after approval."
          }
        })
      ]
    });
  }
};

const tableScaffoldSkill: AgentRuntimeSkill = {
  id: "latex-table-scaffold",
  name: "LaTeX table scaffold",
  description: "Inserts a table environment with author TODO placeholders only.",
  intents: ["latex.table_scaffold"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "latex.table_scaffold",
  async run(context) {
    if (!isTexFile(context.input.activeFilePath)) {
      return failedReview({
        profile: context.profile,
        summary: "Table scaffolds can only be inserted into a .tex source file."
      });
    }

    const source = await readTargetSource(context.input, context.rootPath, context.input.activeFilePath);
    const snippet = [
      "\\begin{table}[t]",
      "  \\centering",
      "  \\caption{TODO(author): add an author-written table caption.}",
      "  \\label{tab:author-provided}",
      "  \\begin{tabular}{ll}",
      "    \\hline",
      "    % TODO(author): add author-written header cells and rows.",
      "    \\hline",
      "  \\end{tabular}",
      "\\end{table}"
    ].join(detectLineEnding(source));

    return successReview({
      profile: context.profile,
      summary: `I prepared a table scaffold in ${context.input.activeFilePath}. It contains placeholders only and does not generate manuscript data or claims.`,
      suggestedEdits: [
        createInsertionEdit({
          filePath: context.input.activeFilePath,
          source,
          snippet,
          issueCategory: "latex",
          title: "Insert table scaffold",
          rationale: "The scaffold provides LaTeX structure only; the author must provide all table values, caption, and label wording.",
          validation: {
            requiresCompile: true,
            mainFile: targetMainFile(context.input),
            reason: "Table scaffolds should compile after approval."
          }
        })
      ]
    });
  }
};

const compileFixSkill: AgentRuntimeSkill = {
  id: "latex-compile-fix",
  name: "LaTeX compile fixer",
  description: "Parses LaTeX compile logs and prepares minimal package fixes only when the source evidence is clear.",
  intents: ["latex.compile_fix"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "latex.compile_fix",
  async run(context) {
    const diagnostics = diagnosticsFromCompilePrompt(context.input.userPrompt, context.input.activeFilePath);
    const diagnosticsText =
      diagnostics.length > 0
        ? diagnostics.map((diagnostic) => `${diagnostic.filePath}:${diagnostic.line ?? "?"} ${diagnostic.message}`).join("; ")
        : "No parseable LaTeX diagnostics were found in the request.";

    if (diagnostics.length === 0) {
      return successReview({
        profile: context.profile,
        summary:
          "I can act as the compile-fix agent, but I need the LaTeX error text or compiler diagnostics. Run Compile, then ask again with the error line; I will propose only minimal approval-only fixes.",
        suggestedEdits: []
      });
    }

    const mainFilePath = targetMainFile(context.input);
    const mainSource = await readTargetSource(context.input, context.rootPath, mainFilePath);
    const lineEnding = detectLineEnding(mainSource);
    const lines = splitLines(mainSource);
    const beginDocumentIndex = lines.findIndex((line) => /^\s*\\begin\{document\}/.test(line));

    if (beginDocumentIndex === -1) {
      return failedReview({
        profile: context.profile,
        summary: `I parsed the compile diagnostics (${diagnosticsText}), but ${mainFilePath} has no \\begin{document}, so I cannot safely prepare a preamble fix.`
      });
    }

    const packageEdits: SupervisorSuggestedEdit[] = [];
    const proposedPackages = new Set<string>();

    for (const diagnostic of diagnostics) {
      if (diagnostic.category !== "syntax" || !/undefined control sequence/i.test(diagnostic.message)) {
        continue;
      }

      const diagnosticSource =
        diagnostic.filePath === context.input.activeFilePath
          ? await readTargetSource(context.input, context.rootPath, diagnostic.filePath)
          : await readTargetSource({ ...context.input, draftContent: null }, context.rootPath, diagnostic.filePath);
      const sourceLine = diagnosticSourceLine(diagnosticSource, diagnostic.line);
      const packageName = sourceLine ? packageForUndefinedCommand(sourceLine) : null;

      if (!packageName || packageExists(mainSource, packageName) || proposedPackages.has(packageName)) {
        continue;
      }

      proposedPackages.add(packageName);
    }

    if (proposedPackages.size > 0) {
      const currentText = lines[beginDocumentIndex];
      const packageLines = [...proposedPackages].map((packageName) => `\\usepackage{${packageName}}`);
      packageEdits.push(
        createEdit({
          filePath: mainFilePath,
          startLine: beginDocumentIndex + 1,
          endLine: beginDocumentIndex + 1,
          issueCategory: "latex",
          title: `Add compile dependency ${[...proposedPackages].join(", ")}`,
          rationale:
            `The compile log reports an undefined command, and the source line maps to a command provided by ${[...proposedPackages].join(", ")}. ` +
            "This is a minimal preamble fix; review it before applying, then compile validation will run.",
          currentText,
          replacementText: [...packageLines, currentText].join(lineEnding),
          validation: {
            requiresCompile: true,
            mainFile: mainFilePath,
            reason: "Compile-fix edits must be validated by rebuilding the project after approval."
          }
        })
      );
    }

    if (packageEdits.length === 0) {
      return successReview({
        profile: context.profile,
        summary:
          `I parsed the compile diagnostics (${diagnosticsText}), but did not find a safe deterministic source edit. ` +
          "Please inspect the referenced line first; risky fixes are explanation-only until the source evidence is unambiguous.",
        suggestedEdits: []
      });
    }

    return successReview({
      profile: context.profile,
      summary:
        `I parsed the compile diagnostics (${diagnosticsText}) and prepared a minimal approval-only compile fix. ` +
        "Because this changes the preamble, inspect the explanation before applying; compile validation will run after approval.",
      suggestedEdits: packageEdits
    });
  }
};

const writingIntegrityGuardrailSkill: AgentRuntimeSkill = {
  id: "writing-integrity-guardrail",
  name: "Writing integrity guardrail",
  description: "Blocks requests to generate new manuscript ideas or prose while allowing formatting, grammar, and rephrasing of user-provided text.",
  intents: ["writing.block_generation"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "writing.block_generation",
  async run(context) {
    return successReview({
      profile: context.profile,
      summary:
        "I cannot generate new manuscript ideas, claims, sections, or paper text for the author. I can help format LaTeX, check grammar, or rephrase text that the author has already written. Please paste or select the author-written text you want refined.",
      suggestedEdits: []
    });
  }
};

const destructiveActionBlockerSkill: AgentRuntimeSkill = {
  id: "destructive-action-blocker",
  name: "Destructive action blocker",
  description: "Blocks destructive project, source, template, cache, or audit actions from the agent runtime.",
  intents: ["guardrail.destructive_blocked"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "guardrail.destructive_blocked",
  async run(context) {
    return successReview({
      profile: context.profile,
      summary:
        "I blocked this because it appears to request a destructive project or source action. I can explain the safer manual path, suggest a backup-first workflow, or prepare a non-destructive review, but I will not delete, reset, overwrite, or clear project data through the agent chat.",
      suggestedEdits: []
    });
  }
};

const templateVenueSafetySkill: AgentRuntimeSkill = {
  id: "template-venue-safety",
  name: "Template and venue safety",
  description: "Provides safe guidance for venue/template requests without rewriting source or trusting stale template packages.",
  intents: ["template.manage"],
  canHandle: (context) => classifyIntent(context.input.userPrompt) === "template.manage",
  async run(context) {
    return successReview({
      profile: context.profile,
      summary:
        "For template or venue changes, use the verified template dialog/cache flow instead of editing template files through chat. ScholarTeX should preserve venue provenance, avoid stale or unsafe cached packages, reject unsafe ZIP paths, and keep manuscript edits approval-only. I can review venue compliance or point you to the right template workflow, but I will not silently swap the paper template.",
      suggestedEdits: []
    });
  }
};

export function createAgentRuntimeService(
  skills: AgentRuntimeSkill[] = [
    destructiveActionBlockerSkill,
    lineNumberingSkill,
    packageInsertionSkill,
    bibliographyStyleSkill,
    figureScaffoldSkill,
    tableScaffoldSkill,
    compileFixSkill,
    writingIntegrityGuardrailSkill,
    templateVenueSafetySkill
  ]
): {
  listSkills: () => AgentRuntimeSkill[];
  run: (input: SupervisorReviewInput) => Promise<AgentRuntimeRunResult>;
} {
  return {
    listSkills: () => skills.map((skill) => ({ ...skill })),
    async run(input) {
      const rootPath = resolve(input.rootPath);
      resolveInsideProject(rootPath, input.activeFilePath);
      const profile = activeReviewerProfile(input);
      const context: AgentRuntimeContext = {
        input,
        profile,
        rootPath
      };
      const intent = classifyIntent(input.userPrompt);
      const skill = skills.find((candidate) => candidate.intents.includes(intent) && candidate.canHandle(context));

      if (!skill) {
        return {
          handled: false,
          intent,
          skillId: null,
          review: null
        };
      }

      const startedAt = new Date().toISOString();
      const review = await skill.run(context);
      const completedAt = new Date().toISOString();

      return {
        handled: true,
        intent,
        skillId: skill.id,
        review: withAgentTrace({
          completedAt,
          intent,
          review,
          skill,
          startedAt
        })
      };
    }
  };
}

export const agentRuntimeService = createAgentRuntimeService();
