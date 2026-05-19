import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import type {
  AuthorshipAuditEvent,
  AuthorshipAuditEventInput,
  AuthorshipAuditRecordResult,
  AuthorshipReport,
  AuthorshipReportExportResult,
  AuthorshipReportFileSummary,
  AuthorshipReportInput
} from "../../shared/schemas/authorship";
import { AuthorshipAuditEventSchema } from "../../shared/schemas/authorship";

const INTERNAL_DIR = ".latexai";
const AUDIT_DIR = "authorship";
const AUDIT_FILE = "events.jsonl";
const MAX_AUDIT_FILE_BYTES = 10 * 1024 * 1024;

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

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function auditTrailPath(rootPath: string): string {
  return resolveInsideProject(rootPath, `${INTERNAL_DIR}/${AUDIT_DIR}/${AUDIT_FILE}`);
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

function createEventId(event: AuthorshipAuditEventInput, occurredAt: string): string {
  return createHash("sha256")
    .update(
      [
        event.filePath,
        event.eventType,
        String(event.insertedTextLength),
        String(event.removedTextLength),
        event.contentHash ?? "",
        occurredAt,
        randomUUID()
      ].join("|")
    )
    .digest("hex")
    .slice(0, 20);
}

export async function recordAuthorshipAuditEvent(
  input: AuthorshipAuditEventInput
): Promise<AuthorshipAuditRecordResult> {
  const rootPath = await assertProjectRoot(input.rootPath);
  resolveInsideProject(rootPath, input.filePath);
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const event: AuthorshipAuditEvent = AuthorshipAuditEventSchema.parse({
    ...input,
    rootPath,
    id: createEventId(input, occurredAt),
    occurredAt
  });
  const filePath = auditTrailPath(rootPath);
  await mkdir(dirname(filePath), { recursive: true });

  if (await exists(filePath)) {
    const fileStat = await stat(filePath);
    if (fileStat.size > MAX_AUDIT_FILE_BYTES) {
      throw new Error("Authorship audit trail is too large to append safely.");
    }
  }

  await writeFile(filePath, `${JSON.stringify(event)}\n`, { encoding: "utf8", flag: "a" });

  return {
    status: "recorded",
    event,
    message: `Recorded ${event.eventType} authorship audit event for ${event.filePath}.`
  };
}

function emptyFileSummary(filePath: string): AuthorshipReportFileSummary {
  return {
    filePath,
    typedCharacters: 0,
    pastedCharacters: 0,
    bulkInsertedCharacters: 0,
    deletedCharacters: 0,
    aiInsertedCharacters: 0,
    saveEvents: 0
  };
}

function addEventToSummary(summary: AuthorshipReportFileSummary, event: AuthorshipAuditEvent): void {
  switch (event.eventType) {
    case "typing":
      summary.typedCharacters += event.insertedTextLength;
      break;
    case "paste":
      summary.pastedCharacters += event.insertedTextLength;
      break;
    case "bulk_insert":
      summary.bulkInsertedCharacters += event.insertedTextLength;
      break;
    case "deletion":
      summary.deletedCharacters += event.removedTextLength;
      break;
    case "ai_suggestion_applied":
      summary.aiInsertedCharacters += event.insertedTextLength;
      break;
    case "file_save":
      summary.saveEvents += 1;
      break;
  }
}

async function readAuditEvents(rootPath: string): Promise<AuthorshipAuditEvent[]> {
  const filePath = auditTrailPath(rootPath);
  if (!(await exists(filePath))) {
    return [];
  }

  const fileStat = await stat(filePath);
  if (fileStat.size > MAX_AUDIT_FILE_BYTES) {
    throw new Error("Authorship audit trail is too large to read safely.");
  }

  return (await readFile(filePath, "utf8"))
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => AuthorshipAuditEventSchema.parse(JSON.parse(line)));
}

