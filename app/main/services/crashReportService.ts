import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const CRASH_REPORT_DIR = "crash-reports";
const MAX_DETAIL_CHARS = 20_000;
const MAX_REPORTS = 50;

export type CrashReportSeverity = "fatal" | "error" | "warning";
export type CrashReportSource =
  | "main-process"
  | "renderer-process"
  | "renderer-unresponsive"
  | "unhandled-rejection"
  | "uncaught-exception";

export interface CrashReportInput {
  appVersion?: string;
  detail?: unknown;
  message: string;
  severity: CrashReportSeverity;
  source: CrashReportSource;
}

export interface CrashReportRecord {
  appVersion: string | null;
  createdAt: string;
  detail: string | null;
  id: string;
  message: string;
  platform: NodeJS.Platform;
  release: string;
  severity: CrashReportSeverity;
  source: CrashReportSource;
}

export interface CrashReportWriteResult {
  filePath: string;
  record: CrashReportRecord;
}

export interface CrashReportService {
  installProcessHandlers: () => void;
  report: (input: CrashReportInput) => Promise<CrashReportWriteResult>;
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

function detailToString(detail: unknown): string | null {
  if (detail === undefined || detail === null) {
    return null;
  }

  if (detail instanceof Error) {
    return `${detail.name}: ${detail.message}\n${detail.stack ?? ""}`.trim().slice(0, MAX_DETAIL_CHARS);
  }

  if (typeof detail === "string") {
    return detail.slice(0, MAX_DETAIL_CHARS);
  }

  try {
    return JSON.stringify(detail, null, 2).slice(0, MAX_DETAIL_CHARS);
  } catch {
    return String(detail).slice(0, MAX_DETAIL_CHARS);
  }
}

function reportId(input: Pick<CrashReportRecord, "createdAt" | "message" | "source">): string {
  return createHash("sha256").update(`${input.createdAt}|${input.source}|${input.message}`).digest("hex").slice(0, 16);
}

async function pruneOldReports(reportDirectory: string): Promise<void> {
  const entries = await readdir(reportDirectory).catch(() => []);
  const reports = (
    await Promise.all(
      entries
        .filter((entry) => entry.endsWith(".json"))
        .map(async (entry) => {
          const filePath = join(reportDirectory, entry);
          const fileStat = await stat(filePath).catch(() => null);
          return fileStat?.isFile() ? { filePath, mtimeMs: fileStat.mtimeMs } : null;
        })
    )
  )
    .filter((entry): entry is { filePath: string; mtimeMs: number } => Boolean(entry))
    .sort((left, right) => right.mtimeMs - left.mtimeMs);

  await Promise.all(reports.slice(MAX_REPORTS).map((entry) => rm(entry.filePath, { force: true })));
}

export function createCrashReportService(input: {
  appVersion?: string;
  reportRoot: string;
}): CrashReportService {
  const reportDirectory = join(input.reportRoot, CRASH_REPORT_DIR);
  let processHandlersInstalled = false;

  async function report(reportInput: CrashReportInput): Promise<CrashReportWriteResult> {
    const createdAt = new Date().toISOString();
    const record: CrashReportRecord = {
      appVersion: reportInput.appVersion ?? input.appVersion ?? null,
      createdAt,
      detail: detailToString(reportInput.detail),
      id: reportId({
        createdAt,
        message: reportInput.message,
        source: reportInput.source
      }),
      message: reportInput.message.slice(0, 1_000),
      platform: process.platform,
      release: process.release.name,
      severity: reportInput.severity,
      source: reportInput.source
    };
    const filePath = join(reportDirectory, `${record.createdAt.replace(/[:.]/gu, "-")}-${record.id}.json`);

    await writeTextFileAtomically(filePath, `${JSON.stringify(record, null, 2)}\n`);
    await pruneOldReports(reportDirectory);

    return { filePath, record };
  }

  function installProcessHandlers(): void {
    if (processHandlersInstalled) {
      return;
    }

    processHandlersInstalled = true;
    process.on("uncaughtException", (error) => {
      void report({
        detail: error,
        message: error.message,
        severity: "fatal",
        source: "uncaught-exception"
      });
    });
    process.on("unhandledRejection", (reason) => {
      void report({
        detail: reason,
        message: reason instanceof Error ? reason.message : "Unhandled promise rejection",
        severity: "error",
        source: "unhandled-rejection"
      });
    });
  }

  return {
    installProcessHandlers,
    report
  };
}

