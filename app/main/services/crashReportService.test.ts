import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCrashReportService } from "./crashReportService";

describe("crashReportService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-crash-reports-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("writes bounded local crash reports without manuscript content assumptions", async () => {
    const service = createCrashReportService({
      appVersion: "0.1.0",
      reportRoot: temporaryRoot
    });

    const result = await service.report({
      detail: new Error(`boom ${"x".repeat(25_000)}`),
      message: "Renderer process ended: crashed",
      severity: "fatal",
      source: "renderer-process"
    });

    expect(result.filePath).toContain("crash-reports");
    expect(result.record).toMatchObject({
      appVersion: "0.1.0",
      message: "Renderer process ended: crashed",
      severity: "fatal",
      source: "renderer-process"
    });
    expect(result.record.detail?.length).toBeLessThanOrEqual(20_000);

    const reports = await readdir(join(temporaryRoot, "crash-reports"));
    expect(reports).toHaveLength(1);
    const reportContent = await readFile(join(temporaryRoot, "crash-reports", reports[0]!), "utf8");
    expect(reportContent).toContain("\"source\": \"renderer-process\"");
    expect(reportContent).not.toContain("main.tex");
  });

  it("keeps only the newest local crash reports", async () => {
    const service = createCrashReportService({
      reportRoot: temporaryRoot
    });

    for (let index = 0; index < 55; index += 1) {
      await service.report({
        message: `Crash ${index}`,
        severity: "error",
        source: "main-process"
      });
    }

    const reports = await readdir(join(temporaryRoot, "crash-reports"));
    expect(reports).toHaveLength(50);
  });
});
