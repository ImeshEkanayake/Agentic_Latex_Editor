import { createHash, randomUUID } from "node:crypto";
import { execFile as execFileCallback } from "node:child_process";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import type { KnowledgeChunk } from "../../shared/schemas/knowledge";
import type { ReviewerProfile } from "../../shared/schemas/reviewerProfile";
import type { RuntimeSettings } from "../../shared/schemas/system";
import type { SupervisorReviewInput, SupervisorReviewResult } from "../../shared/schemas/supervisor";

const execFileAsync = promisify(execFileCallback);

const MAX_BRIDGE_OUTPUT_BYTES = 2 * 1024 * 1024;
const MAX_SOURCE_CHARS = 18_000;
const MAX_CONTEXT_CHARS = 12_000;
const INTERNAL_DIR = ".latexai";
const AGENT_RUN_LOG_DIR = "agent-runs";
const BRIDGE_RUNTIME = "claude-code-ollama-bridge";

const BridgeSuggestedEditSchema = z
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

const BridgeResponseSchema = z.object({
  summary: z.string().min(1).max(4_000),
  suggestedEdits: z.array(BridgeSuggestedEditSchema).max(5).default([])
});

export type AgentBridgeSuggestedEdit = z.infer<typeof BridgeSuggestedEditSchema>;

export type AgentBridgeStatus = "success" | "unavailable" | "failed" | "timeout" | "invalid_response";

export interface AgentBridgeRunResult {
  agentTrace: NonNullable<SupervisorReviewResult["agentTrace"]>;
  fallbackReason: string | null;
  model: string;
  rawResponse: string | null;
  status: AgentBridgeStatus;
  suggestedEdits: AgentBridgeSuggestedEdit[];
  summary: string;
}

export type AgentBridgeProcessRunner = (
  command: string,
  args: string[],
  options: {
    cwd: string;
    env: NodeJS.ProcessEnv;
    maxBuffer: number;
    timeout: number;
  }
) => Promise<{ stdout: string; stderr: string }>;

export interface AgentBridgeRunInput {
  evidenceChunks: KnowledgeChunk[];
  input: SupervisorReviewInput;
  profile: ReviewerProfile;
  rootPath: string;
  runtimeSettings: RuntimeSettings;
  source: string;
  sourceBacked: boolean;
}

interface AgentRunLog {
  backend: "claude_code";
  command: string;
  completedAt: string;
  cwdPolicy: "isolated_temp_directory";
  fallbackReason: string | null;
  model: string;
  permissionPolicy: "suggest_only" | "apply_after_approval";
  projectRootHash: string;
  runId: string;
  status: AgentBridgeStatus;
  stderr: string | null;
  stdout: string | null;
  summary: string;
  startedAt: string;
  timeoutMs: number;
}

function createId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function truncateMiddle(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  const half = Math.floor((maxLength - 20) / 2);
  return `${value.slice(0, half)}\n...[truncated]...\n${value.slice(-half)}`;
}

function extractJsonObject(rawResponse: string): unknown {
  const trimmed = rawResponse.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");

    if (start === -1 || end === -1 || end <= start) {
      throw new Error("Agent bridge response did not contain a JSON object.");
    }

    return JSON.parse(trimmed.slice(start, end + 1));
  }
}

