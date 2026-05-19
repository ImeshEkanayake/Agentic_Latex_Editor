import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type {
  ClearLocalDataInput,
  ClearLocalDataResult,
  ClearableLocalDataArtifactKind,
  ExportLocalDataManifestInput,
  ExportLocalDataManifestResult,
  LocalDataArtifact,
  LocalDataArtifactKind,
  LocalDataStatus,
  LocalDataStatusInput
} from "../../shared/schemas/privacy";

const INTERNAL_DIR = ".latexai";
const MAX_ARTIFACT_SCAN_FILES = 20_000;

interface ArtifactDefinition {
  canClear: boolean;
  kind: LocalDataArtifactKind;
  label: string;
  relativePath: string;
}

const ARTIFACT_DEFINITIONS: ArtifactDefinition[] = [
  {
    canClear: false,
    kind: "settings",
    label: "Project settings",
    relativePath: `${INTERNAL_DIR}/settings.json`
  },
  {
    canClear: true,
    kind: "document_index",
    label: "Document index database",
    relativePath: `${INTERNAL_DIR}/document-index.sqlite`
  },
  {
    canClear: true,
    kind: "review_cache",
    label: "Supervisor review cache",
    relativePath: `${INTERNAL_DIR}/review-cache`
  },
  {
    canClear: false,
    kind: "git_snapshots",
    label: "Git AI review snapshots",
    relativePath: `${INTERNAL_DIR}/git-snapshots`
  },
  {
    canClear: false,
    kind: "advanced_reports",
    label: "Advanced review exports",
    relativePath: `${INTERNAL_DIR}/reports`
  },
  {
    canClear: false,
    kind: "agent_audit",
    label: "Agent audit log",
    relativePath: `${INTERNAL_DIR}/agent-audit`
  },
  {
    canClear: false,
    kind: "agent_runs",
    label: "Headless agent run logs",
    relativePath: `${INTERNAL_DIR}/agent-runs`
  },
  {
    canClear: false,
    kind: "authorship_audit",
    label: "Authorship audit trail",
    relativePath: `${INTERNAL_DIR}/authorship`
  },
  {
    canClear: true,
    kind: "recovery",
    label: "Recovery snapshots",
    relativePath: `${INTERNAL_DIR}/recovery`
  },
  {
    canClear: true,
    kind: "project_lock",
    label: "Project lock heartbeat",
    relativePath: `${INTERNAL_DIR}/project.lock`
  },
  {
    canClear: false,
    kind: "privacy_exports",
    label: "Privacy manifests",
    relativePath: `${INTERNAL_DIR}/privacy`
  }
];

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

async function artifactSize(path: string): Promise<{ byteSize: number; fileCount: number }> {
  const pathStat = await stat(path);

  if (pathStat.isFile()) {
    return {
      byteSize: pathStat.size,
      fileCount: 1
    };
  }

  if (!pathStat.isDirectory()) {
    return {
      byteSize: 0,
      fileCount: 0
    };
  }

  let byteSize = 0;
  let fileCount = 0;

  async function visit(directory: string): Promise<void> {
    if (fileCount >= MAX_ARTIFACT_SCAN_FILES) {
      return;
    }

    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = join(directory, entry.name);

      if (entry.isDirectory()) {
        await visit(entryPath);
      } else if (entry.isFile()) {
        const entryStat = await stat(entryPath);
        byteSize += entryStat.size;
        fileCount += 1;
      }
    }
  }

  await visit(path);
  return { byteSize, fileCount };
}

async function inspectArtifact(rootPath: string, definition: ArtifactDefinition): Promise<LocalDataArtifact> {
  const absolutePath = resolveInsideProject(rootPath, definition.relativePath);

  if (!(await exists(absolutePath))) {
    return {
      byteSize: 0,
      canClear: definition.canClear,
      exists: false,
      fileCount: 0,
      kind: definition.kind,
      label: definition.label,
      path: definition.relativePath
    };
  }

  const size = await artifactSize(absolutePath);

  return {
    byteSize: size.byteSize,
    canClear: definition.canClear,
    exists: true,
    fileCount: size.fileCount,
    kind: definition.kind,
    label: definition.label,
    path: definition.relativePath
  };
}