export async function generateAuthorshipReport(input: AuthorshipReportInput): Promise<AuthorshipReport> {
  const rootPath = await assertProjectRoot(input.rootPath);
  const events = await readAuditEvents(rootPath);
  const summaries = new Map<string, AuthorshipReportFileSummary>();

  for (const event of events) {
    const summary = summaries.get(event.filePath) ?? emptyFileSummary(event.filePath);
    addEventToSummary(summary, event);
    summaries.set(event.filePath, summary);
  }

  const fileSummaries = [...summaries.values()].sort((left, right) => left.filePath.localeCompare(right.filePath));
  const typedCharacters = fileSummaries.reduce((total, summary) => total + summary.typedCharacters, 0);
  const pastedCharacters = fileSummaries.reduce((total, summary) => total + summary.pastedCharacters, 0);
  const bulkInsertedCharacters = fileSummaries.reduce((total, summary) => total + summary.bulkInsertedCharacters, 0);
  const deletedCharacters = fileSummaries.reduce((total, summary) => total + summary.deletedCharacters, 0);
  const aiInsertedCharacters = fileSummaries.reduce((total, summary) => total + summary.aiInsertedCharacters, 0);
  const externalInsertedCharacters = pastedCharacters + bulkInsertedCharacters + aiInsertedCharacters;
  const authorshipAssessment =
    events.length === 0
      ? "insufficient_audit_trail"
      : externalInsertedCharacters > 0
        ? "author_drafted_with_external_insertions"
        : "author_drafted_in_app";
  const statement =
    authorshipAssessment === "insufficient_audit_trail"
      ? "The project does not yet contain enough local audit data to support an authorship statement."
      : authorshipAssessment === "author_drafted_in_app"
        ? "The local audit trail supports that manuscript text was drafted through in-app typing events, with no recorded paste, bulk insertion, or AI-applied text events."
        : "The local audit trail shows author drafting activity and also records pasted, bulk-inserted, or AI-applied text that should be reviewed before making an authorship attestation.";

  return {
    rootPath,
    generatedAt: new Date().toISOString(),
    auditEventCount: events.length,
    firstEventAt: events[0]?.occurredAt ?? null,
    lastEventAt: events.at(-1)?.occurredAt ?? null,
    typedCharacters,
    pastedCharacters,
    bulkInsertedCharacters,
    deletedCharacters,
    aiInsertedCharacters,
    fileSummaries,
    authorshipAssessment,
    statement,
    limitations: [
      "This report records activity observed inside ScholarTeX only; it cannot prove what happened outside the app.",
      "Pasted or bulk-inserted text is counted by length and hash metadata only; the audit trail does not store the pasted text itself.",
      "The report can support an authorship declaration, but final confirmation remains the author's responsibility."
    ]
  };
}

function formatNullableDate(value: string | null): string {
  return value ?? "Not available";
}

function formatAuthorshipReportMarkdown(report: AuthorshipReport): string {
  const externalInsertedCharacters =
    report.pastedCharacters + report.bulkInsertedCharacters + report.aiInsertedCharacters;
  const fileRows = report.fileSummaries.length
    ? report.fileSummaries
        .map(
          (summary) =>
            `| ${summary.filePath} | ${summary.typedCharacters} | ${summary.pastedCharacters} | ${summary.bulkInsertedCharacters} | ${summary.aiInsertedCharacters} | ${summary.deletedCharacters} | ${summary.saveEvents} |`
        )
        .join("\n")
    : "| No file activity recorded | 0 | 0 | 0 | 0 | 0 | 0 |";

  return [
    "# ScholarTeX Authorship and Manuscript Integrity Report",
    "",
    `Generated at: ${report.generatedAt}`,
    `Project root: ${report.rootPath}`,
    "",
    "## Assessment",
    "",
    `Status: ${report.authorshipAssessment.replaceAll("_", " ")}`,
    "",
    report.statement,
    "",
    "This report supports a manuscript integrity review from activity observed inside ScholarTeX. It does not certify events outside this application.",
    "",
    "## Activity Summary",
    "",
    `Audit events: ${report.auditEventCount}`,
    `First event: ${formatNullableDate(report.firstEventAt)}`,
    `Last event: ${formatNullableDate(report.lastEventAt)}`,
    `Typed characters: ${report.typedCharacters}`,
    `Pasted characters: ${report.pastedCharacters}`,
    `Bulk inserted characters: ${report.bulkInsertedCharacters}`,
    `AI-applied inserted characters: ${report.aiInsertedCharacters}`,
    `External or AI inserted characters: ${externalInsertedCharacters}`,
    `Deleted characters: ${report.deletedCharacters}`,
    "",
    "## File Summary",
    "",
    "| File | Typed | Pasted | Bulk inserted | AI-applied | Deleted | Saves |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    fileRows,
    "",
    "## Limitations",
    "",
    ...report.limitations.map((limitation) => `- ${limitation}`),
    "",
    "## Author Declaration Support",
    "",
    "Based on the local ScholarTeX audit trail, the statement above may be used as supporting evidence for an author declaration. The author remains responsible for confirming that all manuscript ideas, claims, evidence, and wording comply with their institution, venue, and collaborator policies.",
    ""
  ].join("\n");
}

export async function exportAuthorshipReport(
  input: AuthorshipReportInput
): Promise<AuthorshipReportExportResult> {
  try {
    const report = await generateAuthorshipReport(input);
    const timestamp = report.generatedAt.replace(/[:.]/gu, "-");
    const relativePath = `${INTERNAL_DIR}/${AUDIT_DIR}/authorship-report-${timestamp}.md`;
    const filePath = resolveInsideProject(report.rootPath, relativePath);
    const content = formatAuthorshipReportMarkdown(report);

    await writeTextFileAtomically(filePath, content);

    return {
      content,
      filePath,
      message: `Exported authorship report to ${relativePath}.`,
      report,
      status: "exported"
    };
  } catch (error) {
    return {
      content: "",
      filePath: "",
      message: error instanceof Error ? error.message : "Unable to export authorship report.",
      report: null,
      status: "failed"
    };
  }
}