function assertSafeRoot(rootPath: string): string {
  const root = resolve(rootPath);

  if (!root || root === sep) {
    throw new Error("Refusing to run an agent bridge without a specific project root.");
  }

  return root;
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

async function readExistingLog(rootPath: string, runId: string): Promise<string | null> {
  try {
    return await readFile(join(rootPath, INTERNAL_DIR, AGENT_RUN_LOG_DIR, `${runId}.json`), "utf8");
  } catch {
    return null;
  }
}

async function writeAgentRunLog(rootPath: string, log: AgentRunLog): Promise<void> {
  const logPath = join(rootPath, INTERNAL_DIR, AGENT_RUN_LOG_DIR, `${log.runId}.json`);
  const existing = await readExistingLog(rootPath, log.runId);

  if (existing) {
    return;
  }

  await writeTextFileAtomically(logPath, `${JSON.stringify(log, null, 2)}\n`);
}

function bridgePrompt(input: AgentBridgeRunInput): string {
  const evidenceContext =
    input.evidenceChunks.length > 0
      ? input.evidenceChunks
          .map((chunk, index) =>
            [
              `Evidence ${index + 1}: ${chunk.title}`,
              `Source: ${chunk.filePath}:${chunk.startLine}-${chunk.endLine}`,
              `Kind: ${chunk.kind}`,
              truncateMiddle(chunk.content, 1_600)
            ].join("\n")
          )
          .join("\n\n")
      : "No retrieved project evidence matched this request.";

  return [
    "You are the ScholarTeX supervisor agent bridge.",
    "Return one JSON object only. Do not use Markdown fences.",
    "Do not edit files, create files, run tools, or generate new manuscript ideas.",
    "You may suggest formatting, grammar, clarity, rephrasing of author-provided text, LaTeX structure, and evidence-check feedback.",
    "Every source change must be an approval-only suggested edit that preserves author intent.",
    "If an experimental claim is not supported by the retrieved project evidence, say what evidence is missing instead of inventing results.",
    "JSON schema:",
    '{"summary":"short supervisor summary","suggestedEdits":[{"filePath":"relative/path.tex","startLine":1,"endLine":1,"issueCategory":"clarity|evidence|formatting|grammar|integrity|latex|novelty|rephrase|structure|supervisor|venue_compliance","title":"short title","rationale":"why this helps","currentText":"exact existing text","replacementText":"proposed replacement","confidence":"low|medium|high"}]}',
    "",
    `Review profile: ${input.profile.name}`,
    `Active file: ${input.input.activeFilePath}`,
    `Source-backed answer mode: ${input.sourceBacked ? "yes" : "no"}`,
    `Runtime privacy guardrail: ${privateDataWarningForSettings(input.runtimeSettings) ?? "No external/cloud model warning detected for this runtime configuration."}`,
    `User request: ${input.input.userPrompt}`,
    "",
    "Retrieved project evidence:",
    truncateMiddle(evidenceContext, MAX_CONTEXT_CHARS),
    "",
    "Active source:",
    truncateMiddle(input.source, MAX_SOURCE_CHARS)
  ].join("\n");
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
    return "Selected Ollama model appears to be a cloud model; project context may leave the local machine.";
  }

  if (isNonLocalEndpoint) {
    return "Configured Ollama endpoint is not localhost; project context may leave this device.";
  }

  return null;
}

function bridgeArgs(input: AgentBridgeRunInput, prompt: string): string[] {
  return [
    "launch",
    "claude",
    "--model",
    input.runtimeSettings.ollamaModel,
    "--yes",
    "--",
    "-p",
    prompt
  ];
}

function unavailableTrace(input: {
  completedAt: string;
  detail: string;
  runId: string;
  startedAt: string;
}): NonNullable<SupervisorReviewResult["agentTrace"]> {
  return {
    runId: input.runId,
    runtime: BRIDGE_RUNTIME,
    intent: "external_agent_bridge",
    skillId: "claude-code-ollama",
    permissionPolicy: "suggest_only",
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    summary: "Claude Code/Ollama bridge was not used; native Ollama fallback should handle the request.",
    steps: [
      {
        label: "Bridge selected",
        status: "warning",
        detail: input.detail
      },
      {
        label: "Fallback",
        status: "pass",
        detail: "No project files were changed; continue through the native Ollama supervisor runtime."
      }
    ]
  };
}

function successTrace(input: {
  completedAt: string;
  editCount: number;
  privateDataWarning: string | null;
  runId: string;
  startedAt: string;
}): NonNullable<SupervisorReviewResult["agentTrace"]> {
  const permissionPolicy = input.editCount > 0 ? "apply_after_approval" : "suggest_only";

  return {
    runId: input.runId,
    runtime: BRIDGE_RUNTIME,
    intent: "external_agent_bridge",
    skillId: "claude-code-ollama",
    permissionPolicy,
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    summary:
      input.editCount > 0
        ? `Claude Code/Ollama bridge returned ${input.editCount} approval-only proposed edit${input.editCount === 1 ? "" : "s"}.`
        : "Claude Code/Ollama bridge completed without source edit proposals.",
    steps: [
      {
        label: "Project context prepared",
        status: "pass",
        detail: "Passed bounded active source and retrieved evidence through the prompt instead of exposing the project as a writable working directory."
      },
      {
        label: "Headless agent run",
        status: "pass",
        detail: "Ran Claude Code through Ollama in non-interactive mode with a timeout and bounded output capture."
      },
      {
        label: "Privacy boundary",
        status: input.privateDataWarning ? "warning" : "pass",
        detail: input.privateDataWarning ?? "Bridge runtime uses a local Ollama endpoint and a non-cloud model name."
      },
      {
        label: "Permission policy",
        status: "pass",
        detail:
          input.editCount > 0
            ? "Returned source changes as approval-only suggestion cards; no silent mutation was allowed."
            : "No source mutation was requested or performed."
      },
      {
        label: "Run log",
        status: "pass",
        detail: "Stored a rollback-safe agent run summary under the project-local .latexai directory."
      }
    ]
  };
}

async function defaultRunner(
  command: string,
  args: string[],
  options: {
    cwd: string;
    env: NodeJS.ProcessEnv;
    maxBuffer: number;
    timeout: number;
  }
): Promise<{ stdout: string; stderr: string }> {
  const output = await execFileAsync(command, args, options);
  return {
    stdout: output.stdout,
    stderr: output.stderr
  };
}

