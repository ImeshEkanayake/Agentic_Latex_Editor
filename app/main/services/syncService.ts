import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import type {
  CollaborationExternalChange,
  CollaborationLock,
  CollaborationProvider,
  CollaborationStatus,
  CollaborationStatusInput,
  RecoverySnapshot
} from "../../shared/schemas/sync";

const INTERNAL_DIR = ".latexai";
const LOCK_FILE = "project.lock";
const RECOVERY_DIR = "recovery";
const MAX_TREE_SCAN_FILES = 5000;
const MAX_RECOVERY_SNAPSHOTS = 20;
const LOCK_STALE_MS = 2 * 60 * 1000;
const DEFAULT_OWNER_ID = `process-${process.pid}`;
const IGNORED_NAMES = new Set([".git", ".latexai", "node_modules", "out", "dist", "build", ".DS_Store"]);

interface LockFileContent {
  app?: string;
  ownerId?: string;
  pid?: number;
  updatedAt?: string;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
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
    throw new Error("Project root must be a directory.");
  }

  return root;
}

function sha256(content: string): string {
  return createHash("sha256").update(content).digest("hex");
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

function normalizePathForMatch(value: string): string {
  return value.split(sep).join("/").toLowerCase();
}

function detectProvider(rootPath: string, gitBacked: boolean): CollaborationProvider {
  const normalized = normalizePathForMatch(rootPath);

  if (normalized.includes("/dropbox/")) {
    return "dropbox";
  }

  if (normalized.includes("/google drive/") || normalized.includes("/drivefs/")) {
    return "google_drive";
  }

  if (normalized.includes("/mobile documents/") || normalized.includes("/icloud drive/")) {
    return "icloud";
  }

  if (normalized.includes("/onedrive")) {
    return "onedrive";
  }

  return gitBacked ? "github" : "local";
}

function providerGuidance(provider: CollaborationProvider, gitBacked: boolean): string[] {
  const guidance = [
    "ScholarTeX detects external file changes and refuses stale saves for the active file.",
    "Use Git commits before pulling, pushing, or resolving collaborator changes."
  ];

  if (provider === "dropbox" || provider === "google_drive" || provider === "icloud" || provider === "onedrive") {
    guidance.unshift("This project appears to live in a synced folder. Let the sync client finish before compiling or committing.");
  } else if (gitBacked) {
    guidance.unshift("This project is Git-backed. Use the Git panel for branch, pull, push, history, and restore workflows.");
  } else {
    guidance.unshift("This project is local-only. Initialize Git before sharing it with collaborators.");
  }

  return guidance;
}

async function readLock(lockPath: string): Promise<LockFileContent | null> {
  try {
    const raw = await readFile(lockPath, "utf8");
    const parsed = JSON.parse(raw) as LockFileContent;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function refreshProjectLock(rootPath: string, ownerId: string, checkedAt: string): Promise<CollaborationLock> {
  const lockPath = join(rootPath, INTERNAL_DIR, LOCK_FILE);
  const existingLock = (await exists(lockPath)) ? await readLock(lockPath) : null;
  const existingUpdatedAt = existingLock?.updatedAt ? Date.parse(existingLock.updatedAt) : Number.NaN;
  const isForeign = Boolean(existingLock?.ownerId && existingLock.ownerId !== ownerId);
  const isFresh = Number.isFinite(existingUpdatedAt) && Date.now() - existingUpdatedAt < LOCK_STALE_MS;

  if (isForeign && isFresh) {
    return {
      message: "Another ScholarTeX window appears to have this project open.",
      ownerId: existingLock?.ownerId ?? null,
      status: "foreign",
      updatedAt: existingLock?.updatedAt ?? null
    };
  }

  await writeTextFileAtomically(
    lockPath,
    `${JSON.stringify(
      {
        app: "ScholarTeX",
        ownerId,
        pid: process.pid,
        updatedAt: checkedAt
      },
      null,
      2
    )}\n`
  );

  if (isForeign) {
    return {
      message: "A stale project lock was reclaimed by this window.",
      ownerId,
      status: "stale_reclaimed",
      updatedAt: checkedAt
    };
  }

  return {
    message: "This window owns the active project lock.",
    ownerId,
    status: "owned",
    updatedAt: checkedAt
  };
}

async function scanProjectFiles(rootPath: string): Promise<string[]> {
  const files: string[] = [];

  async function visit(directory: string): Promise<void> {
    if (files.length >= MAX_TREE_SCAN_FILES) {
      return;
    }

    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_NAMES.has(entry.name)) {
        continue;
      }

      const absolutePath = join(directory, entry.name);
      const relativePath = relative(rootPath, absolutePath).split(sep).join("/");

      if (entry.isDirectory()) {
        await visit(absolutePath);
      } else if (entry.isFile()) {
        files.push(relativePath);
      }
    }
  }

  await visit(rootPath);
  return files.sort((left, right) => left.localeCompare(right));
}

function treeChangeIssues(input: {
  actualFilePaths: string[];
  checkedAt: string;
  knownFilePaths: string[];
}): CollaborationExternalChange[] {
  const known = new Set(input.knownFilePaths);
  const actual = new Set(input.actualFilePaths);
  const added = input.actualFilePaths.filter((filePath) => !known.has(filePath));
  const deleted = input.knownFilePaths.filter((filePath) => !actual.has(filePath));
  const changes: CollaborationExternalChange[] = [];

  if (added.length > 0) {
    changes.push({
      detectedAt: input.checkedAt,
      filePath: null,
      id: `files-added-${sha256(added.join("|")).slice(0, 12)}`,
      kind: "files_added",
      message: `${added.length} file(s) appeared on disk outside the current project tree.`,
      severity: "info"
    });
  }

  if (deleted.length > 0) {
    changes.push({
      detectedAt: input.checkedAt,
      filePath: null,
      id: `files-deleted-${sha256(deleted.join("|")).slice(0, 12)}`,
      kind: "files_deleted",
      message: `${deleted.length} file(s) disappeared from disk outside the current project tree.`,
      severity: "warning"
    });
  }

  return changes;
}

async function activeFileChange(input: {
  activeFilePath?: string;
  checkedAt: string;
  expectedActiveFileHash?: string;
  rootPath: string;
}): Promise<CollaborationExternalChange | null> {
  if (!input.activeFilePath || !input.expectedActiveFileHash) {
    return null;
  }

  const filePath = resolveInsideProject(input.rootPath, input.activeFilePath);
  const content = await readFile(filePath, "utf8");
  const contentHash = sha256(content);

  if (contentHash === input.expectedActiveFileHash) {
    return null;
  }

  return {
    contentHash,
    detectedAt: input.checkedAt,
    filePath: input.activeFilePath,
    id: `active-file-${contentHash.slice(0, 12)}`,
    kind: "active_file_modified",
    message: `${input.activeFilePath} changed on disk after it was opened.`,
    severity: "danger"
  };
}

async function listRecoverySnapshots(rootPath: string): Promise<RecoverySnapshot[]> {
  const recoveryRoot = join(rootPath, INTERNAL_DIR, RECOVERY_DIR);

  if (!(await exists(recoveryRoot))) {
    return [];
  }

  const entries = await readdir(recoveryRoot, { withFileTypes: true });
  const snapshots: RecoverySnapshot[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(recoveryRoot, entry.name), "utf8");
      const parsed = JSON.parse(raw) as RecoverySnapshot;
      if (parsed.createdAt && parsed.filePath && parsed.snapshotPath && parsed.reason) {
        snapshots.push(parsed);
      }
    } catch {
      continue;
    }
  }

  return snapshots
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, MAX_RECOVERY_SNAPSHOTS);
}

