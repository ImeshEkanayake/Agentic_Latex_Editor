import { z } from "zod";
import { CompileDiagnosticSchema } from "./compile";
import { DocumentIndexSchema } from "./document";
import { ReviewerProfileSchema } from "./reviewerProfile";

export const SupervisorSuggestedEditSchema = z
  .object({
    id: z.string().min(1),
    filePath: z.string().min(1),
    startLine: z.number().int().positive(),
    endLine: z.number().int().positive(),
    issueCategory: z
      .enum([
        "clarity",
        "evidence",
        "formatting",
        "grammar",
        "integrity",
        "latex",
        "novelty",
        "rephrase",
        "structure",
        "supervisor",
        "venue_compliance"
      ])
      .default("supervisor"),
    title: z.string().min(1).max(160),
    rationale: z.string().min(1).max(1_200),
    currentText: z.string().max(4_000),
    replacementText: z.string().min(1).max(6_000),
    confidence: z.enum(["low", "medium", "high"]),
    requiresApproval: z.literal(true),
    validation: z
      .object({
        requiresCompile: z.boolean(),
        mainFile: z.string().min(1),
        reason: z.string().min(1).max(400)
      })
      .optional()
  })
  .refine((edit) => edit.endLine >= edit.startLine, {
    message: "Suggested edit endLine must be greater than or equal to startLine.",
    path: ["endLine"]
  });

export const SupervisorReviewInputSchema = z.object({
  rootPath: z.string().min(1),
  activeFilePath: z.string().min(1),
  userPrompt: z.string().min(1).max(4_000),
  draftContent: z.string().max(500_000).nullable(),
  documentIndex: DocumentIndexSchema.nullable(),
  reviewProfile: ReviewerProfileSchema.optional(),
  model: z.string().min(1).max(120).optional()
});

export const OllamaStatusSchema = z.object({
  available: z.boolean(),
  baseUrl: z.string().url(),
  version: z.string().min(1).nullable(),
  models: z.array(z.string().min(1)),
  selectedModel: z.string().min(1).nullable(),
  message: z.string().min(1).nullable()
});

export const SupervisorReviewResultSchema = z.object({
  status: z.enum(["success", "tool_missing", "invalid_response", "failed"]),
  createdAt: z.string().datetime(),
  model: z.string().min(1).nullable(),
  reviewProfile: ReviewerProfileSchema.optional(),
  summary: z.string().min(1).max(4_000),
  suggestedEdits: z.array(SupervisorSuggestedEditSchema).max(5),
  reviewCache: z
    .object({
      status: z.enum(["hit", "miss", "disabled"]),
      key: z.string().min(1).nullable(),
      storedAt: z.string().datetime().nullable()
    })
    .optional(),
  agentTrace: z
    .object({
      runId: z.string().min(1),
      runtime: z.string().min(1).max(120),
      intent: z.string().min(1).max(120),
      skillId: z.string().min(1).max(160).nullable(),
      permissionPolicy: z.enum(["read_only", "suggest_only", "apply_after_approval"]),
      startedAt: z.string().datetime(),
      completedAt: z.string().datetime(),
      summary: z.string().min(1).max(800),
      steps: z
        .array(
          z.object({
            label: z.string().min(1).max(120),
            status: z.enum(["pass", "warning", "blocked"]),
            detail: z.string().min(1).max(500)
          })
        )
        .max(8)
    })
    .optional(),
  rawResponse: z.string().max(30_000).nullable()
});

export const SupervisorApplyEditInputSchema = z.object({
  rootPath: z.string().min(1),
  edit: SupervisorSuggestedEditSchema
});

export const SupervisorApplyEditResultSchema = z.object({
  status: z.enum(["applied", "conflict", "failed"]),
  rootPath: z.string().min(1),
  filePath: z.string().min(1),
  editId: z.string().min(1),
  appliedAt: z.string().datetime(),
  content: z.string().nullable(),
  message: z.string().min(1),
  validation: z
    .object({
      status: z.enum(["not_required", "passed", "failed", "tool_missing"]),
      message: z.string().min(1),
      diagnosticCount: z.number().int().nonnegative(),
      diagnostics: z.array(CompileDiagnosticSchema).max(5).default([])
    })
    .optional()
});

export type SupervisorSuggestedEdit = z.infer<typeof SupervisorSuggestedEditSchema>;
export type SupervisorReviewInput = z.infer<typeof SupervisorReviewInputSchema>;
export type OllamaStatus = z.infer<typeof OllamaStatusSchema>;
export type SupervisorReviewResult = z.infer<typeof SupervisorReviewResultSchema>;
export type SupervisorApplyEditInput = z.infer<typeof SupervisorApplyEditInputSchema>;
export type SupervisorApplyEditResult = z.infer<typeof SupervisorApplyEditResultSchema>;
