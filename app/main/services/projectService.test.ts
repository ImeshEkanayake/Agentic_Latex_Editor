import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { zipSync, strToU8 } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createProjectEntry,
  createProjectFromTemplate,
  deleteProjectEntry,
  importProjectFromGitHubTemplate,
  importProjectFromTemplateZip,
  listProjectTemplates,
  openProject,
  readProjectFile,
  renameProjectEntry,
  saveProjectAsUserTemplate,
  saveProjectFile
} from "./projectService";

const originalTemplateCacheDirectory = process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR;
const originalUserTemplateDirectory = process.env.SCHOLARTEX_USER_TEMPLATE_DIR;

describe("projectService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-"));
    process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR = join(temporaryRoot, "official-cache");
    process.env.SCHOLARTEX_USER_TEMPLATE_DIR = join(temporaryRoot, "user-templates");
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
    vi.unstubAllGlobals();
    if (originalTemplateCacheDirectory) {
      process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR = originalTemplateCacheDirectory;
    } else {
      delete process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR;
    }
    if (originalUserTemplateDirectory) {
      process.env.SCHOLARTEX_USER_TEMPLATE_DIR = originalUserTemplateDirectory;
    } else {
      delete process.env.SCHOLARTEX_USER_TEMPLATE_DIR;
    }
  });

  it("creates a local project from the article template with settings and files", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Paper Draft",
      templateId: "article"
    });

    expect(project.name).toBe("Paper Draft");
    expect(project.mainFile).toBe("main.tex");
    expect(project.fileTree.map((node) => node.name)).toContain("sections");
    expect(project.fileTree.map((node) => node.name)).toContain("evidence");

    const settings = await readFile(join(project.rootPath, ".latexai", "settings.json"), "utf8");
    expect(settings).toContain('"projectName": "Paper Draft"');
    expect(settings).toContain('"templateId": "article"');

    const evidenceReadme = await readFile(join(project.rootPath, "evidence", "README.md"), "utf8");
    expect(evidenceReadme).toContain("Supported local evidence formats");
  });

  it("lists production template metadata for base templates and all CORE ICORE2026 venues", () => {
    const templates = listProjectTemplates();
    const baseTemplates = templates.filter((template) => !template.id.startsWith("core-icore2026-"));
    const coreTemplates = templates.filter((template) => template.id.startsWith("core-icore2026-"));
    const journalCoreTemplates = coreTemplates.filter((template) => template.category === "journal");

    expect(baseTemplates.map((template) => template.id)).toEqual([
      "article",
      "conference-paper",
      "journal-article",
      "thesis"
    ]);
    expect(coreTemplates).toHaveLength(987);
    expect(journalCoreTemplates).toHaveLength(11);
    expect(coreTemplates[0]).toMatchObject({
      id: "core-icore2026-2172",
      rank: "Unranked",
      venueAcronym: "INFOCOMP",
      venueId: "2172"
    });
    expect(coreTemplates.every((template) => template.provenanceUrl?.includes("portal.core.edu.au"))).toBe(true);
    expect(coreTemplates.some((template) => template.officialTemplateCacheable)).toBe(true);
    expect(coreTemplates.find((template) => template.venueAcronym === "CIKM")).toMatchObject({
      officialTemplateSourceId: "acm-acmart-ctan",
      officialTemplateStatus: "verified",
      officialTemplateFreshness: "fresh",
      officialTemplateRedistribution: "allowed"
    });
    expect(coreTemplates.find((template) => template.venueAcronym === "CIKM")?.officialTemplateAgeDays).toBeGreaterThanOrEqual(0);
    expect(templates.every((template) => template.mainFile === "main.tex")).toBe(true);
    expect(templates.every((template) => template.previewSource?.includes("\\documentclass"))).toBe(true);
    expect(templates.every((template) => template.fileCount > 0)).toBe(true);
    expect(templates.every((template) => template.supportsBibliography)).toBe(true);
    expect(templates.every((template) => template.evidenceFolder)).toBe(true);
  });

  it("creates a CORE conference venue project from the selected template", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "CIKM Draft",
      templateId: "core-icore2026-25"
    });

    expect(project.settings.templateId).toBe("core-icore2026-25");
    expect(project.settings.reviewProfile).toBe("cikm-sigir-kdd");

    const mainFile = await readFile(join(project.rootPath, "main.tex"), "utf8");
    expect(mainFile).toContain("ACM International Conference on Information and Knowledge Management");
    expect(mainFile).toContain("CORE/ICORE rank: A");

    const venueEvidence = await readFile(join(project.rootPath, "evidence", "venue.md"), "utf8");
    expect(venueEvidence).toContain("CORE venue ID: 25");
    expect(venueEvidence).toContain("Rank: A");
    expect(venueEvidence).toContain("Official template source: ACM acmart Primary Article Template");
    expect(venueEvidence).toContain("Offline cache path: template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip");
  });

  it("infers venue-specific reviewer profiles for known CORE venue templates", async () => {
    const cvpr = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "CVPR Draft",
      templateId: "core-icore2026-604"
    });
    const icml = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ICML Draft",
      templateId: "core-icore2026-1121"
    });
    const acmJournal = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ACM Journal Draft",
      templateId: "core-icore2026-1488"
    });

    expect(cvpr.settings.reviewProfile).toBe("cvpr");
    expect(icml.settings.reviewProfile).toBe("neurips-icml");
    expect(acmJournal.settings.reviewProfile).toBe("acm-journal");
  });

  it("copies a cached official template package into a new CORE venue project", async () => {
    const cachedPackagePath = join(
      process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR ?? "",
      "acm-acmart-ctan",
      "acm-acmart-ctan.zip"
    );
    await mkdir(dirname(cachedPackagePath), { recursive: true });
    await writeFile(
      cachedPackagePath,
      zipSync({
        "template/main.tex": strToU8("\\documentclass{acmart}\n"),
        "template/acmart.cls": strToU8("% official class placeholder\n")
      })
    );

    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Offline CIKM Draft",
      templateId: "core-icore2026-25"
    });

    const copiedPackage = await readFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "acm-acmart-ctan.zip")
    );
    const packageNote = await readFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "README.md"),
      "utf8"
    );

    expect([...copiedPackage.slice(0, 2)]).toEqual([0x50, 0x4b]);
    expect(packageNote).toContain("The official package was copied into this project for offline use.");
    expect(packageNote).toContain("Extracted files: 2");
    await expect(
      readFile(
        join(project.rootPath, "official-templates", "acm-acmart-ctan", "source", "template", "acmart.cls"),
        "utf8"
      )
    ).resolves.toContain("official class placeholder");
    expect(project.fileTree.map((node) => node.name)).toContain("official-templates");
    expect(JSON.stringify(project.fileTree)).not.toContain("official class placeholder");
    expect(JSON.stringify(project.fileTree)).not.toContain("source");
    await expect(
      readProjectFile({
        rootPath: project.rootPath,
        filePath: "official-templates/acm-acmart-ctan/acm-acmart-ctan.zip"
      })
    ).rejects.toThrow("Only text-based project files");
  });

  it("does not copy a stale official template package into a new CORE venue project", async () => {
    const cachedPackagePath = join(
      process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR ?? "",
      "acm-acmart-ctan",
      "acm-acmart-ctan.zip"
    );
    const packageBytes = zipSync({
      "template/main.tex": strToU8("\\documentclass{acmart}\n"),
      "template/acmart.cls": strToU8("% official class placeholder\n")
    });

    await mkdir(dirname(cachedPackagePath), { recursive: true });
    await writeFile(cachedPackagePath, packageBytes);
    await writeFile(
      join(process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR ?? "", "cache-index.json"),
      JSON.stringify({
        generatedAt: "2026-05-19T01:00:00.000Z",
        results: [
          {
            sourceId: "acm-acmart-ctan",
            status: "cached",
            sha256: createHash("sha256").update("different package").digest("hex"),
            retrievedAt: "2026-05-19T01:00:00.000Z"
          }
        ]
      })
    );

    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Stale CIKM Draft",
      templateId: "core-icore2026-25"
    });

    const packageNote = await readFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "README.md"),
      "utf8"
    );

    expect(packageNote).toContain("failed SHA-256 verification");
    await expect(
      readFile(join(project.rootPath, "official-templates", "acm-acmart-ctan", "acm-acmart-ctan.zip"))
    ).rejects.toThrow();
    await expect(
      readFile(
        join(project.rootPath, "official-templates", "acm-acmart-ctan", "source", "template", "acmart.cls"),
        "utf8"
      )
    ).rejects.toThrow();
  });

  it("keeps project creation working when an official package is not cached", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Uncached CIKM Draft",
      templateId: "core-icore2026-25"
    });

    const packageNote = await readFile(
      join(project.rootPath, "official-templates", "acm-acmart-ctan", "README.md"),
      "utf8"
    );

    expect(packageNote).toContain("The official package was not present in the local cache");
  });

  it("rejects unsafe official template archive paths during extraction", async () => {
    const cachedPackagePath = join(
      process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR ?? "",
      "acm-acmart-ctan",
      "acm-acmart-ctan.zip"
    );
    await mkdir(dirname(cachedPackagePath), { recursive: true });
    await writeFile(
      cachedPackagePath,
      zipSync({
        "../escape.tex": strToU8("unsafe")
      })
    );

    await expect(
      createProjectFromTemplate({
        parentDirectory: temporaryRoot,
        projectName: "Unsafe Official Pack",
        templateId: "core-icore2026-25"
      })
    ).rejects.toThrow("unsafe path");

    await expect(readFile(join(temporaryRoot, "escape.tex"), "utf8")).rejects.toThrow();
  });

  it("creates a CORE journal-published venue project from the selected template", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ISS Draft",
      templateId: "core-icore2026-1488"
    });

    expect(project.settings.templateId).toBe("core-icore2026-1488");

    const mainFile = await readFile(join(project.rootPath, "main.tex"), "utf8");
    expect(mainFile).toContain("\\documentclass{article}");
    expect(mainFile).toContain("CORE/ICORE rank: Journal Published");
    expect(mainFile).toContain("journal-published venue");
  });

  it("imports a custom LaTeX template ZIP into a safe project folder", async () => {
    const archivePath = join(temporaryRoot, "My Overleaf Template.zip");
    await writeFile(
      archivePath,
      zipSync({
        "overleaf-template/paper.tex": strToU8("\\documentclass{article}\n\\begin{document}\nImported.\n\\end{document}\n"),
        "overleaf-template/references.bib": strToU8("@article{example2026, title={Example}}\n"),
        "overleaf-template/figures/README.md": strToU8("# Figures\n")
      })
    );

    const project = await importProjectFromTemplateZip(temporaryRoot, archivePath);

    expect(project.name).toBe("My Overleaf Template");
    expect(project.mainFile).toBe("paper.tex");
    expect(project.settings.templateId).toBeUndefined();
    expect(project.fileTree.map((node) => node.name)).toEqual(
      expect.arrayContaining(["evidence", "figures", "paper.tex", "references.bib"])
    );
    await expect(readFile(join(project.rootPath, "paper.tex"), "utf8")).resolves.toContain("\\documentclass{article}");
    await expect(readFile(join(project.rootPath, "evidence", "imported-template.md"), "utf8")).resolves.toContain(
      "Imported files: 3"
    );
  });

  it("rejects custom template ZIPs without a documentclass main file and rolls back", async () => {
    const archivePath = join(temporaryRoot, "No Main.zip");
    await writeFile(
      archivePath,
      zipSync({
        "template/notes.tex": strToU8("\\section{Notes}\nNo document class here.\n")
      })
    );

    await expect(importProjectFromTemplateZip(temporaryRoot, archivePath)).rejects.toThrow("document class");
    await expect(stat(join(temporaryRoot, "No Main"))).rejects.toThrow();
  });

  it("rejects custom template ZIPs with unsafe or reserved paths", async () => {
    const unsafeArchivePath = join(temporaryRoot, "Unsafe Import.zip");
    await writeFile(
      unsafeArchivePath,
      zipSync({
        "../escape.tex": strToU8("\\documentclass{article}\n")
      })
    );

    await expect(importProjectFromTemplateZip(temporaryRoot, unsafeArchivePath)).rejects.toThrow("unsafe path");
    await expect(readFile(join(temporaryRoot, "escape.tex"), "utf8")).rejects.toThrow();

    const absoluteArchivePath = join(temporaryRoot, "Absolute Import.zip");
    await writeFile(
      absoluteArchivePath,
      zipSync({
        "/template/main.tex": strToU8("\\documentclass{article}\n")
      })
    );

    await expect(importProjectFromTemplateZip(temporaryRoot, absoluteArchivePath)).rejects.toThrow("unsafe path");
    await expect(stat(join(temporaryRoot, "Absolute Import"))).rejects.toThrow();

    const reservedArchivePath = join(temporaryRoot, "Reserved Import.zip");
    await writeFile(
      reservedArchivePath,
      zipSync({
        "template/.latexai/settings.json": strToU8("{}"),
        "template/main.tex": strToU8("\\documentclass{article}\n")
      })
    );

    await expect(importProjectFromTemplateZip(temporaryRoot, reservedArchivePath)).rejects.toThrow("reserved path");
    await expect(stat(join(temporaryRoot, "Reserved Import"))).rejects.toThrow();
  });

  it("imports a public GitHub LaTeX template through the safe ZIP importer", async () => {
    const archiveBytes = zipSync({
      "latex-template-main/main.tex": strToU8("\\documentclass{article}\n\\begin{document}\nGitHub template.\n\\end{document}\n"),
      "latex-template-main/references.bib": strToU8("@article{example2026, title={Example}}\n")
    });
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === "https://api.github.com/repos/example/latex-template") {
        return {
          ok: true,
          status: 200,
          headers: {
            get: () => null
          },
          json: async () => ({ default_branch: "main" })
        };
      }

      if (url === "https://codeload.github.com/example/latex-template/zip/refs/heads/main") {
        return {
          ok: true,
          status: 200,
          headers: {
            get: (name: string) => (name.toLowerCase() === "content-length" ? String(archiveBytes.byteLength) : null)
          },
          arrayBuffer: async () =>
            archiveBytes.buffer.slice(archiveBytes.byteOffset, archiveBytes.byteOffset + archiveBytes.byteLength)
        };
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const project = await importProjectFromGitHubTemplate(temporaryRoot, {
      url: "https://github.com/example/latex-template"
    });

    expect(project.name).toBe("latex-template");
    expect(project.mainFile).toBe("main.tex");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/example/latex-template",
      expect.objectContaining({
        redirect: "follow"
      })
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://codeload.github.com/example/latex-template/zip/refs/heads/main",
      expect.objectContaining({
        redirect: "follow"
      })
    );
    await expect(readFile(join(project.rootPath, "main.tex"), "utf8")).resolves.toContain("GitHub template");
    await expect(readFile(join(project.rootPath, "evidence", "imported-template.md"), "utf8")).resolves.toContain(
      "GitHub repository: https://github.com/example/latex-template"
    );
  });

  it("rejects non-GitHub template import URLs before fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      importProjectFromGitHubTemplate(temporaryRoot, {
        url: "https://example.com/example/latex-template"
      })
    ).rejects.toThrow("Only public https://github.com repository URLs are supported");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves the current project as a reusable user template", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Reusable Draft",
      templateId: "article"
    });
    await writeFile(join(project.rootPath, "sections", "custom.tex"), "\\section{Custom}\nSaved content.\n", "utf8");

    const savedTemplate = await saveProjectAsUserTemplate({
      rootPath: project.rootPath,
      name: "Reusable Article Template",
      description: "A local reusable article template."
    });

    expect(savedTemplate.id).toMatch(/^user-reusable-article-template-/u);
    expect(savedTemplate.name).toBe("Reusable Article Template");
    expect(savedTemplate.previewSource).toContain("\\documentclass");

    const templates = listProjectTemplates();
    expect(templates.find((template) => template.id === savedTemplate.id)).toMatchObject({
      name: "Reusable Article Template",
      description: "A local reusable article template.",
      category: "article"
    });

    const projectFromSavedTemplate = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "From Saved Template",
      templateId: savedTemplate.id
    });

    await expect(readFile(join(projectFromSavedTemplate.rootPath, "sections", "custom.tex"), "utf8")).resolves.toContain(
      "Saved content"
    );
  });

  it("ignores user template manifests whose id does not match the containing directory", async () => {
    const userTemplateRoot = process.env.SCHOLARTEX_USER_TEMPLATE_DIR ?? "";
    const templateRoot = join(userTemplateRoot, "user-mismatched");
    await mkdir(join(templateRoot, "files"), { recursive: true });
    await writeFile(join(templateRoot, "files", "main.tex"), "\\documentclass{article}\n", "utf8");
    await writeFile(
      join(templateRoot, "template.json"),
      `${JSON.stringify(
        {
          id: "user-other",
          name: "Mismatched Template",
          description: "Should not be listed.",
          category: "article",
          mainFile: "main.tex",
          defaultProjectName: "Mismatched Template",
          tags: ["user"],
          supportsBibliography: false,
          evidenceFolder: false,
          createdAt: new Date().toISOString(),
          sourceProjectPath: temporaryRoot,
          files: ["main.tex"]
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    expect(listProjectTemplates().some((template) => template.id === "user-other")).toBe(false);
    await expect(
      createProjectFromTemplate({
        parentDirectory: temporaryRoot,
        projectName: "From Mismatched Template",
        templateId: "user-mismatched"
      })
    ).rejects.toThrow("manifest id");
  });

  it("rejects saving a project as a template when the main file is not a LaTeX document", async () => {
    const projectRoot = join(temporaryRoot, "Broken Template Source");
    await mkdir(projectRoot, { recursive: true });
    await writeFile(join(projectRoot, "main.tex"), "\\section{No document class}\n", "utf8");

    await expect(
      saveProjectAsUserTemplate({
        rootPath: projectRoot,
        name: "Broken Template"
      })
    ).rejects.toThrow("document class");
  });

  it("creates a conference paper project from the selected template", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Conference Draft",
      templateId: "conference-paper"
    });

    expect(project.settings.templateId).toBe("conference-paper");
    expect(project.fileTree.map((node) => node.name)).toContain("tables");

    const mainFile = await readFile(join(project.rootPath, "main.tex"), "utf8");
    expect(mainFile).toContain("\\documentclass[twocolumn]{article}");
    expect(mainFile).toContain("\\input{sections/05_limitations}");
  });

  it("creates a thesis project from the selected template", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Thesis Draft",
      templateId: "thesis"
    });

    expect(project.settings.templateId).toBe("thesis");
    expect(project.fileTree.map((node) => node.name)).toContain("chapters");
    expect(project.fileTree.map((node) => node.name)).toContain("appendices");

    const mainFile = await readFile(join(project.rootPath, "main.tex"), "utf8");
    expect(mainFile).toContain("\\documentclass[12pt]{report}");
    expect(mainFile).toContain("\\appendix");
  });

  it("opens an existing LaTeX folder and creates missing local settings", async () => {
    const projectRoot = join(temporaryRoot, "Existing");
    await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Existing"
    });
    await rm(join(projectRoot, ".latexai"), { recursive: true, force: true });

    const project = await openProject(projectRoot);

    expect(project.name).toBe("Existing");
    expect(project.mainFile).toBe("main.tex");

    const settings = await readFile(join(projectRoot, ".latexai", "settings.json"), "utf8");
    expect(settings).toContain('"mainFile": "main.tex"');
  });

  it("reads and atomically saves project files inside the project root", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Editable"
    });

    const file = await readProjectFile({
      rootPath: project.rootPath,
      filePath: "sections/01_introduction.tex"
    });

    expect(file.content).toContain("\\section{Introduction}");
    expect(file.contentHash).toMatch(/^[a-f0-9]{64}$/u);

    const saved = await saveProjectFile({
      rootPath: project.rootPath,
      filePath: "sections/01_introduction.tex",
      content: "\\section{Introduction}\n\nUpdated draft.\n",
      expectedContentHash: file.contentHash
    });

    expect(saved.content).toContain("Updated draft");
    expect(saved.contentHash).not.toBe(file.contentHash);
  });

  it("creates, renames, and deletes project entries safely", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Tree Ops"
    });

    const createdFileProject = await createProjectEntry({
      rootPath: project.rootPath,
      path: "sections/05_related.tex",
      kind: "file"
    });

    expect(JSON.stringify(createdFileProject.fileTree)).toContain("05_related.tex");
    await expect(readFile(join(project.rootPath, "sections", "05_related.tex"), "utf8")).resolves.toBe("");

    const renamedProject = await renameProjectEntry({
      rootPath: project.rootPath,
      fromPath: "sections/05_related.tex",
      toPath: "sections/05_background.tex"
    });

    expect(JSON.stringify(renamedProject.fileTree)).toContain("05_background.tex");
    await expect(readFile(join(project.rootPath, "sections", "05_related.tex"), "utf8")).rejects.toThrow();
    await expect(readFile(join(project.rootPath, "sections", "05_background.tex"), "utf8")).resolves.toBe("");

    await createProjectEntry({
      rootPath: project.rootPath,
      path: "assets/raw",
      kind: "directory"
    });
    expect((await stat(join(project.rootPath, "assets", "raw"))).isDirectory()).toBe(true);

    const deletedProject = await deleteProjectEntry({
      rootPath: project.rootPath,
      path: "sections/05_background.tex"
    });

    expect(JSON.stringify(deletedProject.fileTree)).not.toContain("05_background.tex");
    await expect(readFile(join(project.rootPath, "sections", "05_background.tex"), "utf8")).rejects.toThrow();
  });

  it("updates settings when the main file is renamed and blocks deleting the main file", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Main File Ops"
    });

    const renamedProject = await renameProjectEntry({
      rootPath: project.rootPath,
      fromPath: "main.tex",
      toPath: "paper.tex"
    });

    expect(renamedProject.mainFile).toBe("paper.tex");
    expect(renamedProject.settings.mainFile).toBe("paper.tex");
    await expect(readFile(join(project.rootPath, "paper.tex"), "utf8")).resolves.toContain("\\documentclass");

    await expect(
      deleteProjectEntry({
        rootPath: project.rootPath,
        path: "paper.tex"
      })
    ).rejects.toThrow("main LaTeX file cannot be deleted");
  });

  it("rejects project entry operations on reserved paths", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Reserved Paths"
    });

    await expect(
      createProjectEntry({
        rootPath: project.rootPath,
        path: ".latexai/notes.txt",
        kind: "file"
      })
    ).rejects.toThrow("reserved name");

    await expect(
      renameProjectEntry({
        rootPath: project.rootPath,
        fromPath: "sections/01_introduction.tex",
        toPath: "../escape.tex"
      })
    ).rejects.toThrow("inside the project");
  });

  it("rejects stale saves when the file changed on disk after being opened", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "StaleSave"
    });
    const filePath = "sections/01_introduction.tex";
    const absolutePath = join(project.rootPath, filePath);
    const openedFile = await readProjectFile({
      rootPath: project.rootPath,
      filePath
    });

    await writeFile(absolutePath, "\\section{Introduction}\nExternal edit.\n", "utf8");

    await expect(
      saveProjectFile({
        rootPath: project.rootPath,
        filePath,
        content: "\\section{Introduction}\nEditor edit.\n",
        expectedContentHash: openedFile.contentHash
      })
    ).rejects.toThrow("File changed on disk");

    await expect(readFile(absolutePath, "utf8")).resolves.toContain("External edit");
  });

  it("rejects paths that escape the project root", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Safe"
    });

    await writeFile(join(temporaryRoot, "outside.tex"), "secret", "utf8");

    await expect(
      readProjectFile({
        rootPath: project.rootPath,
        filePath: "../outside.tex"
      })
    ).rejects.toThrow("inside the project");
  });
});
