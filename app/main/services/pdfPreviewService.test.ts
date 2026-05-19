import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readPdfForPreview } from "./pdfPreviewService";

describe("pdfPreviewService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-pdf-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("returns a bounded PDF data URL for a valid project PDF", async () => {
    const pdfPath = join(temporaryRoot, "main.pdf");
    await writeFile(pdfPath, "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "utf8");

    const preview = await readPdfForPreview({
      rootPath: temporaryRoot,
      pdfPath
    });

    expect(preview.pdfPath).toBe(pdfPath);
    expect(preview.dataUrl).toMatch(/^data:application\/pdf;base64,/);
    expect(preview.byteLength).toBeGreaterThan(0);
  });

  it("rejects PDF paths outside the project root", async () => {
    const outsidePdf = join(tmpdir(), `outside-${Date.now()}.pdf`);
    await writeFile(outsidePdf, "%PDF-1.4\n", "utf8");

    await expect(
      readPdfForPreview({
        rootPath: temporaryRoot,
        pdfPath: outsidePdf
      })
    ).rejects.toThrow("inside the project");

    await rm(outsidePdf, { force: true });
  });

  it("rejects non-PDF content even with a PDF extension", async () => {
    const pdfPath = join(temporaryRoot, "not-really.pdf");
    await writeFile(pdfPath, "plain text", "utf8");

    await expect(
      readPdfForPreview({
        rootPath: temporaryRoot,
        pdfPath
      })
    ).rejects.toThrow("valid PDF");
  });
});
