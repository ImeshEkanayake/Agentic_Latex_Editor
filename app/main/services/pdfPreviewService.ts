import { readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { PdfPreviewData, PdfPreviewInput } from "../../shared/schemas/pdf";

const MAX_PREVIEW_PDF_BYTES = 25 * 1024 * 1024;

function assertPdfPathInsideProject(rootPathInput: string, pdfPathInput: string): {
  rootPath: string;
  pdfPath: string;
} {
  const rootPath = resolve(rootPathInput);
  const pdfPath = resolve(pdfPathInput);

  if (pdfPath !== rootPath && !pdfPath.startsWith(`${rootPath}${sep}`)) {
    throw new Error("PDF preview path must stay inside the project.");
  }

  if (!pdfPath.toLowerCase().endsWith(".pdf")) {
    throw new Error("Preview file must be a PDF.");
  }

  return { rootPath, pdfPath };
}

export async function readPdfForPreview(input: PdfPreviewInput): Promise<PdfPreviewData> {
  const { rootPath, pdfPath } = assertPdfPathInsideProject(input.rootPath, input.pdfPath);
  const fileStat = await stat(pdfPath);

  if (!fileStat.isFile()) {
    throw new Error("PDF preview path is not a file.");
  }

  if (fileStat.size > MAX_PREVIEW_PDF_BYTES) {
    throw new Error("PDF is too large for inline preview.");
  }

  const pdfBuffer = await readFile(pdfPath);

  if (!pdfBuffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
    throw new Error("Preview file does not look like a valid PDF.");
  }

  return {
    rootPath,
    pdfPath,
    dataUrl: `data:application/pdf;base64,${pdfBuffer.toString("base64")}`,
    byteLength: pdfBuffer.byteLength,
    loadedAt: new Date().toISOString()
  };
}
