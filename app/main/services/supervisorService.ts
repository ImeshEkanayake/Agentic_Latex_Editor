import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { z } from "zod";
import type { KnowledgeChunk } from "../../shared/schemas/knowledge";
import type { ReviewerProfile } from "../../shared/schemas/reviewerProfile";
import { reviewerProfileById } from "../../shared/schemas/reviewerProfile";
import type {
  OllamaStatus,
  SupervisorApplyEditInput,
  SupervisorApplyEditResult,
  SupervisorReviewInput,
  SupervisorReviewResult,
  SupervisorSuggestedEdit
} from "../../shared/schemas/supervisor";
import { SupervisorReviewResultSchema } from "../../shared/schemas/supervisor";
import type { RuntimeSettings } from "../../shared/schemas/system";
import type { AgentBridgeSuggestedEdit, AgentBridgeRunInput, AgentBridgeRunResult } from "./agentBridgeService";
import { runClaudeCodeAgentBridge } from "./agentBridgeService";
import { writeAgentAuditEvent } from "./agentAuditService";
import { agentRuntimeService } from "./agentRuntimeService";
import { compileService } from "./compileService";
import { retrieveKnowledge } from "./knowledgeService";
import { runtimeSettingsService } from "./runtimeSettingsService";

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;
type RuntimeSettingsReader = () => Promise<RuntimeSettings>;
type CompileProjectRunner = typeof compileService.compileProject;
type AgentBridgeRunner = (input: AgentBridgeRunInput) => Promise<AgentBridgeRunResult>;

const DEFAULT_OLLAMA_BASE_URL = process.env.SCHOLARTEX_OLLAMA_URL ?? "http://127.0.0.1:11434";
const DEFAULT_OLLAMA_MODEL = process.env.SCHOLARTEX_OLLAMA_MODEL ?? "llama3.1:8b";
const HEALTH_TIMEOUT_MS = 5_000;
const REVIEW_TIMEOUT_MS = 60_000;
const MAX_SOURCE_CHARS = 24_000;
const MAX_HTTP_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_REVIEWED_FILE_BYTES = 2 * 1024 * 1024;
const REVIEW_PROMPT_VERSION = "supervisor-review-v2";
const INTERNAL_DIR = ".latexai";
const REVIEW_CACHE_DIR = "review-cache";

const OllamaVersionResponseSchema = z.object({
  version: z.string().min(1).optional()
});

const OllamaTagsResponseSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string().min(1)
      })
    )
    .default([])
});

const OllamaGenerateResponseSchema = z.object({
  response: z.string(),
  model: z.string().min(1).optional()
});

const SupervisorModelSuggestedEditSchema = z
  .object({
    filePath: z.string().min(1).optional(),
    startLine: z.number().int().positive(),
    endLine: z.number().int().positive(),
    issueCategory: z
      .enum([
        "clarity",
        "evidence",
        "formatting",
        "grammar",
        "integrity",
        "latex",
        "novelty",
        "rephrase",
        "structure",
        "supervisor",
        "venue_compliance"
      ])
      .default("supervisor"),
    title: z.string().min(1).max(160),
    rationale: z.string().min(1).max(1_200),
    currentText: z.string().max(4_000).default(""),
    replacementText: z.string().min(1).max(6_000),
    confidence: z.enum(["low", "medium", "high"]).default("medium")
  })
  .refine((edit) => edit.endLine >= edit.startLine, {
    message: "endLine must be greater than or equal to startLine.",
    path: ["endLine"]
  });

const SupervisorModelResponseSchema = z.object({
  summary: z.string().min(1).max(4_000),
  suggestedEdits: z.array(SupervisorModelSuggestedEditSchema).max(5).default([])
});

