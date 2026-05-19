import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import { reindexKnowledge, retrieveKnowledge } from "./knowledgeService";

describe("knowledgeService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-knowledge-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("indexes Markdown, README, CSV, JSON, code, and PDF text-layer evidence with bounded chunks", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "KnowledgeIndex"
    });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(
      join(project.rootPath, "evidence", "notes.md"),
      "# Experiment Notes\n\nThe ablation shows a stable accuracy gain.",
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "evidence", "results.csv"),
      "model,accuracy\nbaseline,0.72\nours,0.81\n",
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "evidence", "metrics.json"),
      JSON.stringify({ fairness_gap: 0.04, attack_auc: 0.62 }),
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "evidence", "run.log"),
      "epoch=4 accuracy=0.81 fairness_gap=0.04\n",
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "README"),
      "# Project README\n\nImplementation notes describe the private analytics pipeline.",
      "utf8"
    );
    await mkdir(join(project.rootPath, "sections"), { recursive: true });
    await writeFile(
      join(project.rootPath, "sections", "03_experiments.tex"),
      "\\section{Experiments}\nThe author reports the private analytics evaluation setup.\n",
      "utf8"
    );
    await mkdir(join(project.rootPath, "src"), { recursive: true });
    await writeFile(
      join(project.rootPath, "src", "experiment.py"),
      "def run_experiment():\n    return {'accuracy': 0.81, 'fairness_gap': 0.04}\n",
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "evidence", "paper.pdf"),
      "%PDF-1.4\n1 0 obj\n<<>>\nstream\nBT (Differential privacy experiment evidence) Tj ET\nendstream\nendobj\n",
      "utf8"
    );

    const index = await reindexKnowledge({ rootPath: project.rootPath });

    expect(index.files.map((file) => file.filePath)).toEqual(expect.arrayContaining([
      "README",
      "evidence/run.log",
      "evidence/metrics.json",
      "evidence/notes.md",
      "evidence/paper.pdf",
      "evidence/README.md",
      "evidence/results.csv",
      "main.tex",
      "sections/01_introduction.tex",
      "sections/02_method.tex",
      "sections/03_experiments.tex",
      "src/experiment.py"
    ]));
    expect(index.files.find((file) => file.filePath === "sections/03_experiments.tex")).toMatchObject({ kind: "text" });
    expect(index.files.find((file) => file.filePath === "src/experiment.py")).toMatchObject({ kind: "code" });
    expect(index.files.find((file) => file.filePath === "evidence/paper.pdf")).toMatchObject({ kind: "pdf" });
    expect(index.chunks.length).toBeGreaterThanOrEqual(3);
    expect(index.warnings.some((warning) => warning.filePath === "evidence/paper.pdf")).toBe(true);
  });

  it("retrieves evidence chunks using deterministic lexical scoring", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "KnowledgeRetrieve"
    });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(
      join(project.rootPath, "evidence", "results.csv"),
      "model,accuracy\nbaseline,0.72\nours,0.81\n",
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "evidence", "unrelated.txt"),
      "This note is about bibliography cleanup.",
      "utf8"
    );

    const result = await retrieveKnowledge({
      rootPath: project.rootPath,
      query: "accuracy improvement over baseline",
      activeFilePath: "sections/03_experiments.tex",
      maxChunks: 2
    });

    expect(result.chunks[0]).toMatchObject({
      filePath: "evidence/results.csv",
      kind: "csv"
    });
    expect(result.chunks[0].score).toBeGreaterThan(0);
    expect(result.sourceBacked).toBe(true);
  });

  it("marks retrieval as missing-evidence when no indexed source matches", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "KnowledgeMissingEvidence"
    });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(join(project.rootPath, "evidence", "notes.md"), "# Notes\n\nOnly baseline setup is documented.", "utf8");

    const result = await retrieveKnowledge({
      rootPath: project.rootPath,
      query: "quantum frobnication throughput",
      activeFilePath: "main.tex",
      maxChunks: 2
    });

    expect(result.sourceBacked).toBe(false);
    expect(result.chunks).toEqual([]);
    expect(result.warnings.some((warning) => warning.message.includes("No indexed project evidence matched"))).toBe(true);
  });

  it("warns and skips oversized evidence files", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "KnowledgeLimits"
    });
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(join(project.rootPath, "evidence", "large.txt"), "x".repeat(1_100_000), "utf8");

    const index = await reindexKnowledge({ rootPath: project.rootPath });

    expect(index.files.map((file) => file.filePath)).not.toContain("evidence/large.txt");
    expect(index.warnings.some((warning) => warning.message.includes("was skipped"))).toBe(true);
  });

  it("ignores extracted official template source files during knowledge indexing", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "KnowledgeOfficialTemplateNoise"
    });
    await mkdir(join(project.rootPath, "official-templates", "acm-acmart-ctan", "source"), { recursive: true });
    await writeFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "source", "README.md"),
      "# Publisher Sample\n\nThis is template package documentation, not project evidence.",
      "utf8"
    );
    await mkdir(join(project.rootPath, "official-templates", "acm-acmart-ctan"), { recursive: true });
    await writeFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "README.md"),
      "# Official Template Source\n\nThis project-level source note is safe to index.",
      "utf8"
    );

    const index = await reindexKnowledge({ rootPath: project.rootPath });
    const indexedPaths = index.files.map((file) => file.filePath);

    expect(indexedPaths).toContain("official-templates/acm-acmart-ctan/README.md");
    expect(indexedPaths).not.toContain("official-templates/acm-acmart-ctan/source/README.md");
  });
});
