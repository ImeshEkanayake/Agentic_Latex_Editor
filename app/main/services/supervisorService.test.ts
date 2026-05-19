import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CompileResult } from "../../shared/schemas/compile";
import { REVIEWER_PROFILE_BY_ID } from "../../shared/schemas/reviewerProfile";
import { createProjectFromTemplate } from "./projectService";
import { createSupervisorService } from "./supervisorService";

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

function compileResult(input: {
  mainFile: string;
  rootPath: string;
  status: CompileResult["status"];
  diagnosticCount?: number;
}): CompileResult {
  const now = new Date().toISOString();
  return {
    status: input.status,
    rootPath: input.rootPath,
    mainFile: input.mainFile,
    pdfPath: input.status === "success" ? join(input.rootPath, input.mainFile.replace(/\.tex$/i, ".pdf")) : null,
    command: ["latexmk", "-pdf", input.mainFile],
    durationMs: 12,
    startedAt: now,
    finishedAt: now,
    stdout: "",
    stderr: "",
    log: "",
    diagnostics: Array.from({ length: input.diagnosticCount ?? 0 }, (_, index) => ({
      id: `diagnostic-${index + 1}`,
      severity: "error" as const,
      category: "compiler" as const,
      filePath: input.mainFile,
      line: null,
      message: "Compile validation diagnostic.",
      raw: "Compile validation diagnostic."
    }))
  };
}

