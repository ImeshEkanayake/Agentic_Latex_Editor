import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import { createAgentRuntimeService } from "./agentRuntimeService";

describe("agentRuntimeService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-agent-runtime-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("exposes a production skill registry for deterministic agent tasks", () => {
    const service = createAgentRuntimeService();

    expect(service.listSkills()).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: "latex-line-numbering",
        name: "LaTeX line numbering",
        intents: ["latex.add_line_numbers"]
      }),
      expect.objectContaining({
        id: "latex-package-insertion",
        name: "LaTeX package insertion",
        intents: ["latex.add_package"]
      }),
      expect.objectContaining({
        id: "latex-bibliography-style",
        name: "LaTeX bibliography style",
        intents: ["latex.bibliography_style"]
      }),
      expect.objectContaining({
        id: "latex-figure-scaffold",
        name: "LaTeX figure scaffold",
        intents: ["latex.figure_scaffold"]
      }),
      expect.objectContaining({
        id: "latex-table-scaffold",
        name: "LaTeX table scaffold",
        intents: ["latex.table_scaffold"]
      }),
      expect.objectContaining({
        id: "latex-compile-fix",
        name: "LaTeX compile fixer",
        intents: ["latex.compile_fix"]
      }),
      expect.objectContaining({
        id: "writing-integrity-guardrail",
        name: "Writing integrity guardrail",
        intents: ["writing.block_generation"]
      }),
      expect.objectContaining({
        id: "destructive-action-blocker",
        name: "Destructive action blocker",
        intents: ["guardrail.destructive_blocked"]
      }),
      expect.objectContaining({
        id: "template-venue-safety",
        name: "Template and venue safety",
        intents: ["template.manage"]
      })
    ]));
  });

  it("classifies and handles a line-numbering request as an approval-only LaTeX skill", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "AgentLineNumbers"
    });
    const mainPath = join(project.rootPath, project.mainFile);
    await writeFile(
      mainPath,
      [
        "\\documentclass{article}",
        "\\usepackage{graphicx}",
        "\\begin{document}",
        "\\input{sections/02_related_work}",
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    await mkdir(join(project.rootPath, "sections"), { recursive: true });
    await writeFile(
      join(project.rootPath, "sections/02_related_work.tex"),
      "\\section{Related Work}\nPosition the work against the closest baselines.\n",
      "utf8"
    );
    const service = createAgentRuntimeService();

    const result = await service.run({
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

    expect(result).toMatchObject({
      handled: true,
      intent: "latex.add_line_numbers",
      skillId: "latex-line-numbering"
    });
    expect(result.review).toMatchObject({
      status: "success",
      model: "scholartex-agent-runtime",
      agentTrace: {
        runtime: "scholartex-agent-runtime",
        intent: "latex.add_line_numbers",
        skillId: "latex-line-numbering",
        permissionPolicy: "apply_after_approval",
        steps: expect.arrayContaining([
          expect.objectContaining({
            label: "Intent routed",
            status: "pass"
          }),
          expect.objectContaining({
            label: "Permission policy",
            detail: expect.stringContaining("explicit user approval")
          })
        ])
      }
    });
    expect(result.review?.suggestedEdits).toHaveLength(1);
    expect(result.review?.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      startLine: 3,
      endLine: 3,
      title: "Enable side line numbers",
      confidence: "high",
      requiresApproval: true
    });
    expect(result.review?.suggestedEdits[0].replacementText).toBe(
      "\\usepackage{lineno}\n\\begin{document}\n\\linenumbers"
    );
    expect(result.review?.suggestedEdits[0].replacementText).not.toContain("\\begin{abstract}[line]");
    await expect(readFile(mainPath, "utf8")).resolves.not.toContain("\\usepackage{lineno}");
  });

  it("adds sanitized LaTeX packages to the main preamble without changing prose", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "AgentPackageInsertion"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      [
        "\\documentclass{article}",
        "\\usepackage{graphicx}",
        "\\begin{document}",
        "Author-written text.",
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Please add package hyperref to the preamble",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "latex.add_package",
      skillId: "latex-package-insertion"
    });
    expect(result.review?.suggestedEdits).toHaveLength(1);
    expect(result.review?.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      issueCategory: "latex",
      title: "Add hyperref package",
      currentText: "\\begin{document}",
      replacementText: "\\usepackage{hyperref}\n\\begin{document}",
      validation: {
        requiresCompile: true,
        mainFile: project.mainFile
      }
    });
    expect(result.review?.suggestedEdits[0].replacementText).not.toContain("\\usepackage{to}");
  });

  it("does not duplicate packages that already exist", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ExistingPackage"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      "\\documentclass{article}\n\\usepackage{graphicx,hyperref}\n\\begin{document}\nBody.\n\\end{document}\n",
      "utf8"
    );
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "add package hyperref",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "latex.add_package",
      skillId: "latex-package-insertion"
    });
    expect(result.review?.suggestedEdits).toEqual([]);
    expect(result.review?.summary).toContain("already includes");
  });

  it("updates an existing bibliography style in the main document", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "BibliographyStyle"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "Author-written text.",
        "\\bibliographystyle{plain}",
        "\\bibliography{references}",
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Change bibliography style to ACM-Reference-Format",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "latex.bibliography_style",
      skillId: "latex-bibliography-style"
    });
    expect(result.review?.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      startLine: 4,
      issueCategory: "formatting",
      currentText: "\\bibliographystyle{plain}",
      replacementText: "\\bibliographystyle{ACM-Reference-Format}",
      validation: {
        requiresCompile: true,
        mainFile: project.mainFile
      }
    });
  });

  it("inserts figure and table scaffolds with TODO placeholders only", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Scaffold"
    });
    const activeFilePath = "sections/03_experiments.tex";
    await mkdir(join(project.rootPath, "sections"), { recursive: true });
    await writeFile(join(project.rootPath, activeFilePath), "\\section{Experiments}\nAuthor-written setup.\n", "utf8");
    const service = createAgentRuntimeService();

    const figureResult = await service.run({
      rootPath: project.rootPath,
      activeFilePath,
      userPrompt: "insert a figure scaffold",
      draftContent: null,
      documentIndex: null
    });
    const tableResult = await service.run({
      rootPath: project.rootPath,
      activeFilePath,
      userPrompt: "insert a table scaffold",
      draftContent: null,
      documentIndex: null
    });

    expect(figureResult).toMatchObject({
      handled: true,
      intent: "latex.figure_scaffold",
      skillId: "latex-figure-scaffold"
    });
    expect(figureResult.review?.suggestedEdits[0].replacementText).toContain("\\begin{figure}[t]");
    expect(figureResult.review?.suggestedEdits[0].issueCategory).toBe("latex");
    expect(figureResult.review?.suggestedEdits[0].replacementText).toContain("TODO(author)");
    expect(figureResult.review?.suggestedEdits[0].replacementText).not.toContain("This figure shows");
    expect(figureResult.review?.suggestedEdits[0].validation).toMatchObject({
      requiresCompile: true,
      mainFile: "main.tex"
    });

    expect(tableResult).toMatchObject({
      handled: true,
      intent: "latex.table_scaffold",
      skillId: "latex-table-scaffold"
    });
    expect(tableResult.review?.suggestedEdits[0].replacementText).toContain("\\begin{table}[t]");
    expect(tableResult.review?.suggestedEdits[0].issueCategory).toBe("latex");
    expect(tableResult.review?.suggestedEdits[0].replacementText).toContain("TODO(author)");
    expect(tableResult.review?.suggestedEdits[0].replacementText).not.toContain("Result");
    expect(tableResult.review?.suggestedEdits[0].validation).toMatchObject({
      requiresCompile: true,
      mainFile: "main.tex"
    });
  });

  it("returns unhandled for generic supervisor review so the Ollama path can answer", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "UnhandledReview"
    });
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "How should I improve this paragraph?",
      draftContent: "\\section{Introduction}\nA draft claim.",
      documentIndex: null
    });

    expect(result).toEqual({
      handled: false,
      intent: "paper.review",
      skillId: null,
      review: null
    });
  });

  it("parses compile logs and proposes a minimal compile-validated package fix", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "CompileFix"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "\\begin{tabular}{ll}",
        "\\toprule",
        "A & B \\\\",
        "\\bottomrule",
        "\\end{tabular}",
        "\\end{document}",
        ""
      ].join("\n"),
      "utf8"
    );
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Compile Fixer mode: fix compile error\nmain.tex:4: Undefined control sequence.",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "latex.compile_fix",
      skillId: "latex-compile-fix"
    });
    expect(result.review?.summary).toContain("parsed the compile diagnostics");
    expect(result.review?.suggestedEdits).toHaveLength(1);
    expect(result.review?.suggestedEdits[0]).toMatchObject({
      filePath: project.mainFile,
      issueCategory: "latex",
      title: "Add compile dependency booktabs",
      currentText: "\\begin{document}",
      replacementText: "\\usepackage{booktabs}\n\\begin{document}",
      validation: {
        requiresCompile: true,
        mainFile: project.mainFile
      },
      requiresApproval: true
    });
    expect(result.review?.agentTrace).toMatchObject({
      intent: "latex.compile_fix",
      permissionPolicy: "apply_after_approval"
    });
  });

  it("keeps ambiguous compile fixes explanation-only", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "AmbiguousCompileFix"
    });
    await writeFile(
      join(project.rootPath, project.mainFile),
      "\\documentclass{article}\n\\begin{document}\n\\unknownauthorcommand\n\\end{document}\n",
      "utf8"
    );
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "compile failed\nmain.tex:3: Undefined control sequence.",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "latex.compile_fix",
      skillId: "latex-compile-fix"
    });
    expect(result.review?.suggestedEdits).toEqual([]);
    expect(result.review?.summary).toContain("explanation-only");
  });

  it("blocks requests to generate new manuscript text while allowing author-written text to be refined", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "WritingIntegrity"
    });
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Write a new abstract and contribution idea about differential privacy",
      draftContent: "\\begin{abstract}\n\n\\end{abstract}",
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "writing.block_generation",
      skillId: "writing-integrity-guardrail"
    });
    expect(result.review?.suggestedEdits).toEqual([]);
    expect(result.review?.summary).toContain("cannot generate new manuscript ideas");
  });

  it("blocks destructive source and project actions from chat", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "DestructiveGuardrail"
    });
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Delete the whole project and clear the audit logs",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "guardrail.destructive_blocked",
      skillId: "destructive-action-blocker"
    });
    expect(result.review?.suggestedEdits).toEqual([]);
    expect(result.review?.summary).toContain("blocked");
    expect(result.review?.agentTrace).toMatchObject({
      permissionPolicy: "suggest_only"
    });
  });

  it("keeps venue and template changes inside the verified template workflow", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "TemplateSafety"
    });
    const service = createAgentRuntimeService();

    const result = await service.run({
      rootPath: project.rootPath,
      activeFilePath: project.mainFile,
      userPrompt: "Switch this paper to the CVPR Overleaf template",
      draftContent: null,
      documentIndex: null
    });

    expect(result).toMatchObject({
      handled: true,
      intent: "template.manage",
      skillId: "template-venue-safety"
    });
    expect(result.review?.suggestedEdits).toEqual([]);
    expect(result.review?.summary).toContain("verified template dialog/cache flow");
    expect(result.review?.agentTrace).toMatchObject({
      permissionPolicy: "suggest_only"
    });
  });
});
