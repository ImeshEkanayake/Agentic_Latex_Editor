import { z } from "zod";

export const KnowledgeIndexInputSchema = z.object({
  rootPath: z.string().min(1)
});

export const KnowledgeFileKindSchema = z.enum(["code", "csv", "json", "markdown", "pdf", "text"]);

export const KnowledgeFileSchema = z.object({
  filePath: z.string().min(1),
  kind: KnowledgeFileKindSchema,
  title: z.string().min(1),
  byteSize: z.number().int().nonnegative(),
  lineCount: z.number().int().nonnegative(),
  chunkCount: z.number().int().nonnegative()
});

export const KnowledgeChunkSchema = z.object({
  id: z.string().min(1),
  filePath: z.string().min(1),
  kind: KnowledgeFileKindSchema,
  title: z.string().min(1),
  startLine: z.number().int().positive(),
  endLine: z.number().int().positive(),
  content: z.string().min(1).max(2_400),
  score: z.number().nonnegative().optional()
});

export const KnowledgeIndexWarningSchema = z.object({
  filePath: z.string().min(1),
  message: z.string().min(1)
});

export const KnowledgeIndexSchema = z.object({
  rootPath: z.string().min(1),
  indexedAt: z.string().datetime(),
  files: z.array(KnowledgeFileSchema),
  chunks: z.array(KnowledgeChunkSchema),
  warnings: z.array(KnowledgeIndexWarningSchema)
});

export const KnowledgeRetrieveInputSchema = z.object({
  rootPath: z.string().min(1),
  query: z.string().min(1).max(20_000),
  activeFilePath: z.string().min(1).nullable(),
  maxChunks: z.number().int().positive().max(12).optional()
});

export const KnowledgeRetrieveResultSchema = z.object({
  rootPath: z.string().min(1),
  query: z.string().min(1),
  retrievedAt: z.string().datetime(),
  sourceBacked: z.boolean(),
  chunks: z.array(KnowledgeChunkSchema),
  warnings: z.array(KnowledgeIndexWarningSchema)
});

export type KnowledgeIndexInput = z.infer<typeof KnowledgeIndexInputSchema>;
export type KnowledgeFileKind = z.infer<typeof KnowledgeFileKindSchema>;
export type KnowledgeFile = z.infer<typeof KnowledgeFileSchema>;
export type KnowledgeChunk = z.infer<typeof KnowledgeChunkSchema>;
export type KnowledgeIndexWarning = z.infer<typeof KnowledgeIndexWarningSchema>;
export type KnowledgeIndex = z.infer<typeof KnowledgeIndexSchema>;
export type KnowledgeRetrieveInput = z.infer<typeof KnowledgeRetrieveInputSchema>;
export type KnowledgeRetrieveResult = z.infer<typeof KnowledgeRetrieveResultSchema>;