describe("supervisorService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-supervisor-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("reports local Ollama availability and selects a model", async () => {
    const service = createSupervisorService(async (input) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      return jsonResponse({
        models: [{ name: "llama3.1:8b" }, { name: "mistral:7b" }]
      });
    });

    await expect(service.checkOllama()).resolves.toEqual({
      available: true,
      baseUrl: "http://127.0.0.1:11434",
      version: "0.5.1",
      models: ["llama3.1:8b", "mistral:7b"],
      selectedModel: "llama3.1:8b",
      message: null
    });
  });

  it("uses saved Ollama URL and model settings for local model checks", async () => {
    const requestedUrls: string[] = [];
    const service = createSupervisorService(
      async (input) => {
        const url = String(input);
        requestedUrls.push(url);

        if (url.endsWith("/api/version")) {
          return jsonResponse({ version: "0.6.0" });
        }

        return jsonResponse({
          models: [{ name: "llama3.1:8b" }, { name: "mistral:7b" }]
        });
      },
      "http://ignored.local:11434",
      async () => ({
        latexmkCommand: "latexmk",
        ollamaBaseUrl: "http://localhost:11555/",
        ollamaModel: "mistral:7b",
        agentBackend: "native_ollama",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 60_000
      })
    );

    await expect(service.checkOllama()).resolves.toMatchObject({
      available: true,
      baseUrl: "http://localhost:11555",
      selectedModel: "mistral:7b"
    });
    expect(requestedUrls).toContain("http://localhost:11555/api/version");
    expect(requestedUrls).toContain("http://localhost:11555/api/tags");
  });

  it("returns tool_missing when Ollama cannot be reached", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "NoOllama"
    });
    const service = createSupervisorService(async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:11434");
    });

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review the introduction",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null
    });

    expect(review.status).toBe("tool_missing");
    expect(review.suggestedEdits).toEqual([]);
    expect(review.summary).toContain("Local Ollama is not reachable");
  });

  it("routes LaTeX line-number requests to a deterministic main.tex edit without Ollama", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "LineNumberRequest"
    });
    const mainPath = join(project.rootPath, project.mainFile);
    const mainSource = [
      "\\documentclass{article}",
      "\\usepackage{graphicx}",
      "\\begin{document}",
      "\\input{sections/02_related_work}",
      "\\end{document}",
      ""
    ].join("\n");
    await writeFile(mainPath, mainSource, "utf8");
    await mkdir(join(project.rootPath, "sections"), { recursive: true });
    await writeFile(
      join(project.rootPath, "sections/02_related_work.tex"),
      "\\section{Related Work}\nPosition the work against the closest baselines.\n",
      "utf8"
    );
    const fetchMock = vi.fn(async () => {
      throw new Error("Ollama should not be called for deterministic LaTeX operations.");
    });
    const service = createSupervisorService(fetchMock);

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: "sections/02_related_work.tex",
      userPrompt: "I asked can you do changes to the latex so that we can addd line number in side",
      draftContent: "\\section{Related Work}\nPosition the work against the closest baselines.\n",
      documentIndex: {
        rootPath: project.rootPath,
        mainFile: project.mainFile,
        indexedAt: new Date().toISOString(),
        files: [project.mainFile, "sections/02_related_work.tex"],
        sections: [],
        citations: [],
        bibliographyEntries: [],
        labels: [],
        references: [],
        acronymDefinitions: [],
        acronymOccurrences: [],
        diagnostics: []
      }
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(review).toMatchObject({
      status: "success",
      model: "scholartex-agent-runtime"
    });
    expect(review.summary).toContain("LaTeX implementation request");
    expect(review.suggestedEdits).toHaveLength(1);
    expect(review.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      startLine: 3,
      endLine: 3,
      title: "Enable side line numbers",
      confidence: "high",
      requiresApproval: true
    });
    expect(review.suggestedEdits[0].replacementText).toBe(
      "\\usepackage{lineno}\n\\begin{document}\n\\linenumbers"
    );
    expect(review.suggestedEdits[0].replacementText).not.toContain("\\begin{abstract}[line]");

    const applyResult = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: review.suggestedEdits[0]
    });

    await expect(readFile(mainPath, "utf8")).resolves.toContain(
      "\\usepackage{lineno}\n\\begin{document}\n\\linenumbers"
    );
    expect(applyResult.status).toBe("applied");
  });

  it("runs the full chat-to-approval edit flow with compile validation after apply", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ChatToEdit"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      "\\documentclass{article}\n\\begin{document}\n\\section{Intro}\nThe results are stable.\n\\end{document}\n",
      "utf8"
    );
    const fetchMock = vi.fn(async () => {
      throw new Error("Ollama should not be called for deterministic LaTeX chat-to-edit validation.");
    });
    const compileProject = vi.fn(async (input: { mainFile: string; rootPath: string }) =>
      compileResult({ mainFile: input.mainFile, rootPath: input.rootPath, status: "success" })
    );
    const service = createSupervisorService(
      fetchMock,
      "http://127.0.0.1:11434",
      undefined,
      compileProject
    );

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Please add line numbers on the side of the LaTeX document.",
      draftContent: null,
      documentIndex: null
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(review.status).toBe("success");
    expect(review.suggestedEdits).toHaveLength(1);
    expect(review.suggestedEdits[0]).toMatchObject({
      issueCategory: "latex",
      requiresApproval: true,
      validation: {
        requiresCompile: true,
        mainFile: project.mainFile
      }
    });

    const applyResult = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: review.suggestedEdits[0]!
    });

    expect(applyResult.status).toBe("applied");
    expect(applyResult.validation).toMatchObject({
      status: "passed",
      diagnosticCount: 0
    });
    expect(compileProject).toHaveBeenCalledWith({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });
    await expect(readFile(join(project.rootPath, project.mainFile), "utf8")).resolves.toContain("\\linenumbers");
  });

  it("refuses suggested edits that try to write outside the project", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "UnsafeSuggestedEdit"
    });
    const service = createSupervisorService(async () => jsonResponse({}));

    const result = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: {
        id: "unsafe-edit",
        filePath: "../outside.tex",
        startLine: 1,
        endLine: 1,
        issueCategory: "latex",
        title: "Unsafe edit",
        rationale: "This should be blocked.",
        currentText: "",
        replacementText: "unsafe",
        confidence: "high",
        requiresApproval: true
      }
    });

    expect(result.status).toBe("failed");
    expect(result.message).toContain("inside the project");
    await expect(readFile(join(temporaryRoot, "outside.tex"), "utf8")).rejects.toThrow();
  });

  it("does not duplicate lineno setup when line numbers are already enabled", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ExistingLineNumbers"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      [
        "\\documentclass{article}",
        "\\usepackage{lineno}",
        "\\begin{document}",
        "\\linenumbers",
        "Body.",
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    const fetchMock = vi.fn(async () => {
      throw new Error("Ollama should not be called for deterministic LaTeX operations.");
    });
    const service = createSupervisorService(fetchMock);

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "can we add line numbers on side",
      draftContent: null,
      documentIndex: null
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(review.status).toBe("success");
    expect(review.suggestedEdits).toEqual([]);
    expect(review.summary).toContain("already enables side line numbers");
  });

  it("validates model responses into approval-only source-linked suggestions", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Reviewable"
    });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(
      join(project.rootPath, "evidence", "results.csv"),
      "model,accuracy\nbaseline,0.72\nours,0.81\n",
      "utf8"
    );
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "llama3.1:8b" }] });
      }

      expect(init?.method).toBe("POST");
      expect(String(init?.body)).toContain("thesis and paper supervisor");
      expect(String(init?.body)).toContain("Review the contribution and accuracy baseline evidence");
      expect(String(init?.body)).toContain("CIKM / SIGIR / KDD");
      expect(String(init?.body)).toContain("Metric mismatch");
      expect(String(init?.body)).toContain("Retrieved project evidence");
      expect(String(init?.body)).toContain("Source-backed answer mode: yes");
      expect(String(init?.body)).toContain("baseline");
      expect(String(init?.body)).toContain("Do not generate new manuscript ideas");
      expect(String(init?.body)).toContain("grammar checks, phrasing, concision, clarity, formatting, and rephrasing");
      expect(String(init?.body)).toContain("Set issueCategory to one of");
      expect(String(init?.body)).toContain("venue_compliance");
      expect(String(init?.body)).toContain("Use clarity for hard-to-follow wording");

      return jsonResponse({
        model: "llama3.1:8b",
        response: JSON.stringify({
          summary: "The contribution needs a sharper evidence-backed claim.",
          suggestedEdits: [
            {
              filePath: project.mainFile,
              startLine: 2,
              endLine: 2,
              issueCategory: "evidence",
              title: "Sharpen contribution claim",
              rationale: "The current wording is too broad for a supervisor review.",
              currentText: "A draft claim.",
              replacementText: "This section should state the tested contribution and the evidence boundary.",
              confidence: "high"
            }
          ]
        })
      });
    });
    const service = createSupervisorService(fetchMock);

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review the contribution and accuracy baseline evidence",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null,
      reviewProfile: REVIEWER_PROFILE_BY_ID["cikm-sigir-kdd"]
    });

    expect(review.status).toBe("success");
    expect(review.model).toBe("llama3.1:8b");
    expect(review.reviewProfile?.id).toBe("cikm-sigir-kdd");
    expect(review.suggestedEdits).toHaveLength(1);
    expect(review.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      startLine: 2,
      endLine: 2,
      issueCategory: "evidence",
      requiresApproval: true,
      confidence: "high"
    });
    expect(review.reviewCache).toMatchObject({
      status: "miss",
      key: expect.any(String),
      storedAt: expect.any(String)
    });
  });

  it("uses the optional Claude Code/Ollama bridge before native Ollama when configured", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "BridgeConfigured"
    });
    await writeFile(join(project.rootPath, project.mainFile), "\\section{Intro}\nThe results is stable.\n", "utf8");
    const bridgeRun = vi.fn().mockResolvedValue({
      status: "success",
      model: "claude-code-ollama-bridge:qwen3.5",
      summary: "Bridge review found a grammar issue.",
      suggestedEdits: [
        {
          filePath: project.mainFile,
          startLine: 2,
          endLine: 2,
          issueCategory: "grammar",
          title: "Fix verb agreement",
          rationale: "The subject and verb do not agree.",
          currentText: "The results is stable.",
          replacementText: "The results are stable.",
          confidence: "high"
        }
      ],
      rawResponse: "{\"summary\":\"Bridge review found a grammar issue.\",\"suggestedEdits\":[]}",
      fallbackReason: null,
      agentTrace: {
        runId: "bridge-run-1",
        runtime: "claude-code-ollama-bridge",
        intent: "external_agent_bridge",
        skillId: "claude-code-ollama",
        permissionPolicy: "apply_after_approval",
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        summary: "Bridge returned approval-only edits.",
        steps: [
          {
            label: "Headless agent run",
            status: "pass",
            detail: "Ran with timeout."
          }
        ]
      }
    });
    const fetchMock = vi.fn(async () => jsonResponse({}));
    const service = createSupervisorService(
      fetchMock,
      "http://127.0.0.1:11434",
      async () => ({
        latexmkCommand: "latexmk",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "qwen3.5",
        agentBackend: "claude_code",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 20_000
      }),
      async (input) => compileResult({ mainFile: input.mainFile, rootPath: input.rootPath, status: "success" }),
      bridgeRun
    );

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Check grammar.",
      draftContent: null,
      documentIndex: null
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(bridgeRun).toHaveBeenCalledWith(
      expect.objectContaining({
        rootPath: project.rootPath,
        runtimeSettings: expect.objectContaining({
          agentBackend: "claude_code",
          agentBridgeCommand: "ollama"
        }),
        source: expect.stringContaining("The results is stable.")
      })
    );
    expect(review).toMatchObject({
      status: "success",
      model: "claude-code-ollama-bridge:qwen3.5",
      agentTrace: {
        runtime: "claude-code-ollama-bridge",
        permissionPolicy: "apply_after_approval"
      }
    });
    expect(review.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      issueCategory: "grammar",
      requiresApproval: true,
      replacementText: "The results are stable."
    });
    const auditFiles = await readdir(join(project.rootPath, ".latexai", "agent-audit"));
    expect(auditFiles).toHaveLength(1);
    await expect(readFile(join(project.rootPath, ".latexai", "agent-audit", auditFiles[0]!), "utf8")).resolves.toContain(
      "\"runtime\": \"claude-code-ollama-bridge\""
    );
  });

  it("falls back to native Ollama when the configured bridge cannot return structured edits", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "BridgeFallback"
    });
    const bridgeRun = vi.fn().mockResolvedValue({
      status: "invalid_response",
      model: "claude-code-ollama-bridge:qwen3.5",
      summary: "Bridge output was invalid.",
      suggestedEdits: [],
      rawResponse: "not json",
      fallbackReason: "Agent bridge response did not contain a JSON object.",
      agentTrace: {
        runId: "bridge-run-fallback",
        runtime: "claude-code-ollama-bridge",
        intent: "external_agent_bridge",
        skillId: "claude-code-ollama",
        permissionPolicy: "suggest_only",
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        summary: "Bridge fallback.",
        steps: [
          {
            label: "Fallback",
            status: "pass",
            detail: "Native Ollama should handle the request."
          }
        ]
      }
    });
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "qwen3.5" }] });
      }

      return jsonResponse({
        model: "qwen3.5",
        response: JSON.stringify({
          summary: "Native Ollama fallback review completed.",
          suggestedEdits: []
        })
      });
    });
    const service = createSupervisorService(
      fetchMock,
      "http://127.0.0.1:11434",
      async () => ({
        latexmkCommand: "latexmk",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "qwen3.5",
        agentBackend: "claude_code",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 20_000
      }),
      async (input) => compileResult({ mainFile: input.mainFile, rootPath: input.rootPath, status: "success" }),
      bridgeRun
    );

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review the paper.",
      draftContent: null,
      documentIndex: null
    });

    expect(bridgeRun).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalled();
    expect(review).toMatchObject({
      status: "success",
      model: "qwen3.5",
      summary: "Native Ollama fallback review completed."
    });
  });

  it("adds native Ollama trace and audit warning for cloud or non-local model settings", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "CloudWarning"
    });
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "glm-5:cloud" }] });
      }

      expect(String(init?.body)).toContain("Runtime privacy guardrail");
      expect(String(init?.body)).toContain("cloud model");
      return jsonResponse({
        model: "glm-5:cloud",
        response: JSON.stringify({
          summary: "Cloud model review completed with privacy warning.",
          suggestedEdits: []
        })
      });
    });
    const service = createSupervisorService(
      fetchMock,
      "https://ollama.example.com",
      async () => ({
        latexmkCommand: "latexmk",
        ollamaBaseUrl: "https://ollama.example.com",
        ollamaModel: "glm-5:cloud",
        agentBackend: "native_ollama",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 20_000
      })
    );

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review the evidence boundary.",
      draftContent: null,
      documentIndex: null
    });

    expect(review).toMatchObject({
      status: "success",
      model: "glm-5:cloud",
      agentTrace: {
        runtime: "native-ollama-supervisor",
        permissionPolicy: "suggest_only",
        steps: expect.arrayContaining([
          expect.objectContaining({
            label: "Privacy boundary",
            status: "warning"
          })
        ])
      }
    });
    const auditFiles = await readdir(join(project.rootPath, ".latexai", "agent-audit"));
    const auditLog = await readFile(join(project.rootPath, ".latexai", "agent-audit", auditFiles[0]!), "utf8");
    expect(auditLog).toContain("cloud model");
    expect(auditLog).toContain("\"permissionPolicy\": \"suggest_only\"");
  });

  it("accepts the full supervisor issue taxonomy from model responses", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "TaxonomyReviewable"
    });
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "llama3.1:8b" }] });
      }

      return jsonResponse({
        model: "llama3.1:8b",
        response: JSON.stringify({
          summary: "The section has clarity, novelty, and venue-fit concerns.",
          suggestedEdits: [
            {
              filePath: project.mainFile,
              startLine: 2,
              endLine: 2,
              issueCategory: "clarity",
              title: "Clarify the argument",
              rationale: "The sentence is hard to follow.",
              currentText: "A draft claim.",
              replacementText: "A draft claim with clearer author-provided wording.",
              confidence: "medium"
            },
            {
              filePath: project.mainFile,
              startLine: 2,
              endLine: 2,
              issueCategory: "novelty",
              title: "Name the novelty boundary",
              rationale: "The contribution is not positioned against prior work.",
              currentText: "A draft claim.",
              replacementText: "A draft claim that explicitly names the author-provided novelty boundary.",
              confidence: "low"
            },
            {
              filePath: project.mainFile,
              startLine: 2,
              endLine: 2,
              issueCategory: "venue_compliance",
              title: "Align with venue checklist",
              rationale: "The current sentence does not address the selected profile checklist.",
              currentText: "A draft claim.",
              replacementText: "A draft claim aligned with the selected venue checklist.",
              confidence: "medium"
            }
          ]
        })
      });
    });
    const service = createSupervisorService(fetchMock);

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review clarity novelty and venue fit",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null,
      reviewProfile: REVIEWER_PROFILE_BY_ID.springer
    });

    expect(review.reviewProfile?.id).toBe("springer");
    expect(review.suggestedEdits.map((edit) => edit.issueCategory)).toEqual([
      "clarity",
      "novelty",
      "venue_compliance"
    ]);
  });

  it("reuses cached supervisor feedback when the source, prompt, model, and index are unchanged", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "CachedReview"
    });
    let generateCalls = 0;
    const service = createSupervisorService(async (input, init) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "llama3.1:8b" }] });
      }

      generateCalls += 1;
      expect(init?.method).toBe("POST");
      return jsonResponse({
        model: "llama3.1:8b",
        response: JSON.stringify({
          summary: `Fresh review ${generateCalls}`,
          suggestedEdits: []
        })
      });
    });
    const reviewInput = {
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review this section",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null
    };

    const firstReview = await service.reviewProject(reviewInput);
    const secondReview = await service.reviewProject(reviewInput);

    expect(generateCalls).toBe(1);
    expect(firstReview.summary).toBe("Fresh review 1");
    expect(firstReview.reviewCache?.status).toBe("miss");
    expect(secondReview.summary).toBe("Fresh review 1");
    expect(secondReview.reviewCache).toMatchObject({
      status: "hit",
      key: firstReview.reviewCache?.key,
      storedAt: firstReview.reviewCache?.storedAt
    });
  });

  it("keeps venue profiles isolated in the review cache", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ProfileCachedReview"
    });
    let generateCalls = 0;
    const service = createSupervisorService(async (input) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "llama3.1:8b" }] });
      }

      generateCalls += 1;
      return jsonResponse({
        model: "llama3.1:8b",
        response: JSON.stringify({
          summary: `Profile review ${generateCalls}`,
          suggestedEdits: []
        })
      });
    });
    const baseInput = {
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review this section",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null
    };

    const genericReview = await service.reviewProject({
      ...baseInput,
      reviewProfile: REVIEWER_PROFILE_BY_ID["generic-academic-paper"]
    });
    const cikmReview = await service.reviewProject({
      ...baseInput,
      reviewProfile: REVIEWER_PROFILE_BY_ID["cikm-sigir-kdd"]
    });

    expect(generateCalls).toBe(2);
    expect(genericReview.summary).toBe("Profile review 1");
    expect(cikmReview.summary).toBe("Profile review 2");
    expect(genericReview.reviewCache?.key).not.toBe(cikmReview.reviewCache?.key);
  });

  it("returns invalid_response when the model violates the review contract", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "InvalidModelOutput"
    });
    const service = createSupervisorService(async (input) => {
      const url = String(input);

      if (url.endsWith("/api/version")) {
        return jsonResponse({ version: "0.5.1" });
      }

      if (url.endsWith("/api/tags")) {
        return jsonResponse({ models: [{ name: "llama3.1:8b" }] });
      }

      return jsonResponse({
        model: "llama3.1:8b",
        response: "Looks good overall."
      });
    });

    const review = await service.reviewProject({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Review the paper",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null
    });

    expect(review.status).toBe("invalid_response");
    expect(review.rawResponse).toBe("Looks good overall.");
    expect(review.suggestedEdits).toEqual([]);
  });

  it("applies a suggested edit atomically when the source text still matches", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ApplySuggestion"
    });
    const filePath = "sections/01_introduction.tex";
    const absolutePath = join(project.rootPath, filePath);
    await writeFile(absolutePath, "\\section{Introduction}\nOld contribution claim.\n", "utf8");
    const service = createSupervisorService();

    const result = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: {
        id: "edit-apply",
        filePath,
        startLine: 2,
        endLine: 2,
        issueCategory: "evidence",
        title: "Clarify contribution",
        rationale: "The contribution needs a precise evidence boundary.",
        currentText: "Old contribution claim.",
        replacementText: "New contribution claim with a clear evidence boundary.",
        confidence: "high",
        requiresApproval: true
      }
    });

    await expect(readFile(absolutePath, "utf8")).resolves.toContain(
      "New contribution claim with a clear evidence boundary."
    );
    expect(result).toMatchObject({
      status: "applied",
      filePath,
      editId: "edit-apply"
    });
    expect(result.content).toContain("New contribution claim");
  });

  it("runs compile validation after applying a structural suggested edit", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ValidatedApply"
    });
    const absolutePath = join(project.rootPath, project.mainFile);
    await writeFile(absolutePath, "\\documentclass{article}\n\\begin{document}\nBody.\n\\end{document}\n", "utf8");
    const compileProject = vi.fn(async () =>
      compileResult({
        rootPath: project.rootPath,
        mainFile: project.mainFile,
        status: "success"
      })
    );
    const service = createSupervisorService(undefined, undefined, undefined, compileProject);

    const result = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: {
        id: "edit-compile-validated",
        filePath: project.mainFile,
        startLine: 2,
        endLine: 2,
        issueCategory: "latex",
        title: "Add hyperref package",
        rationale: "Package changes should compile after approval.",
        currentText: "\\begin{document}",
        replacementText: "\\usepackage{hyperref}\n\\begin{document}",
        confidence: "high",
        requiresApproval: true,
        validation: {
          requiresCompile: true,
          mainFile: project.mainFile,
          reason: "Preamble package changes should compile after approval."
        }
      }
    });

    expect(compileProject).toHaveBeenCalledWith({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });
    expect(result).toMatchObject({
      status: "applied",
      validation: {
        status: "passed",
        diagnosticCount: 0
      }
    });
    expect(result.message).toContain("Compile validation passed");
  });

  it("keeps an applied structural edit when compile validation reports a build failure", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "FailedValidation"
    });
    const absolutePath = join(project.rootPath, project.mainFile);
    await writeFile(absolutePath, "\\documentclass{article}\n\\begin{document}\nBody.\n\\end{document}\n", "utf8");
    const service = createSupervisorService(undefined, undefined, undefined, async () =>
      compileResult({
        rootPath: project.rootPath,
        mainFile: project.mainFile,
        status: "failed",
        diagnosticCount: 2
      })
    );

    const result = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: {
        id: "edit-compile-failed",
        filePath: project.mainFile,
        startLine: 2,
        endLine: 2,
        issueCategory: "latex",
        title: "Add table scaffold",
        rationale: "Table scaffolds should compile after approval.",
        currentText: "\\begin{document}",
        replacementText: "\\begin{table}[t]\n\\end{table}\n\\begin{document}",
        confidence: "high",
        requiresApproval: true,
        validation: {
          requiresCompile: true,
          mainFile: project.mainFile,
          reason: "Table scaffolds should compile after approval."
        }
      }
    });

    await expect(readFile(absolutePath, "utf8")).resolves.toContain("\\begin{table}[t]");
    expect(result).toMatchObject({
      status: "applied",
      validation: {
        status: "failed",
        diagnosticCount: 2,
        diagnostics: expect.arrayContaining([
          expect.objectContaining({
            filePath: project.mainFile,
            message: "Compile validation diagnostic."
          })
        ])
      }
    });
    expect(result.message).toContain("compile validation failed");
  });

  it("returns a conflict without writing when the source text changed", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ApplyConflict"
    });
    const filePath = "sections/01_introduction.tex";
    const absolutePath = join(project.rootPath, filePath);
    await writeFile(absolutePath, "\\section{Introduction}\nCurrent source text.\n", "utf8");
    const service = createSupervisorService();

    const result = await service.applySuggestedEdit({
      rootPath: project.rootPath,
      edit: {
        id: "edit-conflict",
        filePath,
        startLine: 2,
        endLine: 2,
        issueCategory: "evidence",
        title: "Clarify contribution",
        rationale: "The contribution needs a precise evidence boundary.",
        currentText: "Old source text.",
        replacementText: "Replacement that should not be written.",
        confidence: "medium",
        requiresApproval: true
      }
    });

    await expect(readFile(absolutePath, "utf8")).resolves.toContain("Current source text.");
    expect(result).toMatchObject({
      status: "conflict",
      content: null
    });
  });
});
