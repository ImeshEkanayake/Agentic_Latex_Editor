import { z } from "zod";
import { AdvancedReviewReportSchema } from "./advancedReview";
import { SupervisorReviewResultSchema } from "./supervisor";

export const ChatAgentModeSchema = z.enum(["supervisor", "latex_agent", "compile_fixer", "evidence_reviewer"]);

export const ChatMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1),
  createdAt: z.string().datetime(),
  context: z
    .object({
      activeFilePath: z.string().nullable(),
      sectionTitle: z.string().nullable(),
      diagnosticCount: z.number().int().nonnegative(),
      agentMode: ChatAgentModeSchema.optional()
    })
    .optional(),
  advancedReview: AdvancedReviewReportSchema.optional(),
  review: SupervisorReviewResultSchema.optional()
});

export type ChatAgentMode = z.infer<typeof ChatAgentModeSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
