import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import {
  checkoutGitBranch,
  commitGitChanges,
  getGitDiff,
  getGitStatus,
  initializeGitRepository,
  restoreGitVersion,
  setGitRemote
} from "./gitService";

function hasGit(): boolean {
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function configureGitUser(rootPath: string): void {
  execFileSync("git", ["config", "user.email", "tests@scholartex.local"], { cwd: rootPath });
  execFileSync("git", ["config", "user.name", "ScholarTeX Tests"], { cwd: rootPath });
}

describe.skipIf(!hasGit())("gitService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-git-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("initializes a repository, reports diffs, commits snapshots, and restores a file version", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "GitPaper"
    });

    await expect(getGitStatus({ rootPath: project.rootPath })).resolves.toMatchObject({
      isGitAvailable: true,
      isRepository: false
    });

    const initResult = await initializeGitRepository({ rootPath: project.rootPath });
    expect(initResult.status).toBe("success");
    configureGitUser(project.rootPath);

    await writeFile(join(project.rootPath, project.mainFile), "\\section{Intro}\nFirst version.\n", "utf8");
    const firstCommit = await commitGitChanges({
      rootPath: project.rootPath,
      message: "Initial paper draft",
      aiReviewSnapshot: "No AI review yet."
    });
    expect(firstCommit.status).toBe("success");
    expect(firstCommit.gitStatus?.history[0]).toMatchObject({
      subject: "Initial paper draft"
    });
    await expect(readdir(join(project.rootPath, ".latexai", "git-snapshots"))).resolves.toHaveLength(1);

    await writeFile(join(project.rootPath, project.mainFile), "\\section{Intro}\nSecond version.\n", "utf8");
    const statusBeforeRestore = await getGitStatus({ rootPath: project.rootPath });
    expect(statusBeforeRestore.isRepository).toBe(true);
    expect(statusBeforeRestore.files.some((file) => file.path === project.mainFile)).toBe(true);

    const changedDiff = await getGitDiff({
      rootPath: project.rootPath,
      filePath: project.mainFile
    });
    expect(changedDiff.diff).toContain("Second version");

    const restoreResult = await restoreGitVersion({
      rootPath: project.rootPath,
      commitHash: firstCommit.gitStatus?.history[0]?.hash ?? "",
      filePath: project.mainFile
    });
    expect(restoreResult.status).toBe("success");
    await expect(readFile(join(project.rootPath, project.mainFile), "utf8")).resolves.toContain("First version");
  });

  it("supports branch creation and validates GitHub remote URLs", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "GitBranchPaper"
    });
    await initializeGitRepository({ rootPath: project.rootPath });
    configureGitUser(project.rootPath);
    await commitGitChanges({
      rootPath: project.rootPath,
      message: "Initial commit"
    });

    const branchResult = await checkoutGitBranch({
      rootPath: project.rootPath,
      branchName: "paper-revision",
      create: true
    });
    expect(branchResult.status).toBe("success");
    expect(branchResult.gitStatus?.branch).toBe("paper-revision");

    const remoteResult = await setGitRemote({
      rootPath: project.rootPath,
      name: "origin",
      url: "https://github.com/example/paper.git"
    });
    expect(remoteResult.status).toBe("success");
    expect(remoteResult.gitStatus?.remotes).toContainEqual({
      name: "origin",
      url: "https://github.com/example/paper.git"
    });

    await expect(
      setGitRemote({
        rootPath: project.rootPath,
        name: "origin",
        url: "https://example.com/paper.git"
      })
    ).resolves.toMatchObject({
      status: "failed",
      message: expect.stringContaining("Only GitHub")
    });
  });
});
