import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

const INTERNAL_DIR = ".latexai";
const AGENT_AUDIT_DIR = "agent-audit";

export interface AgentAuditEvent {
  activeFilePath: string;
  completedAt: string;
  evidenceChunkCount: number;
  fallbackReason: string | null;
  intent: string;
  model: string | null;
  permissionPolicy: "read_only" | "suggest_only" | "apply_after_approval";
  privateDataWarning: string | null;
  projectRootHash: string;
  reviewStatus: string;
  runId: string;
  runtime: string;
  skillId: string | null;
  sourceBacked: boolean | null;
  sourceHash: string | null;
  startedAt: string;
  suggestedEditCount: number;
  userPromptHash: string;
}

export interface WriteAgentAuditEventInput {
  activeFilePath: string;
  completedAt?: string;
  evidenceChunkCount?: number;
  fallbackReason?: string | null;
  intent: string;
  model: string | null;
  permissionPolicy: AgentAuditEvent["permissionPolicy"];
  privateDataWarning?: string | null;
  reviewStatus: string;
  rootPath: string;
  runId?: string | null;
  runtime: string;
  skillId?: string | null;
  source?: string | null;
  sourceBacked?: boolean | null;
  startedAt?: string;
  suggestedEditCount: number;
  userPrompt: string;
}

function assertSafeRoot(rootPath: string): string {
  const root = resolve(rootPath);

  if (!root || root === sep) {
    throw new Error("Refusing to write agent audit logs without a specific project root.");
  }

  return root;
}

function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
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

export async function writeAgentAuditEvent(input: WriteAgentAuditEventInput): Promise<AgentAuditEvent> {
  const rootPath = assertSafeRoot(input.rootPath);
  const startedAt = input.startedAt ?? new Date().toISOString();
  const completedAt = input.completedAt ?? new Date().toISOString();
  const runId =
    input.runId ??
    hashValue([
      startedAt,
      completedAt,
      input.activeFilePath,
      input.intent,
      input.runtime,
      input.userPrompt
    ].join("|"));
  const event: AgentAuditEvent = {
    activeFilePath: input.activeFilePath,
    completedAt,
    evidenceChunkCount: input.evidenceChunkCount ?? 0,
    fallbackReason: input.fallbackReason ?? null,
    intent: input.intent,
    model: input.model,
    permissionPolicy: input.permissionPolicy,
    privateDataWarning: input.privateDataWarning ?? null,
    projectRootHash: hashValue(rootPath),
    reviewStatus: input.reviewStatus,
    runId,
    runtime: input.runtime,
    skillId: input.skillId ?? null,
    sourceBacked: input.sourceBacked ?? null,
    sourceHash: input.source ? hashValue(input.source) : null,
    startedAt,
    suggestedEditCount: input.suggestedEditCount,
    userPromptHash: hashValue(input.userPrompt)
  };
  const logPath = join(rootPath, INTERNAL_DIR, AGENT_AUDIT_DIR, `${runId}.json`);

  await writeTextFileAtomically(logPath, `${JSON.stringify(event, null, 2)}\n`);
  return event;
}
