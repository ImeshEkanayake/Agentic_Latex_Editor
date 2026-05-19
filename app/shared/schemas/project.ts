import { z } from "zod";

import {
  TemplateSourceFreshnessSchema,
  TemplateSourceIdSchema,
  TemplateSourceRedistributionSchema,
  TemplateSourceStatusSchema
} from "./templateSource";

export const ProjectTemplateIdSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9][a-z0-9._-]*$/u);

export const ProjectTemplateSummarySchema = z.object({
  id: ProjectTemplateIdSchema,
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.enum(["article", "conference", "journal", "thesis"]),
  mainFile: z.string().min(1),
  previewSource: z.string().min(1).optional(),
  fileCount: z.number().int().positive(),
  tags: z.array(z.string().min(1)),
  supportsBibliography: z.boolean(),
  evidenceFolder: z.boolean(),
  baseTemplateId: ProjectTemplateIdSchema.optional(),
  provenanceUrl: z.string().url().optional(),
  rank: z.string().min(1).optional(),
  venueAcronym: z.string().min(1).optional(),
  venueId: z.string().min(1).optional(),
  venueTitle: z.string().min(1).optional(),
  officialTemplateSourceId: TemplateSourceIdSchema.optional(),
  officialTemplateName: z.string().min(1).optional(),
  officialTemplateStatus: TemplateSourceStatusSchema.optional(),
  officialTemplateUrl: z.string().url().optional(),
  officialTemplateDownloadUrl: z.string().url().optional(),
  officialTemplateRetrievedAt: z.string().min(1).optional(),
  officialTemplateAgeDays: z.number().int().nonnegative().optional(),
  officialTemplateFreshness: TemplateSourceFreshnessSchema.optional(),
  officialTemplateLicense: z.string().min(1).optional(),
  officialTemplateRedistribution: TemplateSourceRedistributionSchema.optional(),
  officialTemplateCacheable: z.boolean().optional(),
  officialTemplateCachePath: z.string().min(1).optional()
});

export const ProjectSettingsSchema = z.object({
  projectName: z.string().min(1),
  mainFile: z.string().min(1),
  templateId: ProjectTemplateIdSchema.optional(),
  compiler: z.enum(["latexmk"]),
  engine: z.enum(["pdflatex", "xelatex", "lualatex"]),
  bibEngine: z.enum(["bibtex", "biber"]),
  reviewProfile: z.string().min(1),
  aiProvider: z.enum(["ollama"]),
  model: z.string().min(1),
  reviewMode: z.enum(["checkpoint"]),
  autoReview: z.boolean(),
  gitEnabled: z.boolean()
});

export type ProjectSettings = z.infer<typeof ProjectSettingsSchema>;

export interface FileTreeNode {
  id: string;
  name: string;
  path: string;
  kind: "file" | "directory";
  children?: FileTreeNode[];
}

export const FileTreeNodeSchema: z.ZodType<FileTreeNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    path: z.string(),
    kind: z.enum(["file", "directory"]),
    children: z.array(FileTreeNodeSchema).optional()
  })
);

export const ProjectWorkspaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  rootPath: z.string().min(1),
  mainFile: z.string().min(1),
  settings: ProjectSettingsSchema,
  fileTree: z.array(FileTreeNodeSchema)
});

export const ProjectFileContentSchema = z.object({
  rootPath: z.string().min(1),
  filePath: z.string().min(1),
  content: z.string(),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/u),
  savedAt: z.string().datetime()
});

export const ProjectDialogResultSchema = z.object({
  cancelled: z.boolean(),
  project: ProjectWorkspaceSchema.nullable()
});

export const ProjectTemplateListSchema = z.array(ProjectTemplateSummarySchema);

export const CreateProjectFromTemplateDialogInputSchema = z.object({
  templateId: ProjectTemplateIdSchema
});

export const ImportProjectFromGitHubInputSchema = z.object({
  url: z.string().trim().url().max(500)
});

export const ReadProjectFileInputSchema = z.object({
  rootPath: z.string().min(1),
  filePath: z.string().min(1)
});

export const SaveProjectFileInputSchema = ReadProjectFileInputSchema.extend({
  content: z.string(),
  expectedContentHash: z.string().regex(/^[a-f0-9]{64}$/u).optional()
});

export const CreateProjectEntryInputSchema = z.object({
  rootPath: z.string().min(1),
  path: z.string().min(1),
  kind: z.enum(["file", "directory"])
});

export const RenameProjectEntryInputSchema = z.object({
  rootPath: z.string().min(1),
  fromPath: z.string().min(1),
  toPath: z.string().min(1)
});

export const DeleteProjectEntryInputSchema = z.object({
  rootPath: z.string().min(1),
  path: z.string().min(1)
});

export const SaveProjectAsTemplateInputSchema = z.object({
  rootPath: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional()
});

export type ProjectTemplateId = z.infer<typeof ProjectTemplateIdSchema>;
export type ProjectTemplateSummary = z.infer<typeof ProjectTemplateSummarySchema>;
export type ProjectWorkspace = z.infer<typeof ProjectWorkspaceSchema>;
export type ProjectFileContent = z.infer<typeof ProjectFileContentSchema>;
export type ProjectDialogResult = z.infer<typeof ProjectDialogResultSchema>;
export type CreateProjectFromTemplateDialogInput = z.infer<typeof CreateProjectFromTemplateDialogInputSchema>;
export type ImportProjectFromGitHubInput = z.infer<typeof ImportProjectFromGitHubInputSchema>;
export type ReadProjectFileInput = z.infer<typeof ReadProjectFileInputSchema>;
export type SaveProjectFileInput = z.infer<typeof SaveProjectFileInputSchema>;
export type CreateProjectEntryInput = z.infer<typeof CreateProjectEntryInputSchema>;
export type RenameProjectEntryInput = z.infer<typeof RenameProjectEntryInputSchema>;
export type DeleteProjectEntryInput = z.infer<typeof DeleteProjectEntryInputSchema>;
export type SaveProjectAsTemplateInput = z.infer<typeof SaveProjectAsTemplateInputSchema>;
