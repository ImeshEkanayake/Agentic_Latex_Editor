import { z } from "zod";

export const CompileDiagnosticSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(["error", "warning", "info"]),
  category: z.enum([
    "syntax",
    "missing_package",
    "missing_file",
    "citation",
    "reference",
    "layout",
    "compiler",
    "unknown"
  ]),
  filePath: z.string().min(1),
  line: z.number().int().positive().nullable(),
  message: z.string().min(1),
  raw: z.string().min(1)
});

export const CompileInputSchema = z.object({
  rootPath: z.string().min(1),
  mainFile: z.string().min(1)
});

export const LatexmkStatusSchema = z.object({
  available: z.boolean(),
  version: z.string().nullable(),
  message: z.string().nullable()
});

export const CompileResultSchema = z.object({
  status: z.enum(["success", "failed", "tool_missing"]),
  rootPath: z.string().min(1),
  mainFile: z.string().min(1),
  pdfPath: z.string().nullable(),
  command: z.array(z.string().min(1)),
  durationMs: z.number().nonnegative(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime(),
  stdout: z.string(),
  stderr: z.string(),
  log: z.string(),
  diagnostics: z.array(CompileDiagnosticSchema)
});

export type CompileDiagnostic = z.infer<typeof CompileDiagnosticSchema>;
export type CompileInput = z.infer<typeof CompileInputSchema>;
export type CompileResult = z.infer<typeof CompileResultSchema>;
export type LatexmkStatus = z.infer<typeof LatexmkStatusSchema>;
