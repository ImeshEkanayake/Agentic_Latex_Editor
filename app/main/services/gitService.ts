import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { ProjectSettingsSchema } from "../../shared/schemas/project";
import type {
  GitBranchInput,
  GitCommit,
  GitCommitInput,
  GitDiffInput,
  GitDiffResult,
  GitOperationResult,
  GitRemote,
  GitRemoteInput,
  GitRestoreInput,
  GitRootInput,
  GitStatus,
  GitStatusFile,
  GitSyncInput
} from "../../shared/schemas/git";

const execFileAsync = promisify(execFile);

const INTERNAL_DIR = ".latexai";
const SETTINGS_FILE = "settings.json";
const GIT_SNAPSHOT_DIR = "git-snapshots";
const GIT_TIMEOUT_MS = 30_000;
const GIT_MAX_BUFFER = 2 * 1024 * 1024;
const MAX_DIFF_CHARS = 200_000;
const MAX_UNTRACKED_DIFF_FILE_BYTES = 512 * 1024;

interface GitCommandResult {
  stdout: string;
  stderr: string;
}

function assertSafeRelativePath(filePath: string): void {
  if (filePath.includes("\0")) {
    throw new Error("File path contains invalid characters.");
  }

  if (filePath.startsWith("/") || filePath.startsWith("\\") || filePath.includes("..")) {
    throw new Error("File path must stay inside the project.");
  }
}

function resolveInsideProject(rootPath: string, filePath: string): string {
  assertSafeRelativePath(filePath);

  const root = resolve(rootPath);
  const target = resolve(root, filePath);

  if (target !== root && !target.startsWith(`${root}${sep}`)) {
    throw new Error("Resolved file path escaped the project root.");
  }

  return target;
}

async function assertProjectRoot(rootPath: string): Promise<string> {
  const root = resolve(rootPath);
  const rootStat = await stat(root);

  if (!rootStat.isDirectory()) {
    throw new Error("Project root is not a directory.");
  }

  return root;
}

