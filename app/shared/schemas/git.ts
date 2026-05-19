import { z } from "zod";

const GitRemoteNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9._-]+$/u);

const GitBranchNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine((value) => !/[\0\r\n ~^:?*[\\]/u.test(value) && !value.includes("..") && !value.endsWith("."), {
    message: "Branch names must be simple Git branch refs."
  });

export const GitStatusFileSchema = z.object({
  path: z.string().min(1),
  previousPath: z.string().min(1).nullable(),
  indexStatus: z.string().max(1),
  workingTreeStatus: z.string().max(1),
  kind: z.enum(["added", "modified", "deleted", "renamed", "untracked", "conflicted", "unknown"])
});

export const GitRemoteSchema = z.object({
  name: GitRemoteNameSchema,
  url: z.string().min(1).max(500)
});

export const GitCommitSchema = z.object({
  hash: z.string().min(7).max(64),
  shortHash: z.string().min(7).max(12),
  author: z.string().min(1).max(200),
  date: z.string().min(1).max(80),
  subject: z.string().min(1).max(300)
});

export const GitStatusSchema = z.object({
  rootPath: z.string().min(1),
  isGitAvailable: z.boolean(),
  isRepository: z.boolean(),
  branch: z.string().min(1).nullable(),
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
  hasConflicts: z.boolean(),
  files: z.array(GitStatusFileSchema),
  remotes: z.array(GitRemoteSchema),
  history: z.array(GitCommitSchema),
  message: z.string().min(1).nullable()
});

export const GitOperationResultSchema = z.object({
  status: z.enum(["success", "failed", "conflict"]),
  message: z.string().min(1),
  gitStatus: GitStatusSchema.optional()
});

export const GitRootInputSchema = z.object({
  rootPath: z.string().min(1)
});

export const GitDiffInputSchema = GitRootInputSchema.extend({
  filePath: z.string().min(1).max(500).optional()
});

export const GitDiffResultSchema = z.object({
  rootPath: z.string().min(1),
  filePath: z.string().min(1).nullable(),
  diff: z.string().max(200_000),
  truncated: z.boolean()
});

export const GitCommitInputSchema = GitRootInputSchema.extend({
  message: z.string().trim().min(1).max(500),
  aiReviewSnapshot: z.string().trim().max(20_000).optional()
});

export const GitRemoteInputSchema = GitRootInputSchema.extend({
  name: GitRemoteNameSchema.default("origin"),
  url: z.string().trim().min(1).max(500)
});

export const GitBranchInputSchema = GitRootInputSchema.extend({
  branchName: GitBranchNameSchema,
  create: z.boolean().default(false)
});

export const GitSyncInputSchema = GitRootInputSchema.extend({
  remote: GitRemoteNameSchema.default("origin"),
  branch: GitBranchNameSchema.optional()
});

export const GitRestoreInputSchema = GitRootInputSchema.extend({
  commitHash: z.string().trim().min(7).max(64).regex(/^[a-f0-9]+$/iu),
  filePath: z.string().min(1).max(500).optional()
});

export type GitStatusFile = z.infer<typeof GitStatusFileSchema>;
export type GitRemote = z.infer<typeof GitRemoteSchema>;
export type GitCommit = z.infer<typeof GitCommitSchema>;
export type GitStatus = z.infer<typeof GitStatusSchema>;
export type GitOperationResult = z.infer<typeof GitOperationResultSchema>;
export type GitRootInput = z.infer<typeof GitRootInputSchema>;
export type GitDiffInput = z.infer<typeof GitDiffInputSchema>;
export type GitDiffResult = z.infer<typeof GitDiffResultSchema>;
export type GitCommitInput = z.infer<typeof GitCommitInputSchema>;
export type GitRemoteInput = z.infer<typeof GitRemoteInputSchema>;
export type GitBranchInput = z.infer<typeof GitBranchInputSchema>;
export type GitSyncInput = z.infer<typeof GitSyncInputSchema>;
export type GitRestoreInput = z.infer<typeof GitRestoreInputSchema>;