export async function runClaudeCodeAgentBridge(
  input: AgentBridgeRunInput,
  runner: AgentBridgeProcessRunner = defaultRunner
): Promise<AgentBridgeRunResult> {
  const rootPath = assertSafeRoot(input.rootPath);
  const startedAt = new Date().toISOString();
  const runId = createId([
    startedAt,
    input.input.activeFilePath,
    input.input.userPrompt,
    input.runtimeSettings.ollamaModel,
    input.runtimeSettings.agentBridgeCommand
  ]);
  const prompt = bridgePrompt(input);
  const command = input.runtimeSettings.agentBridgeCommand.trim();
  const args = bridgeArgs(input, prompt);
  const isolatedCwd = await mkdtemp(join(tmpdir(), "scholartex-agent-bridge-"));

  async function complete(status: AgentBridgeStatus, result: {
    fallbackReason: string | null;
    rawResponse: string | null;
    stderr: string | null;
    stdout: string | null;
    suggestedEdits: AgentBridgeSuggestedEdit[];
    summary: string;
  }): Promise<AgentBridgeRunResult> {
    const completedAt = new Date().toISOString();
    const agentTrace =
          status === "success"
        ? successTrace({
            completedAt,
            editCount: result.suggestedEdits.length,
            privateDataWarning: privateDataWarningForSettings(input.runtimeSettings),
            runId,
            startedAt
          })
        : unavailableTrace({
            completedAt,
            detail: result.fallbackReason ?? result.summary,
            runId,
            startedAt
          });

    await writeAgentRunLog(rootPath, {
      backend: "claude_code",
      command: [command, ...args.slice(0, 6), "<prompt>"].join(" "),
      completedAt,
      cwdPolicy: "isolated_temp_directory",
      fallbackReason: result.fallbackReason,
      model: input.runtimeSettings.ollamaModel,
      permissionPolicy: result.suggestedEdits.length > 0 ? "apply_after_approval" : "suggest_only",
      projectRootHash: createHash("sha256").update(rootPath).digest("hex").slice(0, 16),
      runId,
      status,
      stderr: result.stderr ? truncateMiddle(result.stderr, 8_000) : null,
      stdout: result.stdout ? truncateMiddle(result.stdout, 20_000) : null,
      summary: result.summary,
      startedAt,
      timeoutMs: input.runtimeSettings.agentRunTimeoutMs
    });

    return {
      agentTrace,
      fallbackReason: result.fallbackReason,
      model: `${BRIDGE_RUNTIME}:${input.runtimeSettings.ollamaModel}`,
      rawResponse: result.rawResponse,
      status,
      suggestedEdits: result.suggestedEdits,
      summary: result.summary
    };
  }

  try {
    if (!command) {
      return complete("unavailable", {
        fallbackReason: "Claude Code/Ollama bridge command is empty.",
        rawResponse: null,
        stderr: null,
        stdout: null,
        suggestedEdits: [],
        summary: "Claude Code/Ollama bridge command is empty."
      });
    }

    const output = await runner(command, args, {
      cwd: isolatedCwd,
      env: {
        ...process.env,
        ANTHROPIC_AUTH_TOKEN: "ollama",
        ANTHROPIC_API_KEY: "",
        ANTHROPIC_BASE_URL: input.runtimeSettings.ollamaBaseUrl,
        OLLAMA_HOST: input.runtimeSettings.ollamaBaseUrl
      },
      maxBuffer: MAX_BRIDGE_OUTPUT_BYTES,
      timeout: input.runtimeSettings.agentRunTimeoutMs
    });
    const rawResponse = output.stdout.trim();

    try {
      const parsed = BridgeResponseSchema.parse(extractJsonObject(rawResponse));
      return complete("success", {
        fallbackReason: null,
        rawResponse: truncateMiddle(rawResponse, 30_000),
        stderr: output.stderr,
        stdout: output.stdout,
        suggestedEdits: parsed.suggestedEdits,
        summary: parsed.summary
      });
    } catch (error) {
      return complete("invalid_response", {
        fallbackReason: error instanceof Error ? error.message : "Agent bridge returned invalid structured output.",
        rawResponse: truncateMiddle(rawResponse, 30_000),
        stderr: output.stderr,
        stdout: output.stdout,
        suggestedEdits: [],
        summary: "Claude Code/Ollama bridge returned invalid structured output."
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Claude Code/Ollama bridge failed.";
    const status = /timeout|timed out/i.test(message) ? "timeout" : "failed";

    return complete(status, {
      fallbackReason: message,
      rawResponse: null,
      stderr: message,
      stdout: null,
      suggestedEdits: [],
      summary: status === "timeout" ? "Claude Code/Ollama bridge timed out." : "Claude Code/Ollama bridge failed."
    });
  } finally {
    await rm(isolatedCwd, { recursive: true, force: true });
  }
}
