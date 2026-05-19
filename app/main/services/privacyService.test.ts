import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import { clearLocalData, exportLocalDataManifest, getLocalDataStatus } from "./privacyService";

describe("privacyService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-privacy-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("inspects project-local data artifacts without reading manuscript content", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Private Paper"
    });
    await mkdir(join(project.rootPath, ".latexai", "review-cache"), { recursive: true });
    await mkdir(join(project.rootPath, ".latexai", "agent-audit"), { recursive: true });
    await mkdir(join(project.rootPath, ".latexai", "agent-runs"), { recursive: true });
    await writeFile(join(project.rootPath, ".latexai", "review-cache", "entry.json"), '{"summary":"cached"}\n', "utf8");
    await writeFile(join(project.rootPath, ".latexai", "agent-audit", "run.json"), '{"userPromptHash":"abc"}\n', "utf8");
    await writeFile(join(project.rootPath, ".latexai", "agent-runs", "run.json"), '{"status":"success"}\n', "utf8");
    await writeFile(join(project.rootPath, ".latexai", "document-index.sqlite"), "sqlite bytes", "utf8");

    const status = await getLocalDataStatus({
      rootPath: project.rootPath
    });

    expect(status.totalBytes).toBeGreaterThan(0);
    expect(status.artifacts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "settings",
          exists: true,
          canClear: false
        }),
        expect.objectContaining({
          kind: "review_cache",
          exists: true,
          canClear: true,
          fileCount: 1
        }),
        expect.objectContaining({
          kind: "agent_audit",
          exists: true,
          canClear: false,
          fileCount: 1
        }),
        expect.objectContaining({
          kind: "agent_runs",
          exists: true,
          canClear: false,
          fileCount: 1
        })
      ])
    );
    expect(JSON.stringify(status)).not.toContain("\\documentclass");
  });

  it("exports a metadata-only manifest under the project privacy folder", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Manifest Paper"
    });

    const result = await exportLocalDataManifest({
      rootPath: project.rootPath
    });

    expect(result.status).toBe("exported");
    expect(result.filePath).toContain(".latexai/privacy/local-data-manifest-");
    expect(result.content).toContain("privacyNotes");
    expect(result.content).not.toContain("\\documentclass");
    await expect(readFile(result.filePath, "utf8")).resolves.toBe(result.content);
  });

  it("clears only allowed local data groups and preserves settings", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Cleanup Paper"
    });
    await mkdir(join(project.rootPath, ".latexai", "review-cache"), { recursive: true });
    await mkdir(join(project.rootPath, ".latexai", "recovery"), { recursive: true });
    await writeFile(join(project.rootPath, ".latexai", "review-cache", "entry.json"), "cache", "utf8");
    await writeFile(join(project.rootPath, ".latexai", "document-index.sqlite"), "sqlite", "utf8");
    await writeFile(join(project.rootPath, ".latexai", "document-index.sql"), "sql", "utf8");
    await writeFile(join(project.rootPath, ".latexai", "recovery", "draft.txt"), "unsaved draft", "utf8");

    const result = await clearLocalData({
      rootPath: project.rootPath,
      kinds: ["document_index", "recovery", "review_cache"]
    });

    expect(result.status).toBe("cleared");
    expect(result.updatedStatus.artifacts.find((artifact) => artifact.kind === "settings")).toMatchObject({
      exists: true
    });
    expect(result.updatedStatus.artifacts.find((artifact) => artifact.kind === "review_cache")).toMatchObject({
      exists: false
    });
    await expect(readFile(join(project.rootPath, ".latexai", "settings.json"), "utf8")).resolves.toContain(
      '"projectName": "Cleanup Paper"'
    );
    await expect(readFile(join(project.rootPath, ".latexai", "document-index.sqlite"), "utf8")).rejects.toThrow();
    await expect(readFile(join(project.rootPath, ".latexai", "document-index.sql"), "utf8")).rejects.toThrow();
  });
});