async function validateAppliedEditWithCompile(input: {
  compileProject: CompileProjectRunner;
  edit: SupervisorSuggestedEdit;
  rootPath: string;
}): Promise<NonNullable<SupervisorApplyEditResult["validation"]>> {
  if (!input.edit.validation?.requiresCompile) {
    return {
      status: "not_required",
      message: "Compile validation was not required for this edit.",
      diagnosticCount: 0,
      diagnostics: []
    };
  }

  let result: Awaited<ReturnType<CompileProjectRunner>>;
  try {
    result = await input.compileProject({
      rootPath: input.rootPath,
      mainFile: input.edit.validation.mainFile
    });
  } catch (error) {
    return {
      status: "failed",
      message: `Edit applied, but compile validation could not complete: ${error instanceof Error ? error.message : "unknown compile validation error"}.`,
      diagnosticCount: 0,
      diagnostics: []
    };
  }
  const diagnosticCount = result.diagnostics.length;
  const diagnostics = result.diagnostics.slice(0, 5);

  if (result.status === "success") {
    return {
      status: "passed",
      message: `Compile validation passed for ${input.edit.validation.mainFile}.`,
      diagnosticCount,
      diagnostics
    };
  }

  if (result.status === "tool_missing") {
    return {
      status: "tool_missing",
      message: `Edit applied, but compile validation could not run because latexmk is unavailable. ${result.diagnostics[0]?.message ?? ""}`.trim(),
      diagnosticCount,
      diagnostics
    };
  }

  return {
    status: "failed",
    message: `Edit applied, but compile validation failed with ${diagnosticCount} diagnostic${diagnosticCount === 1 ? "" : "s"}.`,
    diagnosticCount,
    diagnostics
  };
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

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function writeTextFileAtomically(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${randomUUID()}`;

  try {
    await writeFile(temporaryPath, content, "utf8");
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function selectedModelFrom(models: string[], preferredModel: string, requestedModel?: string): string | null {
  if (requestedModel && models.includes(requestedModel)) {
    return requestedModel;
  }

  if (models.includes(preferredModel)) {
    return preferredModel;
  }

  return models[0] ?? null;
}

async function readActiveSource(input: SupervisorReviewInput, rootPath: string): Promise<string> {
  if (input.draftContent !== null) {
    return input.draftContent;
  }

  const activePath = resolveInsideProject(rootPath, input.activeFilePath);
  const activeStat = await stat(activePath);

  if (!activeStat.isFile()) {
    throw new Error("Active file is not a file.");
  }

  if (activeStat.size > MAX_REVIEWED_FILE_BYTES) {
    throw new Error(`Active file is too large to review: ${input.activeFilePath}`);
  }

  return readFile(activePath, "utf8");
}

function truncateMiddle(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  const headLength = Math.floor(maxLength * 0.65);
  const tailLength = maxLength - headLength;

  return [
    value.slice(0, headLength),
    "\n\n[... source clipped for review budget ...]\n\n",
    value.slice(-tailLength)
  ].join("");
}

function lineNumberSource(source: string): string {
  return truncateMiddle(source, MAX_SOURCE_CHARS)
    .split(/\r?\n/)
    .map((line, index) => `${String(index + 1).padStart(4, " ")} | ${line}`)
    .join("\n");
}

function documentContext(input: SupervisorReviewInput): string {
  if (!input.documentIndex) {
    return "No document index is available yet.";
  }

  const sections = input.documentIndex.sections
    .filter((section) => section.filePath === input.activeFilePath)
    .slice(0, 12)
    .map((section) => `- line ${section.line}: ${section.title}`)
    .join("\n");
  const diagnostics = input.documentIndex.diagnostics
    .filter((diagnostic) => diagnostic.filePath === input.activeFilePath)
    .slice(0, 10)
    .map(
      (diagnostic) =>
        `- ${diagnostic.severity} ${diagnostic.category} at line ${diagnostic.line}: ${diagnostic.message}`
    )
    .join("\n");

  return [
    `Indexed files: ${input.documentIndex.files.length}`,
    `Active-file sections:\n${sections || "- none"}`,
    `Active-file deterministic findings:\n${diagnostics || "- none"}`
  ].join("\n\n");
}

function knowledgeEvidenceContext(chunks: KnowledgeChunk[], sourceBacked: boolean): string {
  if (chunks.length === 0) {
    return "Source-backed answer mode: no. No indexed project evidence matched this review request; do not present experimental claims as supported.";
  }

  return [
    `Source-backed answer mode: ${sourceBacked ? "yes" : "no"}. Use these indexed sources when evaluating claims.`,
    chunks
      .map((chunk, index) =>
        [
          `Evidence ${index + 1}: ${chunk.title}`,
          `Source: ${chunk.filePath}:${chunk.startLine}-${chunk.endLine}`,
          `Kind: ${chunk.kind}`,
          chunk.content
        ].join("\n")
      )
      .join("\n\n")
  ].join("\n\n");
}

function activeReviewerProfile(input: SupervisorReviewInput): ReviewerProfile {
  return input.reviewProfile ?? reviewerProfileById(null);
}

function bulletList(values: string[]): string {
  return values.map((value) => `- ${value}`).join("\n");
}

function reviewerProfileContext(profile: ReviewerProfile): string {
  return [
    `Profile: ${profile.name}`,
    `Venue family: ${profile.venueFamily}`,
    `Paper type: ${profile.paperType}`,
    "",
    "Expected structure:",
    bulletList(profile.expectedStructure),
    "",
    "Review criteria:",
    bulletList(profile.reviewCriteria),
    "",
    "Common rejection risks:",
    bulletList(profile.commonRejectionRisks),
    "",
    "Evidence expectations:",
    bulletList(profile.evidenceExpectations),
    "",
    "Writing style:",
    bulletList(profile.writingStyle),
    "",
    "Experiment depth:",
    bulletList(profile.experimentDepth),
    "",
    "Ethics expectations:",
    bulletList(profile.ethicsExpectations),
    "",
    "Citation expectations:",
    bulletList(profile.citationExpectations),
    "",
    "Limitations expectations:",
    bulletList(profile.limitationsExpectations),
    "",
    "Formatting constraints:",
    bulletList(profile.formattingConstraints),
    "",
    "Profile-specific checklist:",
    bulletList(profile.checklist)
  ].join("\n");
}

function buildSupervisorPrompt(
  input: SupervisorReviewInput,
  source: string,
  evidenceChunks: KnowledgeChunk[],
  sourceBacked: boolean,
  profile: ReviewerProfile,
  privateDataWarning: string | null
): string {
  return [
    "You are a thesis and paper supervisor reviewing LaTeX source, not a generic proofreader.",
    "Use the user's request, the document index, and the active source file. Focus on research quality: defensibility, evidence, experimental clarity, novelty, limitations, citations, and section flow.",
    "Adapt your feedback to the selected reviewer profile and its venue-specific rejection risks.",
    "Return only JSON. Do not use markdown fences. Do not apply edits.",
    "",
    "JSON contract:",
    "{",
    '  "summary": "A concise supervisor-style review response.",',
    '  "suggestedEdits": [',
    "    {",
    `      "filePath": "${input.activeFilePath}",`,
    '      "startLine": 1,',
    '      "endLine": 1,',
    '      "issueCategory": "grammar",',
    '      "title": "Short edit title",',
    '      "rationale": "Why this edit improves the research draft.",',
    '      "currentText": "The current text being replaced, copied from the source when practical.",',
    '      "replacementText": "The proposed LaTeX-safe replacement text.",',
    '      "confidence": "low"',
    "    }",
    "  ]",
    "}",
    "",
    "Rules:",
    `- Suggest edits only for ${input.activeFilePath}.`,
    "- Prefer 1-3 high-value edits; return an empty array if discussion is more appropriate than editing.",
    "- Set issueCategory to one of: clarity, evidence, formatting, grammar, integrity, latex, novelty, rephrase, structure, supervisor, venue_compliance.",
    "- Use clarity for hard-to-follow wording or argument flow, evidence for claim-support gaps, formatting for document presentation, grammar for mechanical correctness, integrity for authorship/AI-use concerns, latex for source commands, novelty for contribution/gap positioning, rephrase for author-provided wording improvements, structure for organization, supervisor for broader research-review concerns, and venue_compliance for venue/template/checklist mismatches.",
    "- Keep replacementText valid LaTeX and preserve commands, labels, citations, and math unless the requested edit requires changing them.",
    "- Do not invent experiment results, citations, data, or code artifacts.",
    "- Do not generate new manuscript ideas, claims, arguments, or paper text for the author.",
    "- Allowed writing help: grammar checks, phrasing, concision, clarity, formatting, and rephrasing of text already present in the active source.",
    "- If the user asks you to write a new paragraph, section, abstract, contribution, or idea, refuse that part and ask for author-written source text to refine.",
    "- Use retrieved project evidence when it is relevant, and call out missing evidence when the project files do not support a claim.",
    "- If evidence is missing, say what evidence is needed in the summary or rationale instead of fabricating it.",
    "- In source-backed answer mode, every experimental claim must point to retrieved project evidence, a manuscript citation, table, figure, or explicit missing-evidence warning.",
    "- Explicitly mention the highest-priority reviewer risk from the selected profile when it applies.",
    "- Every suggested edit requires explicit user approval before it can be applied.",
    "",
    "Selected reviewer profile:",
    reviewerProfileContext(profile),
    "",
    `User request: ${input.userPrompt}`,
    "",
    "Document context:",
    documentContext(input),
    "",
    "Retrieved project evidence:",
    knowledgeEvidenceContext(evidenceChunks, sourceBacked),
    "",
    "Runtime privacy guardrail:",
    privateDataWarning ?? "No external/cloud model warning detected for this runtime configuration.",
    "",
    `Active source (${input.activeFilePath}) with line numbers:`,
    lineNumberSource(source)
  ].join("\n");
}

function extractJsonObject(rawResponse: string): unknown {
  const trimmed = rawResponse.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Model response did not contain a JSON object.");
  }

  return JSON.parse(withoutFence.slice(start, end + 1));
}

function normalizeSuggestedEdits(input: {
  activeFilePath: string;
  source: string;
  edits: Array<z.infer<typeof SupervisorModelSuggestedEditSchema> | AgentBridgeSuggestedEdit>;
}): SupervisorSuggestedEdit[] {
  const lineCount = Math.max(1, input.source.split(/\r?\n/).length);

  return input.edits
    .filter((edit) => !edit.filePath || edit.filePath === input.activeFilePath)
    .map((edit) => {
      const startLine = Math.min(edit.startLine, lineCount);
      const endLine = Math.min(Math.max(edit.endLine, startLine), lineCount);

      return {
        id: createId([
          input.activeFilePath,
          String(startLine),
          String(endLine),
          edit.issueCategory,
          edit.title,
          edit.replacementText
        ]),
        filePath: input.activeFilePath,
        startLine,
        endLine,
        issueCategory: edit.issueCategory,
        title: edit.title,
        rationale: edit.rationale,
        currentText: edit.currentText,
        replacementText: edit.replacementText,
        confidence: edit.confidence,
        requiresApproval: true
      };
    });
}

function normalizeTextForComparison(value: string): string {
  return value.replaceAll(/\r\n?/g, "\n").trim();
}

function privateDataWarningForSettings(settings: RuntimeSettings): string | null {
  let isNonLocalEndpoint = false;

  try {
    const url = new URL(settings.ollamaBaseUrl);
    const hostname = url.hostname.toLowerCase();
    isNonLocalEndpoint = !["127.0.0.1", "::1", "localhost"].includes(hostname);
  } catch {
    isNonLocalEndpoint = true;
  }

  if (settings.ollamaModel.toLowerCase().includes(":cloud")) {
    return "Selected Ollama model appears to be a cloud model. Project source and retrieved evidence may leave the local machine through the configured model provider.";
  }

  if (isNonLocalEndpoint) {
    return "Configured Ollama endpoint is not localhost. Project source and retrieved evidence may be sent outside this device.";
  }

  return null;
}

function permissionPolicyForReview(review: SupervisorReviewResult): "read_only" | "suggest_only" | "apply_after_approval" {
  if (review.agentTrace?.permissionPolicy) {
    return review.agentTrace.permissionPolicy;
  }

  if (review.suggestedEdits.length > 0) {
    return "apply_after_approval";
  }

  return review.status === "success" ? "suggest_only" : "read_only";
}

function nativeOllamaTrace(input: {
  activeFilePath: string;
  completedAt: string;
  editCount: number;
  model: string;
  privateDataWarning: string | null;
  runId: string;
  sourceBacked: boolean;
  startedAt: string;
}): NonNullable<SupervisorReviewResult["agentTrace"]> {
  return {
    runId: input.runId,
    runtime: "native-ollama-supervisor",
    intent: "paper.review",
    skillId: null,
    permissionPolicy: input.editCount > 0 ? "apply_after_approval" : "suggest_only",
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    summary:
      input.editCount > 0
        ? `Native Ollama supervisor returned ${input.editCount} approval-only suggested edit${input.editCount === 1 ? "" : "s"}.`
        : "Native Ollama supervisor returned guidance without source edit proposals.",
    steps: [
      {
        label: "Project context prepared",
        status: "pass",
        detail: `Reviewed ${input.activeFilePath} with bounded source context and retrieved project evidence.`
      },
      {
        label: "Evidence boundary",
        status: input.sourceBacked ? "pass" : "warning",
        detail: input.sourceBacked
          ? "At least one indexed project evidence chunk matched the request."
          : "No indexed project evidence matched the request, so experimental claims must be treated as unsupported."
      },
      {
        label: "Privacy boundary",
        status: input.privateDataWarning ? "warning" : "pass",
        detail: input.privateDataWarning ?? "Runtime settings point to a local Ollama endpoint and a non-cloud model name."
      },
      {
        label: "Permission policy",
        status: "pass",
        detail:
          input.editCount > 0
            ? "Source changes are captured as suggested edits and require explicit user approval."
            : "No source mutation was requested or performed."
      }
    ]
  };
}

function splitLines(content: string): string[] {
  return content.split(/\r\n|\n/);
}

function detectLineEnding(content: string): "\r\n" | "\n" {
  return content.includes("\r\n") ? "\r\n" : "\n";
}

function conflictApplyResult(input: {
  rootPath: string;
  edit: SupervisorSuggestedEdit;
  message: string;
}): SupervisorApplyEditResult {
  return {
    status: "conflict",
    rootPath: input.rootPath,
    filePath: input.edit.filePath,
    editId: input.edit.id,
    appliedAt: new Date().toISOString(),
    content: null,
    message: input.message
  };
}

function failedApplyResult(input: {
  rootPath: string;
  edit: SupervisorSuggestedEdit;
  message: string;
}): SupervisorApplyEditResult {
  return {
    status: "failed",
    rootPath: input.rootPath,
    filePath: input.edit.filePath,
    editId: input.edit.id,
    appliedAt: new Date().toISOString(),
    content: null,
    message: input.message
  };
}

function toolMissingReview(message: string): SupervisorReviewResult {
  return {
    status: "tool_missing",
    createdAt: new Date().toISOString(),
    model: null,
    summary: message,
    suggestedEdits: [],
    rawResponse: null
  };
}

function failedReview(message: string): SupervisorReviewResult {
  return {
    status: "failed",
    createdAt: new Date().toISOString(),
    model: null,
    summary: message,
    suggestedEdits: [],
    rawResponse: null
  };
}

function invalidResponseReview(rawResponse: string, message: string, model: string): SupervisorReviewResult {
  return {
    status: "invalid_response",
    createdAt: new Date().toISOString(),
    model,
    summary: message,
    suggestedEdits: [],
    rawResponse: truncateMiddle(rawResponse, 30_000)
  };
}

function documentIndexSignature(input: SupervisorReviewInput): string {
  if (!input.documentIndex) {
    return "no-index";
  }

  return sha256(
    JSON.stringify({
      files: input.documentIndex.files,
      sections: input.documentIndex.sections.map((section) => ({
        filePath: section.filePath,
        line: section.line,
        title: section.title,
        contentHash: section.contentHash ?? null
      })),
      diagnostics: input.documentIndex.diagnostics.map((diagnostic) => ({
        filePath: diagnostic.filePath,
        line: diagnostic.line,
        category: diagnostic.category,
        message: diagnostic.message
      }))
    })
  );
}

function reviewCacheKey(input: {
  activeFilePath: string;
  documentSignature: string;
  model: string;
  reviewProfile: ReviewerProfile;
  source: string;
  userPrompt: string;
}): string {
  return sha256(
    JSON.stringify({
      promptVersion: REVIEW_PROMPT_VERSION,
      activeFilePath: input.activeFilePath,
      userPrompt: input.userPrompt,
      model: input.model,
      reviewProfile: input.reviewProfile,
      sourceHash: sha256(input.source),
      documentSignature: input.documentSignature
    })
  );
}

function reviewCachePath(rootPath: string, key: string): string {
  return resolveInsideProject(rootPath, `${INTERNAL_DIR}/${REVIEW_CACHE_DIR}/${key}.json`);
}

async function readCachedReview(rootPath: string, key: string): Promise<SupervisorReviewResult | null> {
  try {
    const cached = SupervisorReviewResultSchema.parse(
      JSON.parse(await readFile(reviewCachePath(rootPath, key), "utf8"))
    );

    if (cached.status !== "success") {
      return null;
    }

    return {
      ...cached,
      reviewCache: {
        status: "hit",
        key,
        storedAt: cached.reviewCache?.storedAt ?? cached.createdAt
      }
    };
  } catch {
    return null;
  }
}

async function writeCachedReview(rootPath: string, key: string, review: SupervisorReviewResult): Promise<SupervisorReviewResult> {
  const storedAt = new Date().toISOString();
  const cachedReview: SupervisorReviewResult = {
    ...review,
    reviewCache: {
      status: "miss",
      key,
      storedAt
    }
  };
  await writeTextFileAtomically(reviewCachePath(rootPath, key), `${JSON.stringify(cachedReview, null, 2)}\n`);
  return cachedReview;
}

async function fetchJson<T>(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  schema: z.ZodSchema<T>
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(url, {
      ...init,
      signal: controller.signal
    });
    const contentLength = response.headers.get("content-length");

    if (contentLength && Number(contentLength) > MAX_HTTP_RESPONSE_BYTES) {
      throw new Error("Ollama response was too large.");
    }

    const rawBody = await response.text();

    if (Buffer.byteLength(rawBody, "utf8") > MAX_HTTP_RESPONSE_BYTES) {
      throw new Error("Ollama response was too large.");
    }

    if (!response.ok) {
      throw new Error(rawBody || `Ollama returned HTTP ${response.status}.`);
    }

    return schema.parse(JSON.parse(rawBody));
  } finally {
    clearTimeout(timeout);
  }
}

export function createSupervisorService(
  fetchImpl: FetchLike = fetch,
  baseUrl = DEFAULT_OLLAMA_BASE_URL,
  readRuntimeSettings?: RuntimeSettingsReader,
  compileProject: CompileProjectRunner = compileService.compileProject,
  agentBridgeRunner: AgentBridgeRunner = runClaudeCodeAgentBridge
): {
  applySuggestedEdit: (input: SupervisorApplyEditInput) => Promise<SupervisorApplyEditResult>;
  checkOllama: (model?: string) => Promise<OllamaStatus>;
  reviewProject: (input: SupervisorReviewInput) => Promise<SupervisorReviewResult>;
} {
  async function getRuntimeSettings(): Promise<RuntimeSettings> {
    if (readRuntimeSettings) {
      return readRuntimeSettings();
    }

    return {
      latexmkCommand: "latexmk",
      ollamaBaseUrl: baseUrl,
      ollamaModel: DEFAULT_OLLAMA_MODEL,
      agentBackend: "native_ollama",
      agentBridgeCommand: "ollama",
      agentRunTimeoutMs: 60_000
    };
  }

  async function applySuggestedEdit(input: SupervisorApplyEditInput): Promise<SupervisorApplyEditResult> {
    const rootPath = resolve(input.rootPath);
    const filePath = input.edit.filePath;

    try {
      const absolutePath = resolveInsideProject(rootPath, filePath);
      const fileStat = await stat(absolutePath);

      if (!fileStat.isFile()) {
        return failedApplyResult({
          rootPath,
          edit: input.edit,
          message: "Suggested edit target is not a file."
        });
      }

      if (fileStat.size > MAX_REVIEWED_FILE_BYTES) {
        return failedApplyResult({
          rootPath,
          edit: input.edit,
          message: `Suggested edit target is too large to modify: ${filePath}`
        });
      }

      const content = await readFile(absolutePath, "utf8");
      const lineEnding = detectLineEnding(content);
      const lines = splitLines(content);
      const startIndex = input.edit.startLine - 1;
      const endIndex = input.edit.endLine;

      if (startIndex < 0 || startIndex >= lines.length || endIndex > lines.length) {
        return conflictApplyResult({
          rootPath,
          edit: input.edit,
          message: "Suggested edit line range no longer exists in the source file."
        });
      }

      const currentSegment = lines.slice(startIndex, endIndex).join(lineEnding);
      if (
        input.edit.currentText.trim() &&
        normalizeTextForComparison(currentSegment) !== normalizeTextForComparison(input.edit.currentText)
      ) {
        return conflictApplyResult({
          rootPath,
          edit: input.edit,
          message: "Source text changed since the suggestion was produced. Re-run supervisor review before applying it."
        });
      }

      const replacementLines = splitLines(input.edit.replacementText);
      const updatedLines = [
        ...lines.slice(0, startIndex),
        ...replacementLines,
        ...lines.slice(endIndex)
      ];
      const updatedContent = updatedLines.join(lineEnding);

      await writeTextFileAtomically(absolutePath, updatedContent);
      const validation = await validateAppliedEditWithCompile({
        compileProject,
        edit: input.edit,
        rootPath
      });
      const validationMessage =
        validation.status === "not_required"
          ? ""
          : ` ${validation.message}`;

      return {
        status: "applied",
        rootPath,
        filePath,
        editId: input.edit.id,
        appliedAt: new Date().toISOString(),
        content: updatedContent,
        message: `Applied suggestion '${input.edit.title}'.${validationMessage}`,
        validation
      };
    } catch (error) {
      return failedApplyResult({
        rootPath,
        edit: input.edit,
        message: error instanceof Error ? error.message : "Unable to apply suggested edit."
      });
    }
  }

  async function checkOllama(model?: string): Promise<OllamaStatus> {
    const runtimeSettings = await getRuntimeSettings();
    const normalizedBaseUrl = normalizeBaseUrl(runtimeSettings.ollamaBaseUrl);
    const preferredModel = model ?? runtimeSettings.ollamaModel;

    try {
      const [versionResponse, tagsResponse] = await Promise.all([
        fetchJson(fetchImpl, `${normalizedBaseUrl}/api/version`, { method: "GET" }, HEALTH_TIMEOUT_MS, OllamaVersionResponseSchema),
        fetchJson(fetchImpl, `${normalizedBaseUrl}/api/tags`, { method: "GET" }, HEALTH_TIMEOUT_MS, OllamaTagsResponseSchema)
      ]);
      const models = tagsResponse.models.map((candidate) => candidate.name).sort((left, right) => left.localeCompare(right));
      const selectedModel = selectedModelFrom(models, preferredModel, model);

      return {
        available: true,
        baseUrl: normalizedBaseUrl,
        version: versionResponse.version ?? null,
        models,
        selectedModel,
        message: selectedModel ? null : "Ollama is running, but no local models are installed."
      };
    } catch (error) {
      return {
        available: false,
        baseUrl: normalizedBaseUrl,
        version: null,
        models: [],
        selectedModel: null,
        message: error instanceof Error ? error.message : "Ollama is unavailable."
      };
    }
  }

  async function reviewProject(input: SupervisorReviewInput): Promise<SupervisorReviewResult> {
    try {
      const requestStartedAt = new Date().toISOString();
      const rootPath = resolve(input.rootPath);
      resolveInsideProject(rootPath, input.activeFilePath);
      const profile = activeReviewerProfile(input);
      async function auditAndReturn(review: SupervisorReviewResult, context: {
        evidenceChunkCount?: number;
        fallbackReason?: string | null;
        privateDataWarning?: string | null;
        source?: string | null;
        sourceBacked?: boolean | null;
      } = {}): Promise<SupervisorReviewResult> {
        await writeAgentAuditEvent({
          activeFilePath: input.activeFilePath,
          completedAt: review.agentTrace?.completedAt ?? review.createdAt,
          evidenceChunkCount: context.evidenceChunkCount ?? 0,
          fallbackReason: context.fallbackReason ?? null,
          intent: review.agentTrace?.intent ?? "paper.review",
          model: review.model,
          permissionPolicy: permissionPolicyForReview(review),
          privateDataWarning: context.privateDataWarning ?? null,
          reviewStatus: review.status,
          rootPath,
          runId: review.agentTrace?.runId ?? null,
          runtime: review.agentTrace?.runtime ?? "native-ollama-supervisor",
          skillId: review.agentTrace?.skillId ?? null,
          source: context.source ?? null,
          sourceBacked: context.sourceBacked ?? null,
          startedAt: review.agentTrace?.startedAt ?? requestStartedAt,
          suggestedEditCount: review.suggestedEdits.length,
          userPrompt: input.userPrompt
        });

        return review;
      }
      const agentRun = await agentRuntimeService.run({
        ...input,
        reviewProfile: profile
      });
      if (agentRun.handled && agentRun.review) {
        return auditAndReturn(agentRun.review);
      }

      const source = await readActiveSource(input, rootPath);
      const runtimeSettings = await getRuntimeSettings();
      const privateDataWarning = privateDataWarningForSettings(runtimeSettings);
      const evidence = await retrieveKnowledge({
        rootPath,
        activeFilePath: input.activeFilePath,
        query: [input.userPrompt, source.slice(0, 8_000)].join("\n"),
        maxChunks: 6
      });

      if (runtimeSettings.agentBackend === "claude_code") {
        const bridgeCacheKey = reviewCacheKey({
          activeFilePath: input.activeFilePath,
          documentSignature: documentIndexSignature(input),
          model: `claude-code:${runtimeSettings.ollamaModel}`,
          reviewProfile: profile,
          source,
          userPrompt: input.userPrompt
        });
        const cachedBridgeReview = await readCachedReview(rootPath, bridgeCacheKey);
        if (cachedBridgeReview) {
          return auditAndReturn(cachedBridgeReview, {
            evidenceChunkCount: evidence.chunks.length,
            privateDataWarning,
            source,
            sourceBacked: evidence.sourceBacked
          });
        }

        const bridgeRun = await agentBridgeRunner({
          evidenceChunks: evidence.chunks,
          input: {
            ...input,
            reviewProfile: profile
          },
          profile,
          rootPath,
          runtimeSettings,
          source,
          sourceBacked: evidence.sourceBacked
        });

        if (bridgeRun.status === "success") {
          const review: SupervisorReviewResult = {
            status: "success",
            createdAt: new Date().toISOString(),
            model: bridgeRun.model,
            reviewProfile: profile,
            summary: bridgeRun.summary,
            suggestedEdits: normalizeSuggestedEdits({
              activeFilePath: input.activeFilePath,
              source,
              edits: bridgeRun.suggestedEdits
            }),
            reviewCache: {
              status: "disabled",
              key: null,
              storedAt: null
            },
            agentTrace: bridgeRun.agentTrace,
            rawResponse: bridgeRun.rawResponse
          };

          const cachedReview = await writeCachedReview(rootPath, bridgeCacheKey, review);
          return auditAndReturn(cachedReview, {
            evidenceChunkCount: evidence.chunks.length,
            privateDataWarning,
            source,
            sourceBacked: evidence.sourceBacked
          });
        }
      }

      const status = await checkOllama(input.model);

      if (!status.available) {
        return auditAndReturn(
          toolMissingReview(
            `Local Ollama is not reachable at ${status.baseUrl}. Start Ollama and install a model to enable supervisor review.`
          ),
          {
            evidenceChunkCount: evidence.chunks.length,
            fallbackReason: status.message,
            privateDataWarning,
            source,
            sourceBacked: evidence.sourceBacked
          }
        );
      }

      if (!status.selectedModel) {
        return auditAndReturn(toolMissingReview("Ollama is running, but no local model is available for supervisor review."), {
          evidenceChunkCount: evidence.chunks.length,
          fallbackReason: status.message,
          privateDataWarning,
          source,
          sourceBacked: evidence.sourceBacked
        });
      }

      const cacheKey = reviewCacheKey({
        activeFilePath: input.activeFilePath,
        documentSignature: documentIndexSignature(input),
        model: status.selectedModel,
        reviewProfile: profile,
        source,
        userPrompt: input.userPrompt
      });
      const cachedReview = await readCachedReview(rootPath, cacheKey);
      if (cachedReview) {
        return auditAndReturn(cachedReview, {
          evidenceChunkCount: evidence.chunks.length,
          privateDataWarning,
          source,
          sourceBacked: evidence.sourceBacked
        });
      }

      const prompt = buildSupervisorPrompt(input, source, evidence.chunks, evidence.sourceBacked, profile, privateDataWarning);
      const generated = await fetchJson(
        fetchImpl,
        `${status.baseUrl}/api/generate`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            model: status.selectedModel,
            prompt,
            stream: false,
            format: "json",
            options: {
              temperature: 0.2,
              num_predict: 1_200
            }
          })
        },
        REVIEW_TIMEOUT_MS,
        OllamaGenerateResponseSchema
      );

      try {
        const parsed = SupervisorModelResponseSchema.parse(extractJsonObject(generated.response));
        const completedAt = new Date().toISOString();
        const runId = createId([
          requestStartedAt,
          completedAt,
          "native-ollama-supervisor",
          status.selectedModel,
          input.activeFilePath,
          input.userPrompt
        ]);
        const suggestedEdits = normalizeSuggestedEdits({
          activeFilePath: input.activeFilePath,
          source,
          edits: parsed.suggestedEdits
        });
        const review: SupervisorReviewResult = {
          status: "success",
          createdAt: completedAt,
          model: generated.model ?? status.selectedModel,
          reviewProfile: profile,
          summary: parsed.summary,
          suggestedEdits,
          reviewCache: {
            status: "disabled",
            key: null,
            storedAt: null
          },
          agentTrace: nativeOllamaTrace({
            activeFilePath: input.activeFilePath,
            completedAt,
            editCount: suggestedEdits.length,
            model: generated.model ?? status.selectedModel,
            privateDataWarning,
            runId,
            sourceBacked: evidence.sourceBacked,
            startedAt: requestStartedAt
          }),
          rawResponse: truncateMiddle(generated.response, 30_000)
        };
        const cachedReviewWithTrace = await writeCachedReview(rootPath, cacheKey, review);
        return auditAndReturn(cachedReviewWithTrace, {
          evidenceChunkCount: evidence.chunks.length,
          privateDataWarning,
          source,
          sourceBacked: evidence.sourceBacked
        });
      } catch (error) {
        const completedAt = new Date().toISOString();
        const invalidReview = invalidResponseReview(
          generated.response,
          error instanceof Error ? error.message : "Supervisor response did not match the expected contract.",
          generated.model ?? status.selectedModel
        );
        return auditAndReturn(
          {
            ...invalidReview,
            agentTrace: nativeOllamaTrace({
              activeFilePath: input.activeFilePath,
              completedAt,
              editCount: 0,
              model: generated.model ?? status.selectedModel,
              privateDataWarning,
              runId: createId([requestStartedAt, completedAt, "native-ollama-invalid", input.activeFilePath]),
              sourceBacked: evidence.sourceBacked,
              startedAt: requestStartedAt
            })
          },
          {
            evidenceChunkCount: evidence.chunks.length,
            fallbackReason: invalidReview.summary,
            privateDataWarning,
            source,
            sourceBacked: evidence.sourceBacked
          }
        );
      }
    } catch (error) {
      return failedReview(error instanceof Error ? error.message : "Unable to run supervisor review.");
    }
  }

  return {
    applySuggestedEdit,
    checkOllama,
    reviewProject
  };
}

export const supervisorService = createSupervisorService(fetch, DEFAULT_OLLAMA_BASE_URL, runtimeSettingsService.readRuntimeSettings);