function safeSnapshotName(filePath: string): string {
  return filePath.replace(/[^a-z0-9._-]+/giu, "-").replace(/^-|-$/gu, "").slice(0, 120) || "file";
}

export async function createRecoverySnapshot(input: {
  content: string;
  filePath: string;
  reason: string;
  rootPath: string;
}): Promise<RecoverySnapshot> {
  const rootPath = await assertProjectRoot(input.rootPath);
  assertSafeRelativePath(input.filePath);
  const createdAt = new Date().toISOString();
  const timestamp = createdAt.replace(/[:.]/gu, "-");
  const baseName = `${timestamp}-${safeSnapshotName(input.filePath)}`;
  const snapshotTextPath = `${INTERNAL_DIR}/${RECOVERY_DIR}/${baseName}.txt`;
  const snapshotMetaPath = `${INTERNAL_DIR}/${RECOVERY_DIR}/${baseName}.json`;
  const snapshot: RecoverySnapshot = {
    createdAt,
    filePath: input.filePath,
    reason: input.reason,
    snapshotPath: snapshotTextPath
  };

  await writeTextFileAtomically(resolveInsideProject(rootPath, snapshotTextPath), input.content);
  await writeTextFileAtomically(resolveInsideProject(rootPath, snapshotMetaPath), `${JSON.stringify(snapshot, null, 2)}\n`);

  return snapshot;
}

export async function getCollaborationStatus(input: CollaborationStatusInput): Promise<CollaborationStatus> {
  const rootPath = await assertProjectRoot(input.rootPath);
  const checkedAt = new Date().toISOString();
  const ownerId = input.clientId?.trim() || DEFAULT_OWNER_ID;
  const gitBacked = await exists(join(rootPath, ".git"));
  const provider = detectProvider(rootPath, gitBacked);
  const isSyncedFolder = provider !== "local" && provider !== "github";
  const externalChanges: CollaborationExternalChange[] = [];
  let lock: CollaborationLock;

  try {
    lock = await refreshProjectLock(rootPath, ownerId, checkedAt);
  } catch {
    lock = {
      message: "Project lock could not be written.",
      ownerId: null,
      status: "unavailable",
      updatedAt: null
    };
  }

  try {
    const activeChange = await activeFileChange({
      activeFilePath: input.activeFilePath,
      checkedAt,
      expectedActiveFileHash: input.expectedActiveFileHash,
      rootPath
    });

    if (activeChange) {
      externalChanges.push(activeChange);
    }
  } catch {
    externalChanges.push({
      detectedAt: checkedAt,
      filePath: input.activeFilePath ?? null,
      id: "project-unavailable",
      kind: "project_unavailable",
      message: "The active file could not be read from disk.",
      severity: "danger"
    });
  }

  if (input.knownFilePaths && input.knownFilePaths.length > 0) {
    const actualFilePaths = await scanProjectFiles(rootPath);
    externalChanges.push(
      ...treeChangeIssues({
        actualFilePaths,
        checkedAt,
        knownFilePaths: input.knownFilePaths
      })
    );
  }

  return {
    checkedAt,
    externalChanges,
    gitBacked,
    guidance: providerGuidance(provider, gitBacked),
    isSyncedFolder,
    lock,
    provider,
    recoverySnapshots: await listRecoverySnapshots(rootPath),
    rootPath
  };
}

export function collaborationProviderLabel(provider: CollaborationProvider): string {
  const labels: Record<CollaborationProvider, string> = {
    dropbox: "Dropbox",
    github: "Git/GitHub",
    google_drive: "Google Drive",
    icloud: "iCloud Drive",
    local: "Local folder",
    onedrive: "OneDrive"
  };

  return labels[provider];
}
