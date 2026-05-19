import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REVIEWER_PROFILE_BY_ID } from "../../shared/schemas/reviewerProfile";
import { createProjectFromTemplate } from "./projectService";
import { runClaudeCodeAgentBridge } from "./agentBridgeService";
import type { AgentBridgeProcessRunner } from "./agentBridgeService";

describe("agentBridgeService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-agent-bridge-test-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("runs Claude Code through Ollama headlessly and captures approval-only suggested edits", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "BridgeProject"
    });
    await writeFile(join(project.rootPath, "main.tex"), "\\section{Intro}\nThe results is stable.\n", "utf8");
    const runner = vi.fn<AgentBridgeProcessRunner>().mockResolvedValue({
      stderr: "agent warning",
      stdout: JSON.stringify({
        summary: "Grammar issue found.",
        suggestedEdits: [
          {
            filePath: "main.tex",
            startLine: 2,
            endLine: 2,
            issueCategory: "grammar",
            title: "Fix verb agreement",
            rationale: "The subject and verb do not agree.",
            currentText: "The results is stable.",
            replacementText: "The results are stable.",
            confidence: "high"
          }
        ]
      })
    });

    const result = await runClaudeCodeAgentBridge(
      {
        evidenceChunks: [
          {
            id: "evidence-1",
            filePath: "evidence/results.csv",
            kind: "csv",
            title: "Results",
            startLine: 1,
            endLine: 2,
            content: "model,accuracy\nours,0.81",
            score: 4
          }
        ],
        input: {
          rootPath: project.rootPath,
          activeFilePath: "main.tex",
          userPrompt: "Check grammar.",
          draftContent: null,
          documentIndex: null
        },
        profile: REVIEWER_PROFILE_BY_ID["generic-academic-paper"],
        rootPath: project.rootPath,
        runtimeSettings: {
          latexmkCommand: "latexmk",
          ollamaBaseUrl: "http://127.0.0.1:11434",
          ollamaModel: "qwen3.5",
          agentBackend: "claude_code",
          agentBridgeCommand: "ollama",
          agentRunTimeoutMs: 15_000
        },
        source: "\\section{Intro}\nThe results is stable.\n",
        sourceBacked: true
      },
      runner
    );

    expect(result).toMatchObject({
      status: "success",
      model: "claude-code-ollama-bridge:qwen3.5",
      summary: "Grammar issue found.",
      agentTrace: {
        runtime: "claude-code-ollama-bridge",
        permissionPolicy: "apply_after_approval"
      }
    });
    expect(result.suggestedEdits).toHaveLength(1);
    expect(result.suggestedEdits[0]).toMatchObject({
      issueCategory: "grammar",
      replacementText: "The results are stable."
    });
    expect(runner).toHaveBeenCalledWith(
      "ollama",
      expect.arrayContaining(["launch", "claude", "--model", "qwen3.5", "--yes", "--", "-p"]),
      expect.objectContaining({
        env: expect.objectContaining({
          ANTHROPIC_AUTH_TOKEN: "ollama",
          ANTHROPIC_BASE_URL: "http://127.0.0.1:11434"
        }),
        timeout: 15_000
      })
    );
    expect(runner.mock.calls[0]?.[2].cwd).not.toBe(project.rootPath);
    await expect(readFile(join(project.rootPath, "main.tex"), "utf8")).resolves.toContain("The results is stable.");

    const logRoot = join(project.rootPath, ".latexai", "agent-runs");
    const logs = await import("node:fs/promises").then((fs) => fs.readdir(logRoot));
    expect(logs).toHaveLength(1);
    await expect(readFile(join(logRoot, logs[0]!), "utf8")).resolves.toContain("\"status\": \"success\"");
  });

  it("records invalid bridge output as fallback-safe instead of producing edits", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "BridgeInvalid"
    });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    const runner = vi.fn<AgentBridgeProcessRunner>().mockResolvedValue({
      stderr: "",
      stdout: "not json"
    });

    const result = await runClaudeCodeAgentBridge(
      {
        evidenceChunks: [],
        input: {
          rootPath: project.rootPath,
          activeFilePath: "main.tex",
          userPrompt: "Review.",
          draftContent: null,
          documentIndex: null
        },
        profile: REVIEWER_PROFILE_BY_ID["generic-academic-paper"],
        rootPath: project.rootPath,
        runtimeSettings: {
          latexmkCommand: "latexmk",
          ollamaBaseUrl: "http://127.0.0.1:11434",
          ollamaModel: "qwen3.5",
          agentBackend: "claude_code",
          agentBridgeCommand: "ollama",
          agentRunTimeoutMs: 15_000
        },
        source: "\\section{Intro}\nBody.\n",
        sourceBacked: false
      },
      runner
    );

    expect(result.status).toBe("invalid_response");
    expect(result.suggestedEdits).toEqual([]);
    expect(result.fallbackReason).toContain("JSON object");
    expect(result.agentTrace.permissionPolicy).toBe("suggest_only");
  });
});
