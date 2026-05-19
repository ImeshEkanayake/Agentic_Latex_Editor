import { z } from "zod";

export const AuthorshipEventTypeSchema = z.enum([
  "typing",
  "paste",
  "bulk_insert",
  "deletion",
  "ai_suggestion_applied",
  "file_save"
]);

export const AuthorshipAuditEventInputSchema = z.object({
  rootPath: z.string().min(1),
  filePath: z.string().min(1),
  eventType: AuthorshipEventTypeSchema,
  insertedTextLength: z.number().int().nonnegative().default(0),
  removedTextLength: z.number().int().nonnegative().default(0),
  contentHash: z.string().min(1).max(128).nullable().default(null),
  occurredAt: z.string().datetime().optional()
});

export const AuthorshipAuditEventSchema = AuthorshipAuditEventInputSchema.extend({
  id: z.string().min(1),
  occurredAt: z.string().datetime()
});

export const AuthorshipAuditRecordResultSchema = z.object({
  event: AuthorshipAuditEventSchema,
  message: z.string().min(1),
  status: z.enum(["recorded", "failed"])
});

export const AuthorshipReportInputSchema = z.object({
  rootPath: z.string().min(1)
});

export const AuthorshipReportFileSummarySchema = z.object({
  filePath: z.string().min(1),
  typedCharacters: z.number().int().nonnegative(),
  pastedCharacters: z.number().int().nonnegative(),
  bulkInsertedCharacters: z.number().int().nonnegative(),
  deletedCharacters: z.number().int().nonnegative(),
  aiInsertedCharacters: z.number().int().nonnegative(),
  saveEvents: z.number().int().nonnegative()
});

export const AuthorshipReportSchema = z.object({
  rootPath: z.string().min(1),
  generatedAt: z.string().datetime(),
  auditEventCount: z.number().int().nonnegative(),
  firstEventAt: z.string().datetime().nullable(),
  lastEventAt: z.string().datetime().nullable(),
  typedCharacters: z.number().int().nonnegative(),
  pastedCharacters: z.number().int().nonnegative(),
  bulkInsertedCharacters: z.number().int().nonnegative(),
  deletedCharacters: z.number().int().nonnegative(),
  aiInsertedCharacters: z.number().int().nonnegative(),
  fileSummaries: z.array(AuthorshipReportFileSummarySchema),
  authorshipAssessment: z.enum(["insufficient_audit_trail", "author_drafted_with_external_insertions", "author_drafted_in_app"]),
  statement: z.string().min(1),
  limitations: z.array(z.string().min(1))
});

export const AuthorshipReportExportResultSchema = z.object({
  content: z.string(),
  filePath: z.string(),
  message: z.string().min(1),
  report: AuthorshipReportSchema.nullable(),
  status: z.enum(["exported", "failed"])
});

export type AuthorshipEventType = z.infer<typeof AuthorshipEventTypeSchema>;
export type AuthorshipAuditEventInput = z.infer<typeof AuthorshipAuditEventInputSchema>;
export type AuthorshipAuditEvent = z.infer<typeof AuthorshipAuditEventSchema>;
export type AuthorshipAuditRecordResult = z.infer<typeof AuthorshipAuditRecordResultSchema>;
export type AuthorshipReportInput = z.infer<typeof AuthorshipReportInputSchema>;
export type AuthorshipReportFileSummary = z.infer<typeof AuthorshipReportFileSummarySchema>;
export type AuthorshipReport = z.infer<typeof AuthorshipReportSchema>;
export type AuthorshipReportExportResult = z.infer<typeof AuthorshipReportExportResultSchema>;
