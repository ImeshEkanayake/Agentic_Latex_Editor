import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import { exportAuthorshipReport, generateAuthorshipReport, recordAuthorshipAuditEvent } from "./authorshipAuditService";

describe("authorshipAuditService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-authorship-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("records local writing events and summarizes authorship evidence without storing raw pasted text", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "AuditTrail"
    });

    const typing = await recordAuthorshipAuditEvent({
      rootPath: project.rootPath,
      filePath: project.mainFile,
      eventType: "typing",
      insertedTextLength: 42,
      removedTextLength: 0,
      contentHash: "hash-after-typing",
      occurredAt: "2026-05-19T06:00:00.000Z"
    });
    await recordAuthorshipAuditEvent({
      rootPath: project.rootPath,
      filePath: project.mainFile,
      eventType: "paste",
      insertedTextLength: 120,
      removedTextLength: 0,
      contentHash: "hash-after-paste",
      occurredAt: "2026-05-19T06:01:00.000Z"
    });
    await recordAuthorshipAuditEvent({
      rootPath: project.rootPath,
      filePath: project.mainFile,
      eventType: "file_save",
      insertedTextLength: 0,
      removedTextLength: 0,
      contentHash: "hash-after-save",
      occurredAt: "2026-05-19T06:02:00.000Z"
    });

    const report = await generateAuthorshipReport({ rootPath: project.rootPath });

    expect(typing.status).toBe("recorded");
    expect(report).toMatchObject({
      auditEventCount: 3,
      firstEventAt: "2026-05-19T06:00:00.000Z",
      lastEventAt: "2026-05-19T06:02:00.000Z",
      typedCharacters: 42,
      pastedCharacters: 120,
      authorshipAssessment: "author_drafted_with_external_insertions"
    });
    expect(report.fileSummaries).toEqual([
      expect.objectContaining({
        filePath: project.mainFile,
        typedCharacters: 42,
        pastedCharacters: 120,
        saveEvents: 1
      })
    ]);
    expect(JSON.stringify(report)).not.toContain("pasted manuscript text");
    expect(report.limitations).toContain(
      "The report can support an authorship declaration, but final confirmation remains the author's responsibility."
    );
  });

  it("reports insufficient evidence when no audit trail exists", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "EmptyAuditTrail"
    });

    await expect(generateAuthorshipReport({ rootPath: project.rootPath })).resolves.toMatchObject({
      auditEventCount: 0,
      authorshipAssessment: "insufficient_audit_trail",
      typedCharacters: 0,
      pastedCharacters: 0
    });
  });

  it("exports a durable markdown authorship report without manuscript text", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ExportedAuditTrail"
    });
    await recordAuthorshipAuditEvent({
      rootPath: project.rootPath,
      filePath: project.mainFile,
      eventType: "typing",
      insertedTextLength: 64,
      removedTextLength: 0,
      contentHash: "hash-after-typing",
      occurredAt: "2026-05-19T06:00:00.000Z"
    });

    const result = await exportAuthorshipReport({ rootPath: project.rootPath });

    expect(result).toMatchObject({
      status: "exported",
      filePath: expect.stringContaining(".latexai/authorship/authorship-report-"),
      report: expect.objectContaining({
        typedCharacters: 64,
        authorshipAssessment: "author_drafted_in_app"
      })
    });
    await expect(readFile(result.filePath, "utf8")).resolves.toContain(
      "# ScholarTeX Authorship and Manuscript Integrity Report"
    );
    expect(result.content).toContain("Author Declaration Support");
    expect(result.content).toContain("| File | Typed | Pasted | Bulk inserted | AI-applied | Deleted | Saves |");
    expect(result.content).not.toContain("hash-after-typing");
  });

  it("rejects audit events that target files outside the project", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "UnsafeAuditTrail"
    });

    await expect(
      recordAuthorshipAuditEvent({
        rootPath: project.rootPath,
        filePath: "../outside.tex",
        eventType: "typing",
        insertedTextLength: 1,
        removedTextLength: 0,
        contentHash: "hash"
      })
    ).rejects.toThrow("File path must stay inside the project.");
  });
});
