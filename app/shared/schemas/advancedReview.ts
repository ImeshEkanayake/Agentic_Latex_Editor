import { z } from "zod";
import { DocumentIndexSchema } from "./document";
import { ReviewerProfileSchema } from "./reviewerProfile";

export const AdvancedReviewSeveritySchema = z.enum(["low", "medium", "high"]);
export const AdvancedReviewCategorySchema = z.enum([
  "abstract_introduction_alignment",
  "claim_evidence",
  "citation_style_compliance",
  "contribution_experiment_alignment",
  "related_work_gap",
  "reviewer_risk",
  "section_consistency",
  "submission_readiness",
  "table_figure_narrative"
]);

export const AdvancedReviewIssueSchema = z.object({
  id: z.string().min(1),
  severity: AdvancedReviewSeveritySchema,
  category: AdvancedReviewCategorySchema,
  filePath: z.string().min(1),
  startLine: z.number().int().positive(),
  endLine: z.number().int().positive(),
  message: z.string().min(1).max(1_200),
  suggestedAction: z.string().min(1).max(1_200),
  reviewerRisk: z.string().min(1).max(1_200).nullable()
});

export const AdvancedReviewEvidenceLinkSchema = z.object({
  kind: z.enum(["citation", "evidence_file", "experiment_section", "figure", "table"]),
  label: z.string().min(1).max(220),
  filePath: z.string().min(1),
  line: z.number().int().positive()
});

export const AdvancedReviewClaimEvidenceSchema = z.object({
  id: z.string().min(1),
  claim: z.string().min(1).max(1_200),
  filePath: z.string().min(1),
  line: z.number().int().positive(),
  status: z.enum(["supported", "unsupported", "needs_review"]),
  evidence: z.array(AdvancedReviewEvidenceLinkSchema).max(12)
});

export const AdvancedReviewCheckSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  status: z.enum(["pass", "warning", "fail"]),
  summary: z.string().min(1).max(1_200)
});

export const AdvancedReviewReportSchema = z.object({
  status: z.enum(["success", "failed"]),
  createdAt: z.string().datetime(),
  rootPath: z.string().min(1),
  profileName: z.string().min(1),
  summary: z.string().min(1).max(4_000),
  readinessScore: z.object({
    overall: z.number().int().min(0).max(100),
    flow: z.number().int().min(0).max(100),
    evidence: z.number().int().min(0).max(100),
    venueReadiness: z.number().int().min(0).max(100)
  }),
  checks: z.array(AdvancedReviewCheckSchema).max(12),
  reviewerRisks: z.array(z.string().min(1).max(400)).max(12),
  issues: z.array(AdvancedReviewIssueSchema).max(40),
  claimEvidenceMap: z.array(AdvancedReviewClaimEvidenceSchema).max(40),
  revisionPlan: z.array(z.string().min(1).max(500)).max(12),
  rewriteSuggestions: z.array(AdvancedReviewIssueSchema).max(12),
  exportPath: z.string().min(1).nullable()
});

export const AdvancedReviewInputSchema = z.object({
  rootPath: z.string().min(1),
  mainFile: z.string().min(1),
  documentIndex: DocumentIndexSchema,
  reviewProfile: ReviewerProfileSchema.optional()
});

export const AdvancedReviewExportInputSchema = z.object({
  rootPath: z.string().min(1),
  report: AdvancedReviewReportSchema
});

export const AdvancedReviewExportResultSchema = z.object({
  status: z.enum(["exported", "failed"]),
  filePath: z.string().min(1).nullable(),
  content: z.string().max(200_000).nullable(),
  message: z.string().min(1)
});

export type AdvancedReviewSeverity = z.infer<typeof AdvancedReviewSeveritySchema>;
export type AdvancedReviewCategory = z.infer<typeof AdvancedReviewCategorySchema>;
export type AdvancedReviewIssue = z.infer<typeof AdvancedReviewIssueSchema>;
export type AdvancedReviewEvidenceLink = z.infer<typeof AdvancedReviewEvidenceLinkSchema>;
export type AdvancedReviewClaimEvidence = z.infer<typeof AdvancedReviewClaimEvidenceSchema>;
export type AdvancedReviewCheck = z.infer<typeof AdvancedReviewCheckSchema>;
export type AdvancedReviewReport = z.infer<typeof AdvancedReviewReportSchema>;
export type AdvancedReviewInput = z.infer<typeof AdvancedReviewInputSchema>;
export type AdvancedReviewExportInput = z.infer<typeof AdvancedReviewExportInputSchema>;
export type AdvancedReviewExportResult = z.infer<typeof AdvancedReviewExportResultSchema>;
