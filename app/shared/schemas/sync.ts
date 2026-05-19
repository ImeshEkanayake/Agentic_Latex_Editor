import { z } from "zod";

export const CollaborationProviderSchema = z.enum([
  "dropbox",
  "google_drive",
  "github",
  "icloud",
  "local",
  "onedrive"
]);

export const CollaborationLockSchema = z.object({
  message: z.string().min(1),
  ownerId: z.string().min(1).nullable(),
  status: z.enum(["foreign", "owned", "stale_reclaimed", "unavailable"]),
  updatedAt: z.string().datetime().nullable()
});

export const CollaborationExternalChangeSchema = z.object({
  contentHash: z.string().regex(/^[a-f0-9]{64}$/u).optional(),
  detectedAt: z.string().datetime(),
  filePath: z.string().min(1).nullable(),
  id: z.string().min(1),
  kind: z.enum(["active_file_modified", "files_added", "files_deleted", "project_unavailable"]),
  message: z.string().min(1),
  severity: z.enum(["info", "warning", "danger"])
});

export const RecoverySnapshotSchema = z.object({
  createdAt: z.string().datetime(),
  filePath: z.string().min(1),
  reason: z.string().min(1),
  snapshotPath: z.string().min(1)
});

export const CollaborationStatusSchema = z.object({
  checkedAt: z.string().datetime(),
  externalChanges: z.array(CollaborationExternalChangeSchema),
  gitBacked: z.boolean(),
  guidance: z.array(z.string().min(1)),
  isSyncedFolder: z.boolean(),
  lock: CollaborationLockSchema,
  provider: CollaborationProviderSchema,
  recoverySnapshots: z.array(RecoverySnapshotSchema),
  rootPath: z.string().min(1)
});

export const CollaborationStatusInputSchema = z.object({
  activeFilePath: z.string().min(1).optional(),
  clientId: z.string().min(1).max(120).optional(),
  expectedActiveFileHash: z.string().regex(/^[a-f0-9]{64}$/u).optional(),
  knownFilePaths: z.array(z.string().min(1)).max(5000).optional(),
  rootPath: z.string().min(1)
});

export type CollaborationProvider = z.infer<typeof CollaborationProviderSchema>;
export type CollaborationLock = z.infer<typeof CollaborationLockSchema>;
export type CollaborationExternalChange = z.infer<typeof CollaborationExternalChangeSchema>;
export type RecoverySnapshot = z.infer<typeof RecoverySnapshotSchema>;
export type CollaborationStatus = z.infer<typeof CollaborationStatusSchema>;
export type CollaborationStatusInput = z.infer<typeof CollaborationStatusInputSchema>;
