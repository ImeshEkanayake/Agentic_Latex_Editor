import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import { reindexDocument } from "./documentParserService";

const execFileAsync = promisify(execFile);

describe("documentParserService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-index-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("indexes sections, citations, bibliography entries, labels, and references", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Indexed"
    });
    await writeFile(
      join(project.rootPath, "sections", "01_introduction.tex"),
      [
        "\\section{Introduction}",
        "This section cites prior work \\cite{example2026} and references Figure~\\ref{fig:overview}.",
        "\\label{sec:introduction}",
        "\\begin{figure}",
        "\\caption{Overview}",
        "\\label{fig:overview}",
        "\\end{figure}"
      ].join("\n"),
      "utf8"
    );

    const index = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(index.sections.some((section) => section.title === "Introduction")).toBe(true);
    expect(index.citations.some((citation) => citation.key === "example2026")).toBe(true);
    expect(index.bibliographyEntries.some((entry) => entry.key === "example2026")).toBe(true);
    expect(index.labels.some((label) => label.key === "fig:overview")).toBe(true);
    expect(index.references.some((reference) => reference.key === "fig:overview")).toBe(true);
    expect(index.sections.every((section) => section.contentHash)).toBe(true);
    expect(index.diagnostics).toHaveLength(0);
  });

  it("indexes equations, figures, tables, variables, section hashes, and persists a SQLite database", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "RichIndex"
    });
    await writeFile(
      join(project.rootPath, "sections", "02_method.tex"),
      [
        "\\section{Method}",
        "We optimize $L = x + \\alpha$ over batches.",
        "\\begin{equation}",
        "y = mx + b",
        "\\label{eq:line}",
        "\\end{equation}",
        "\\begin{figure}",
        "\\caption{System overview}",
        "\\label{fig:system}",
        "\\end{figure}",
        "\\begin{table}",
        "\\caption{Ablation results}",
        "\\label{tab:ablation}",
        "\\end{table}",
        "This method section includes enough explanatory content to avoid the empty-section diagnostic."
      ].join("\n"),
      "utf8"
    );

    const index = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(index.equations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          environment: "equation",
          label: "eq:line",
          filePath: "sections/02_method.tex"
        })
      ])
    );
    expect(index.figures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          caption: "System overview",
          label: "fig:system"
        })
      ])
    );
    expect(index.tables).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          caption: "Ablation results",
          label: "tab:ablation"
        })
      ])
    );
    expect(index.variables).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "L" }),
        expect.objectContaining({ name: "\\alpha" }),
        expect.objectContaining({ name: "x" })
      ])
    );
    expect(index.sections.find((section) => section.title === "Method")?.contentHash).toMatch(/^[a-f0-9]{64}$/u);
    expect(index.metadataDatabase).toMatchObject({
      kind: "sqlite",
      tableCount: 14
    });
    await expect(stat(index.metadataDatabase?.path ?? "")).resolves.toMatchObject({ size: expect.any(Number) });

    const { stdout } = await execFileAsync("sqlite3", [
      index.metadataDatabase?.path ?? "",
      "SELECT COUNT(*) FROM equations; SELECT COUNT(*) FROM figures; SELECT COUNT(*) FROM tables_indexed; SELECT COUNT(*) FROM variables;"
    ]);
    expect(stdout.trim().split(/\r?\n/u)).toEqual(["1", "1", "1", expect.stringMatching(/^[1-9][0-9]*$/u)]);
  });

  it("flags missing citations, missing references, duplicate labels, and acronym order issues", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Diagnostics"
    });
    await writeFile(
      join(project.rootPath, "sections", "01_introduction.tex"),
      [
        "\\section{Introduction}",
        "This section uses CNN before the acronym is defined and cites \\cite{missing2026}.",
        "It also points to Figure~\\ref{fig:missing}.",
        "\\newacronym{cnn}{CNN}{Convolutional Neural Network}",
        "\\label{sec:duplicate}"
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "sections", "02_method.tex"),
      "\\section{Method}\n\\label{sec:duplicate}\nMethod details are intentionally brief.\n",
      "utf8"
    );

    const index = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });
    const messages = index.diagnostics.map((diagnostic) => diagnostic.message);

    expect(messages.some((message) => message.includes("missing2026"))).toBe(true);
    expect(messages.some((message) => message.includes("fig:missing"))).toBe(true);
    expect(messages.some((message) => message.includes("sec:duplicate"))).toBe(true);
    expect(messages.some((message) => message.includes("CNN"))).toBe(true);
  });

  it("rejects a main file path that escapes the project root", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "SafeIndex"
    });

    await expect(
      reindexDocument({
        rootPath: project.rootPath,
        mainFile: "../main.tex"
      })
    ).rejects.toThrow("inside the project");
  });

  it("does not index extracted official template source files as manuscript files", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "OfficialTemplateNoise"
    });
    await mkdir(join(project.rootPath, "official-templates", "acm-acmart-ctan", "source", "sample"), {
      recursive: true
    });
    await writeFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "source", "sample", "sample.tex"),
      "\\section{Publisher Sample}\nThis cites \\cite{publisherSample}.\n",
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "source", "sample", "sample.bib"),
      "@article{publisherSample,title={Publisher Sample}}\n",
      "utf8"
    );

    const index = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(index.files.some((filePath) => filePath.includes("official-templates"))).toBe(false);
    expect(index.sections.some((section) => section.title === "Publisher Sample")).toBe(false);
    expect(index.citations.some((citation) => citation.key === "publisherSample")).toBe(false);
  });
});
