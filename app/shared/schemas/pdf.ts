import { z } from "zod";

export const PdfPreviewInputSchema = z.object({
  rootPath: z.string().min(1),
  pdfPath: z.string().min(1)
});

export const PdfPreviewDataSchema = z.object({
  rootPath: z.string().min(1),
  pdfPath: z.string().min(1),
  dataUrl: z.string().startsWith("data:application/pdf;base64,"),
  byteLength: z.number().int().positive(),
  loadedAt: z.string().datetime()
});

export type PdfPreviewInput = z.infer<typeof PdfPreviewInputSchema>;
export type PdfPreviewData = z.infer<typeof PdfPreviewDataSchema>;
