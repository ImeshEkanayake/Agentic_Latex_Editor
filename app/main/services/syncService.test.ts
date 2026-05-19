import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate, readProjectFile, saveProjectFile } from "./projectService";
import { createRecoverySnapshot, getCollaborationStatus } from "./syncService";

describe("syncService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-sync-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("detects synced-folder providers, owns a project lock, and reports active-file changes", async () => {
    const syncedParent = join(temporaryRoot, "Dropbox");
    await mkdir(syncedParent, { recursive: true });
    const project = await createProjectFromTemplate({
      parentDirectory: syncedParent,
      projectName: "Shared Paper"
    });
    const openedFile = await readProjectFile({
      rootPath: project.rootPath,
      filePath: "sections/01_introduction.tex"
    });

    await writeFile(
      join(project.rootPath, "sections", "01_introduction.tex"),
      "\\section{Introduction}\nExternal collaborator edit.\n",
      "utf8"
    );

    const status = await getCollaborationStatus({
      rootPath: project.rootPath,
      activeFilePath: openedFile.filePath,
      clientId: "test-window",
      expectedActiveFileHash: openedFile.contentHash,
      knownFilePaths: ["main.tex", "sections/01_introduction.tex"]
    });

    expect(status.provider).toBe("dropbox");
    expect(status.isSyncedFolder).toBe(true);
    expect(status.lock.status).toBe("owned");
    expect(status.externalChanges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          filePath: "sections/01_introduction.tex",
          kind: "active_file_modified",
          severity: "danger"
        })
      ])
    );
    expect(status.externalChanges.some((change) => change.kind === "files_added")).toBe(true);
  });

  it("reports a fresh foreign lock without overwriting it", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Locked Paper"
    });
    const lockPath = join(project.rootPath, ".latexai", "project.lock");
    await writeFile(
      lockPath,
      `${JSON.stringify({
        app: "ScholarTeX",
        ownerId: "other-window",
        pid: 999,
        updatedAt: new Date().toISOString()
      })}\n`,
      "utf8"
    );

    const status = await getCollaborationStatus({
      rootPath: project.rootPath,
      clientId: "this-window"
    });
    const lockContent = await readFile(lockPath, "utf8");

    expect(status.lock.status).toBe("foreign");
    expect(status.lock.ownerId).toBe("other-window");
    expect(lockContent).toContain("other-window");
  });

  it("creates recovery snapshots and exposes them in collaboration status", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Recovery Paper"
    });

    await createRecoverySnapshot({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "unsaved editor draft",
      reason: "Manual recovery test."
    });

    const status = await getCollaborationStatus({
      rootPath: project.rootPath,
      clientId: "recovery-window"
    });

    expect(status.recoverySnapshots[0]).toMatchObject({
      filePath: "main.tex",
      reason: "Manual recovery test."
    });
    await expect(readFile(join(project.rootPath, status.recoverySnapshots[0].snapshotPath), "utf8")).resolves.toContain(
      "unsaved editor draft"
    );
  });

  it("preserves unsaved editor content when stale saves are rejected", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Stale Recovery Paper"
    });
    const openedFile = await readProjectFile({
      rootPath: project.rootPath,
      filePath: "sections/01_introduction.tex"
    });

    await writeFile(
      join(project.rootPath, "sections", "01_introduction.tex"),
      "\\section{Introduction}\nExternal edit.\n",
      "utf8"
    );

    await expect(
      saveProjectFile({
        rootPath: project.rootPath,
        filePath: "sections/01_introduction.tex",
        content: "\\section{Introduction}\nUnsaved editor edit.\n",
        expectedContentHash: openedFile.contentHash
      })
    ).rejects.toThrow("File changed on disk");

    const status = await getCollaborationStatus({
      rootPath: project.rootPath,
      clientId: "stale-window"
    });

    expect(status.recoverySnapshots[0]).toMatchObject({
      filePath: "sections/01_introduction.tex",
      reason: "Unsaved editor content preserved after a stale save conflict."
    });
    await expect(readFile(join(project.rootPath, status.recoverySnapshots[0].snapshotPath), "utf8")).resolves.toContain(
      "Unsaved editor edit"
    );
  });
});
