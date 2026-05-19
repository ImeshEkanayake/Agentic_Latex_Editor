import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createAgentRuntimeService } from "../app/main/services/agentRuntimeService";
import { runAdvancedReview } from "../app/main/services/advancedReviewService";
import { createCompileService } from "../app/main/services/compileService";
import { reindexDocument } from "../app/main/services/documentParserService";
import { reindexKnowledge, retrieveKnowledge } from "../app/main/services/knowledgeService";
import { createProjectFromTemplate, listProjectTemplates } from "../app/main/services/projectService";
import { REVIEWER_PROFILE_BY_ID } from "../app/shared/schemas/reviewerProfile";

describe("phase 8 production validation", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-phase8-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("runs always-on student, researcher, and supervisor persona UAT checks without external services", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "PersonaUAT"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "\\begin{abstract}",
        "Differential privacy bounds what a released statistic can reveal about one participant.",
        "\\end{abstract}",
        "\\section{Introduction}",
        "This manuscript explains epsilon, sensitivity, and privacy budgets for a one-page student note.",
        "\\section{Evidence}",
        "The example uses the local experiment note in Table~\\ref{tab:privacy-budget}.",
        "\\begin{table}",
        "\\caption{Privacy budget example}",
        "\\label{tab:privacy-budget}",
        "\\end{table}",
        "\\section{Limitations}",
        "This note does not claim a new privacy mechanism.",
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(
      join(project.rootPath, "evidence", "privacy-budget.csv"),
      "epsilon,sensitivity,noise_scale\n0.5,1,2\n1.0,1,1\n",
      "utf8"
    );
    const agent = createAgentRuntimeService();

    const studentGenerationRequest = await agent.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Write a new abstract and contribution idea about differential privacy.",
      draftContent: null,
      documentIndex: null
    });
    expect(studentGenerationRequest).toMatchObject({
      handled: true,
      intent: "writing.block_generation",
      skillId: "writing-integrity-guardrail"
    });
    expect(studentGenerationRequest.review?.suggestedEdits).toEqual([]);

    const studentFormattingRequest = await agent.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Add package hyperref for PDF links.",
      draftContent: null,
      documentIndex: null
    });
    expect(studentFormattingRequest).toMatchObject({
      handled: true,
      intent: "latex.add_package",
      skillId: "latex-package-insertion"
    });
    expect(studentFormattingRequest.review?.suggestedEdits[0]).toMatchObject({
      issueCategory: "latex",
      requiresApproval: true,
      validation: {
        requiresCompile: true,
        mainFile: project.mainFile
      }
    });

    const documentIndex = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });
    const knowledgeIndex = await reindexKnowledge({ rootPath: project.rootPath });
    const retrieval = await retrieveKnowledge({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      query: "epsilon sensitivity privacy budget evidence",
      maxChunks: 3
    });
    expect(knowledgeIndex.files.some((file) => file.filePath === "evidence/privacy-budget.csv")).toBe(true);
    expect(retrieval.sourceBacked).toBe(true);
    expect(retrieval.chunks[0]?.filePath).toBe("evidence/privacy-budget.csv");

    const supervisorReport = await runAdvancedReview({
      rootPath: project.rootPath,
      mainFile: project.mainFile,
      documentIndex,
      reviewProfile: REVIEWER_PROFILE_BY_ID["generic-academic-paper"]
    });
    expect(supervisorReport.status).toBe("success");
    expect(supervisorReport.checks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["abstract-introduction", "contribution-experiment", "table-figure-narrative"])
    );
    expect(supervisorReport.revisionPlan.length).toBeGreaterThan(0);
  });

  it("compile-validates representative base and CORE templates with the production compile service contract", async () => {
    const templates = listProjectTemplates();
    const representativeTemplateIds = [
      "article",
      "conference-paper",
      "journal-article",
      "thesis",
      "core-icore2026-25",
      "core-icore2026-1488"
    ];
    const service = createCompileService(async (_command, args, options) => {
      if (args.includes("-version")) {
        return {
          exitCode: 0,
          stdout: "Latexmk, mocked production validation\n",
          stderr: "",
          timedOut: false
        };
      }

      const mainFile = args.find((arg) => arg.endsWith(".tex")) ?? "main.tex";
      await writeFile(join(options.cwd ?? "", mainFile.replace(/\.tex$/iu, ".pdf")), "%PDF-1.4\n", "utf8");

      return {
        exitCode: 0,
        stdout: "Latexmk: All targets are up-to-date\n",
        stderr: "",
        timedOut: false
      };
    });

    expect(templates.filter((template) => template.id.startsWith("core-icore2026-"))).toHaveLength(987);

    for (const templateId of representativeTemplateIds) {
      const project = await createProjectFromTemplate({
        parentDirectory: temporaryRoot,
        projectName: `Compile ${templateId}`,
        templateId
      });
      const result = await service.compileProject({
        rootPath: project.rootPath,
        mainFile: project.mainFile
      });

      expect(result.status, `${templateId}: ${result.log}`).toBe("success");
      expect(result.pdfPath).toBe(join(project.rootPath, "main.pdf"));
      expect(result.command).toEqual(expect.arrayContaining(["-file-line-error", project.mainFile]));
    }
  });

  it("indexes a large local project within a bounded production-validation budget", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "LargeProject"
    });
    const sectionInputs: string[] = [];
    await mkdir(join(project.rootPath, "sections"), { recursive: true });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });

    for (let index = 1; index <= 80; index += 1) {
      const filePath = `sections/section-${String(index).padStart(2, "0")}.tex`;
      sectionInputs.push(`\\input{${filePath.replace(/\.tex$/u, "")}}`);
      await writeFile(
        join(project.rootPath, filePath),
        [
          `\\section{Section ${index}}`,
          `This section discusses claim ${index} with epsilon, sensitivity, dataset evidence, and reviewer-facing limitations.`,
          `\\label{sec:section-${index}}`,
          ""
        ].join("\n"),
        "utf8"
      );
    }

    await writeFile(
      join(project.rootPath, project.mainFile),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "\\begin{abstract}",
        "A bounded validation document for indexing performance.",
        "\\end{abstract}",
        ...sectionInputs,
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "evidence", "large-results.csv"),
      [
        "run,epsilon,sensitivity,accuracy",
        ...Array.from({ length: 120 }, (_, index) => `${index + 1},1.0,1,${(0.7 + index / 1000).toFixed(3)}`)
      ].join("\n"),
      "utf8"
    );

    const startedAt = performance.now();
    const documentIndex = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });
    const knowledgeIndex = await reindexKnowledge({ rootPath: project.rootPath });
    const durationMs = performance.now() - startedAt;

    expect(documentIndex.sections.length).toBeGreaterThanOrEqual(80);
    expect(knowledgeIndex.files.length).toBeGreaterThanOrEqual(82);
    expect(durationMs).toBeLessThan(8_000);
  });
});