function notesForStatus(artifacts: LocalDataArtifact[]): string[] {
  const notes = [
    "ScholarTeX stores project-local metadata under .latexai/ and does not upload it by default.",
    "The privacy manifest exports metadata only: paths, byte sizes, counts, and timestamps, not manuscript content.",
    "Settings, exported reports, and Git review snapshots are preserved by cleanup actions."
  ];

  if (artifacts.some((artifact) => artifact.kind === "recovery" && artifact.exists)) {
    notes.push("Recovery snapshots may contain unsaved editor text from stale-save conflicts.");
  }

  if (artifacts.some((artifact) => artifact.kind === "review_cache" && artifact.exists)) {
    notes.push("Review cache files may contain AI feedback, source-linked suggestions, and prompt metadata.");
  }

  return notes;
}

export async function getLocalDataStatus(input: LocalDataStatusInput): Promise<LocalDataStatus> {
  const rootPath = await assertProjectRoot(input.rootPath);
  const artifacts = await Promise.all(
    ARTIFACT_DEFINITIONS.map((definition) => inspectArtifact(rootPath, definition))
  );
  const totalBytes = artifacts.reduce((sum, artifact) => sum + artifact.byteSize, 0);

  return {
    artifacts,
    checkedAt: new Date().toISOString(),
    privacyNotes: notesForStatus(artifacts),
    rootPath,
    totalBytes
  };
}

export async function exportLocalDataManifest(
  input: ExportLocalDataManifestInput
): Promise<ExportLocalDataManifestResult> {
  try {
    const status = await getLocalDataStatus(input);
    const timestamp = status.checkedAt.replace(/[:.]/gu, "-");
    const relativePath = `${INTERNAL_DIR}/privacy/local-data-manifest-${timestamp}.json`;
    const filePath = resolveInsideProject(status.rootPath, relativePath);
    const content = `${JSON.stringify(
      {
        exportedAt: status.checkedAt,
        rootPath: status.rootPath,
        totalBytes: status.totalBytes,
        artifacts: status.artifacts,
        privacyNotes: status.privacyNotes
      },
      null,
      2
    )}\n`;

    await writeTextFileAtomically(filePath, content);

    return {
      content,
      filePath,
      message: `Exported local data manifest to ${relativePath}.`,
      status: "exported"
    };
  } catch (error) {
    return {
      content: "",
      filePath: "",
      message: error instanceof Error ? error.message : "Unable to export local data manifest.",
      status: "failed"
    };
  }
}

export async function clearLocalData(input: ClearLocalDataInput): Promise<ClearLocalDataResult> {
  const rootPath = await assertProjectRoot(input.rootPath);
  const uniqueKinds = [...new Set(input.kinds)];
  const clearable = new Set<ClearableLocalDataArtifactKind>([
    "document_index",
    "project_lock",
    "recovery",
    "review_cache"
  ]);

  for (const kind of uniqueKinds) {
    if (!clearable.has(kind)) {
      throw new Error(`${kind} cannot be cleared by the local data cleanup action.`);
    }

    const definition = ARTIFACT_DEFINITIONS.find((artifact) => artifact.kind === kind);
    if (!definition?.canClear) {
      throw new Error(`${kind} cannot be cleared by the local data cleanup action.`);
    }

    await rm(resolveInsideProject(rootPath, definition.relativePath), { recursive: true, force: true });

    if (kind === "document_index") {
      await rm(resolveInsideProject(rootPath, `${INTERNAL_DIR}/document-index.sql`), { force: true });
    }
  }

  const updatedStatus = await getLocalDataStatus({ rootPath });

  return {
    clearedKinds: uniqueKinds,
    message: `Cleared ${uniqueKinds.length} local data artifact group(s).`,
    status: "cleared",
    updatedStatus
  };
}
