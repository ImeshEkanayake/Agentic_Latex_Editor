import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { writeAgentAuditEvent } from "./agentAuditService";

describe("agentAuditService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-agent-audit-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("writes metadata-only agent audit events without prompt or source content", async () => {
    const event = await writeAgentAuditEvent({
      activeFilePath: "main.tex",
      evidenceChunkCount: 2,
      fallbackReason: null,
      intent: "paper.review",
      model: "llama3.1:8b",
      permissionPolicy: "apply_after_approval",
      privateDataWarning: null,
      reviewStatus: "success",
      rootPath: temporaryRoot,
      runtime: "native-ollama-supervisor",
      skillId: null,
      source: "\\section{Secret}\nPrivate unpublished result.\n",
      sourceBacked: true,
      suggestedEditCount: 1,
      userPrompt: "Review my private unpublished result."
    });

    const raw = await readFile(join(temporaryRoot, ".latexai", "agent-audit", `${event.runId}.json`), "utf8");
    expect(raw).toContain("\"permissionPolicy\": \"apply_after_approval\"");
    expect(raw).toContain("\"sourceHash\"");
    expect(raw).toContain("\"userPromptHash\"");
    expect(raw).not.toContain("Private unpublished result");
    expect(raw).not.toContain("Review my private");
  });
});
