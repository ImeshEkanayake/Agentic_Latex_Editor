import { z } from "zod";

export const LocalDataArtifactKindSchema = z.enum([
  "advanced_reports",
  "agent_audit",
  "agent_runs",
  "authorship_audit",
  "document_index",
  "git_snapshots",
  "privacy_exports",
  "project_lock",
  "recovery",
  "review_cache",
  "settings"
]);

export const ClearableLocalDataArtifactKindSchema = z.enum([
  "document_index",
  "project_lock",
  "recovery",
  "review_cache"
]);

export const LocalDataArtifactSchema = z.object({
  byteSize: z.number().int().nonnegative(),
  canClear: z.boolean(),
  exists: z.boolean(),
  fileCount: z.number().int().nonnegative(),
  kind: LocalDataArtifactKindSchema,
  label: z.string().min(1),
  path: z.string().min(1)
});

export const LocalDataStatusInputSchema = z.object({
  rootPath: z.string().min(1)
});

export const LocalDataStatusSchema = z.object({
  artifacts: z.array(LocalDataArtifactSchema),
  checkedAt: z.string().datetime(),
  privacyNotes: z.array(z.string().min(1)),
  rootPath: z.string().min(1),
  totalBytes: z.number().int().nonnegative()
});

export const ExportLocalDataManifestInputSchema = LocalDataStatusInputSchema;

export const ExportLocalDataManifestResultSchema = z.object({
  content: z.string().min(1),
  filePath: z.string().min(1),
  message: z.string().min(1),
  status: z.enum(["exported", "failed"])
});

export const ClearLocalDataInputSchema = LocalDataStatusInputSchema.extend({
  kinds: z.array(ClearableLocalDataArtifactKindSchema).min(1).max(8)
});

export const ClearLocalDataResultSchema = z.object({
  clearedKinds: z.array(ClearableLocalDataArtifactKindSchema),
  message: z.string().min(1),
  status: z.enum(["cleared", "failed"]),
  updatedStatus: LocalDataStatusSchema
});

export type LocalDataArtifactKind = z.infer<typeof LocalDataArtifactKindSchema>;
export type ClearableLocalDataArtifactKind = z.infer<typeof ClearableLocalDataArtifactKindSchema>;
export type LocalDataArtifact = z.infer<typeof LocalDataArtifactSchema>;
export type LocalDataStatusInput = z.infer<typeof LocalDataStatusInputSchema>;
export type LocalDataStatus = z.infer<typeof LocalDataStatusSchema>;
export type ExportLocalDataManifestInput = z.infer<typeof ExportLocalDataManifestInputSchema>;
export type ExportLocalDataManifestResult = z.infer<typeof ExportLocalDataManifestResultSchema>;
export type ClearLocalDataInput = z.infer<typeof ClearLocalDataInputSchema>;
export type ClearLocalDataResult = z.infer<typeof ClearLocalDataResultSchema>;