async function writeTextFileAtomically(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${randomUUID()}`;

  try {
    await writeFile(temporaryPath, content, "utf8");
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

async function runGit(rootPath: string, args: string[]): Promise<GitCommandResult> {
  const root = await assertProjectRoot(rootPath);
  const { stdout, stderr } = await execFileAsync("git", args, {
    cwd: root,
    timeout: GIT_TIMEOUT_MS,
    maxBuffer: GIT_MAX_BUFFER,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: "0"
    }
  });

  return {
    stdout: stdout.toString(),
    stderr: stderr.toString()
  };
}

async function gitAvailable(): Promise<boolean> {
  try {
    await execFileAsync("git", ["--version"], {
      timeout: 5_000,
      maxBuffer: 128 * 1024
    });
    return true;
  } catch {
    return false;
  }
}

async function isRepository(rootPath: string): Promise<boolean> {
  try {
    const result = await runGit(rootPath, ["rev-parse", "--is-inside-work-tree"]);
    return result.stdout.trim() === "true";
  } catch {
    return false;
  }
}

function parseAheadBehind(headerLine: string): { ahead: number; behind: number } {
  const aheadMatch = /ahead (\d+)/u.exec(headerLine);
  const behindMatch = /behind (\d+)/u.exec(headerLine);

  return {
    ahead: aheadMatch ? Number(aheadMatch[1]) : 0,
    behind: behindMatch ? Number(behindMatch[1]) : 0
  };
}

function parseBranch(headerLine: string): string | null {
  const match = /^## (?<branch>[^.\s]+|[^\s]+?)(?:\.\.\.|$)/u.exec(headerLine);
  return match?.groups?.branch && match.groups.branch !== "HEAD" ? match.groups.branch : null;
}

function statusKind(indexStatus: string, workingTreeStatus: string): GitStatusFile["kind"] {
  const combined = `${indexStatus}${workingTreeStatus}`;

  if (combined.includes("U") || ["AA", "DD", "AU", "UA", "DU", "UD"].includes(combined)) {
    return "conflicted";
  }

  if (combined === "??") {
    return "untracked";
  }

  if (indexStatus === "R" || workingTreeStatus === "R") {
    return "renamed";
  }

  if (indexStatus === "A" || workingTreeStatus === "A") {
    return "added";
  }

  if (indexStatus === "D" || workingTreeStatus === "D") {
    return "deleted";
  }

  if (indexStatus === "M" || workingTreeStatus === "M") {
    return "modified";
  }

  return "unknown";
}

function parseStatus(stdout: string): {
  ahead: number;
  behind: number;
  branch: string | null;
  files: GitStatusFile[];
  hasConflicts: boolean;
} {
  const lines = stdout.split(/\r?\n/u).filter(Boolean);
  const header = lines.find((line) => line.startsWith("## ")) ?? "## unknown";
  const files = lines
    .filter((line) => !line.startsWith("## "))
    .map((line) => {
      const indexStatus = line[0] ?? " ";
      const workingTreeStatus = line[1] ?? " ";
      const rawPath = line.slice(3);
      const [previousPath, currentPath] = rawPath.includes(" -> ")
        ? rawPath.split(" -> ", 2)
        : [null, rawPath];

      return {
        path: currentPath,
        previousPath,
        indexStatus: indexStatus.trim(),
        workingTreeStatus: workingTreeStatus.trim(),
        kind: statusKind(indexStatus, workingTreeStatus)
      };
    });
  const { ahead, behind } = parseAheadBehind(header);

  return {
    ahead,
    behind,
    branch: parseBranch(header),
    files,
    hasConflicts: files.some((file) => file.kind === "conflicted")
  };
}

function parseRemotes(stdout: string): GitRemote[] {
  const remotes = new Map<string, GitRemote>();

  for (const line of stdout.split(/\r?\n/u)) {
    const match = /^(?<name>\S+)\s+(?<url>\S+)\s+\((?<kind>fetch|push)\)$/u.exec(line.trim());
    if (match?.groups?.kind === "fetch") {
      remotes.set(match.groups.name, {
        name: match.groups.name,
        url: match.groups.url
      });
    }
  }

  return [...remotes.values()].sort((left, right) => left.name.localeCompare(right.name));
}

function parseHistory(stdout: string): GitCommit[] {
  return stdout
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line) => {
      const [hash = "", author = "", date = "", subject = ""] = line.split("\u001f");

      return {
        hash,
        shortHash: hash.slice(0, 10),
        author,
        date,
        subject
      };
    });
}

function operationMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    return error.message.replace(/^Command failed:[\s\S]*?\n/u, "").trim() || fallback;
  }

  return fallback;
}

function truncateDiff(diff: string): { diff: string; truncated: boolean } {
  if (diff.length <= MAX_DIFF_CHARS) {
    return { diff, truncated: false };
  }

  return {
    diff: `${diff.slice(0, MAX_DIFF_CHARS)}\n\n[diff truncated for preview]\n`,
    truncated: true
  };
}

async function untrackedFileDiff(rootPath: string, filePath: string): Promise<string> {
  const absolutePath = resolveInsideProject(rootPath, filePath);
  const fileStat = await stat(absolutePath);

  if (!fileStat.isFile()) {
    return "";
  }

  if (fileStat.size > MAX_UNTRACKED_DIFF_FILE_BYTES) {
    return `diff --git a/${filePath} b/${filePath}\nnew file mode 100644\n--- /dev/null\n+++ b/${filePath}\n@@\n[untracked file too large for preview]\n`;
  }

  const content = await readFile(absolutePath, "utf8");
  const addedLines = content
    .split(/\r?\n/u)
    .map((line) => `+${line}`)
    .join("\n");

  return [
    `diff --git a/${filePath} b/${filePath}`,
    "new file mode 100644",
    "--- /dev/null",
    `+++ b/${filePath}`,
    "@@",
    addedLines
  ].join("\n");
}

function validateRemoteUrl(url: string): void {
  const trimmed = url.trim();
  if (/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?$/u.test(trimmed)) {
    return;
  }

  if (/^git@github\.com:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?$/u.test(trimmed)) {
    return;
  }

  throw new Error("Only GitHub HTTPS or SSH repository remotes are supported in this MVP.");
}

async function markGitEnabled(rootPath: string): Promise<void> {
  const settingsPath = join(rootPath, INTERNAL_DIR, SETTINGS_FILE);

  try {
    const rawSettings = await readFile(settingsPath, "utf8");
    const settings = ProjectSettingsSchema.parse(JSON.parse(rawSettings));
    await writeTextFileAtomically(
      settingsPath,
      `${JSON.stringify(
        {
          ...settings,
          gitEnabled: true
        },
        null,
        2
      )}\n`
    );
  } catch {
    // Existing folders opened outside ScholarTeX may not have settings yet; Git can still work.
  }
}

async function writeAiSnapshot(input: GitCommitInput): Promise<string | null> {
  const snapshot = input.aiReviewSnapshot?.trim();
  if (!snapshot) {
    return null;
  }

  const now = new Date().toISOString();
  const snapshotPath = join(
    input.rootPath,
    INTERNAL_DIR,
    GIT_SNAPSHOT_DIR,
    `${now.replaceAll(/[:.]/gu, "-")}.json`
  );
  await writeTextFileAtomically(
    snapshotPath,
    `${JSON.stringify(
      {
        createdAt: now,
        commitMessage: input.message,
        snapshot
      },
      null,
      2
    )}\n`
  );
  return snapshotPath;
}

export async function getGitStatus(input: GitRootInput): Promise<GitStatus> {
  const rootPath = await assertProjectRoot(input.rootPath);

  if (!(await gitAvailable())) {
    return {
      rootPath,
      isGitAvailable: false,
      isRepository: false,
      branch: null,
      ahead: 0,
      behind: 0,
      hasConflicts: false,
      files: [],
      remotes: [],
      history: [],
      message: "Git is not installed or not available on PATH."
    };
  }

  if (!(await isRepository(rootPath))) {
    return {
      rootPath,
      isGitAvailable: true,
      isRepository: false,
      branch: null,
      ahead: 0,
      behind: 0,
      hasConflicts: false,
      files: [],
      remotes: [],
      history: [],
      message: "Project is not a Git repository yet."
    };
  }

  const [statusResult, remoteResult, historyResult] = await Promise.all([
    runGit(rootPath, ["status", "--porcelain=v1", "-b"]),
    runGit(rootPath, ["remote", "-v"]).catch(() => ({ stdout: "", stderr: "" })),
    runGit(rootPath, ["log", "--max-count=12", "--pretty=format:%H%x1f%an%x1f%cs%x1f%s"]).catch(() => ({
      stdout: "",
      stderr: ""
    }))
  ]);
  const parsedStatus = parseStatus(statusResult.stdout);

  return {
    rootPath,
    isGitAvailable: true,
    isRepository: true,
    branch: parsedStatus.branch,
    ahead: parsedStatus.ahead,
    behind: parsedStatus.behind,
    hasConflicts: parsedStatus.hasConflicts,
    files: parsedStatus.files,
    remotes: parseRemotes(remoteResult.stdout),
    history: parseHistory(historyResult.stdout),
    message: null
  };
}

export async function initializeGitRepository(input: GitRootInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    await runGit(rootPath, ["init"]);
    await markGitEnabled(rootPath);
    return {
      status: "success",
      message: "Initialized Git repository.",
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    return {
      status: "failed",
      message: operationMessage(error, "Unable to initialize Git repository.")
    };
  }
}

export async function getGitDiff(input: GitDiffInput): Promise<GitDiffResult> {
  const rootPath = await assertProjectRoot(input.rootPath);
  const args = input.filePath
    ? ["diff", "--", input.filePath]
    : ["diff", "--"];

  if (input.filePath) {
    resolveInsideProject(rootPath, input.filePath);
  }

  const result = await runGit(rootPath, args);
  const cachedResult = await runGit(rootPath, input.filePath ? ["diff", "--cached", "--", input.filePath] : ["diff", "--cached", "--"]);
  const status = await getGitStatus({ rootPath });
  const untrackedDiffs = status.files
    .filter((file) => file.kind === "untracked" && (!input.filePath || file.path === input.filePath))
    .slice(0, input.filePath ? 1 : 20);
  const renderedUntrackedDiffs = await Promise.all(
    untrackedDiffs.map((file) => untrackedFileDiff(rootPath, file.path).catch(() => ""))
  );
  const combined = [result.stdout, cachedResult.stdout, ...renderedUntrackedDiffs].filter(Boolean).join("\n");
  const truncated = truncateDiff(combined || "No diff for the selected scope.");

  return {
    rootPath,
    filePath: input.filePath ?? null,
    ...truncated
  };
}

export async function commitGitChanges(input: GitCommitInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    if (!(await isRepository(rootPath))) {
      throw new Error("Initialize Git before committing changes.");
    }

    await writeAiSnapshot({ ...input, rootPath });
    await runGit(rootPath, ["add", "-A"]);
    await runGit(rootPath, ["commit", "-m", input.message]);

    return {
      status: "success",
      message: `Committed changes: ${input.message}`,
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    return {
      status: "failed",
      message: operationMessage(error, "Unable to commit changes."),
      gitStatus: await getGitStatus({ rootPath }).catch(() => undefined)
    };
  }
}

export async function setGitRemote(input: GitRemoteInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    validateRemoteUrl(input.url);
    const existingStatus = await getGitStatus({ rootPath });
    if (!existingStatus.isRepository) {
      throw new Error("Initialize Git before connecting a GitHub remote.");
    }

    const hasRemote = existingStatus.remotes.some((remote) => remote.name === input.name);
    await runGit(rootPath, hasRemote ? ["remote", "set-url", input.name, input.url] : ["remote", "add", input.name, input.url]);

    return {
      status: "success",
      message: `Connected ${input.name} to ${input.url}.`,
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    return {
      status: "failed",
      message: operationMessage(error, "Unable to connect Git remote."),
      gitStatus: await getGitStatus({ rootPath }).catch(() => undefined)
    };
  }
}

export async function checkoutGitBranch(input: GitBranchInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    await runGit(rootPath, input.create ? ["checkout", "-b", input.branchName] : ["checkout", input.branchName]);

    return {
      status: "success",
      message: `${input.create ? "Created and switched to" : "Switched to"} branch ${input.branchName}.`,
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    return {
      status: "failed",
      message: operationMessage(error, "Unable to change Git branch."),
      gitStatus: await getGitStatus({ rootPath }).catch(() => undefined)
    };
  }
}

export async function pullGitRemote(input: GitSyncInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    const status = await getGitStatus({ rootPath });
    const branch = input.branch ?? status.branch;

    if (!branch) {
      throw new Error("A current branch is required before pulling.");
    }

    await runGit(rootPath, ["pull", "--ff-only", input.remote, branch]);
    return {
      status: "success",
      message: `Pulled ${input.remote}/${branch}.`,
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    const gitStatus = await getGitStatus({ rootPath }).catch(() => undefined);
    return {
      status: gitStatus?.hasConflicts ? "conflict" : "failed",
      message: operationMessage(error, "Unable to pull from remote."),
      ...(gitStatus ? { gitStatus } : {})
    };
  }
}

export async function pushGitRemote(input: GitSyncInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    const status = await getGitStatus({ rootPath });
    const branch = input.branch ?? status.branch;

    if (!branch) {
      throw new Error("A current branch is required before pushing.");
    }

    await runGit(rootPath, ["push", "-u", input.remote, branch]);
    return {
      status: "success",
      message: `Pushed ${branch} to ${input.remote}.`,
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    return {
      status: "failed",
      message: operationMessage(error, "Unable to push to remote."),
      gitStatus: await getGitStatus({ rootPath }).catch(() => undefined)
    };
  }
}

export async function restoreGitVersion(input: GitRestoreInput): Promise<GitOperationResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    if (input.filePath) {
      resolveInsideProject(rootPath, input.filePath);
      await runGit(rootPath, ["checkout", input.commitHash, "--", input.filePath]);
    } else {
      await runGit(rootPath, ["checkout", input.commitHash, "--", "."]);
    }

    return {
      status: "success",
      message: input.filePath
        ? `Restored ${input.filePath} from ${input.commitHash.slice(0, 10)}.`
        : `Restored project files from ${input.commitHash.slice(0, 10)}.`,
      gitStatus: await getGitStatus({ rootPath })
    };
  } catch (error) {
    return {
      status: "failed",
      message: operationMessage(error, "Unable to restore Git version."),
      gitStatus: await getGitStatus({ rootPath }).catch(() => undefined)
    };
  }
}
