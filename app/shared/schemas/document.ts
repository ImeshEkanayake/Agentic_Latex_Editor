import { z } from "zod";

export const DocumentIndexInputSchema = z.object({
  rootPath: z.string().min(1),
  mainFile: z.string().min(1)
});

export const DocumentSourceRangeSchema = z.object({
  filePath: z.string().min(1),
  line: z.number().int().positive()
});

export const DocumentSectionSchema = DocumentSourceRangeSchema.extend({
  id: z.string().min(1),
  level: z.number().int().min(1).max(6),
  command: z.enum(["part", "chapter", "section", "subsection", "subsubsection", "paragraph"]),
  title: z.string().min(1),
  contentHash: z.string().min(1).optional()
});

export const CitationOccurrenceSchema = DocumentSourceRangeSchema.extend({
  key: z.string().min(1),
  command: z.string().min(1)
});

export const BibliographyEntrySchema = DocumentSourceRangeSchema.extend({
  key: z.string().min(1),
  entryType: z.string().min(1)
});

export const LabelDefinitionSchema = DocumentSourceRangeSchema.extend({
  key: z.string().min(1)
});

export const ReferenceOccurrenceSchema = DocumentSourceRangeSchema.extend({
  key: z.string().min(1),
  command: z.string().min(1)
});

export const AcronymDefinitionSchema = DocumentSourceRangeSchema.extend({
  key: z.string().min(1),
  short: z.string().min(2),
  long: z.string().min(1)
});

export const AcronymOccurrenceSchema = DocumentSourceRangeSchema.extend({
  short: z.string().min(2)
});

export const EquationOccurrenceSchema = DocumentSourceRangeSchema.extend({
  id: z.string().min(1),
  environment: z.string().min(1),
  label: z.string().min(1).optional()
});

export const FloatOccurrenceSchema = DocumentSourceRangeSchema.extend({
  id: z.string().min(1),
  kind: z.enum(["figure", "table"]),
  caption: z.string().min(1).optional(),
  label: z.string().min(1).optional()
});

export const VariableOccurrenceSchema = DocumentSourceRangeSchema.extend({
  name: z.string().min(1),
  context: z.string().min(1)
});

export const DocumentDiagnosticSchema = DocumentSourceRangeSchema.extend({
  id: z.string().min(1),
  severity: z.enum(["info", "low", "medium", "high"]),
  category: z.enum([
    "citation_reference",
    "missing_definition",
    "duplicate_label",
    "section_structure"
  ]),
  message: z.string().min(1),
  suggestedAction: z.string().min(1)
});

export const DocumentIndexSchema = z.object({
  rootPath: z.string().min(1),
  mainFile: z.string().min(1),
  indexedAt: z.string().datetime(),
  files: z.array(z.string().min(1)),
  sections: z.array(DocumentSectionSchema),
  citations: z.array(CitationOccurrenceSchema),
  bibliographyEntries: z.array(BibliographyEntrySchema),
  labels: z.array(LabelDefinitionSchema),
  references: z.array(ReferenceOccurrenceSchema),
  acronymDefinitions: z.array(AcronymDefinitionSchema),
  acronymOccurrences: z.array(AcronymOccurrenceSchema),
  equations: z.array(EquationOccurrenceSchema).optional(),
  figures: z.array(FloatOccurrenceSchema).optional(),
  tables: z.array(FloatOccurrenceSchema).optional(),
  variables: z.array(VariableOccurrenceSchema).optional(),
  metadataDatabase: z.object({
    kind: z.literal("sqlite"),
    path: z.string().min(1),
    tableCount: z.number().int().positive(),
    persistedAt: z.string().datetime()
  }).optional(),
  diagnostics: z.array(DocumentDiagnosticSchema)
});

export type DocumentIndexInput = z.infer<typeof DocumentIndexInputSchema>;
export type DocumentSourceRange = z.infer<typeof DocumentSourceRangeSchema>;
export type DocumentSection = z.infer<typeof DocumentSectionSchema>;
export type CitationOccurrence = z.infer<typeof CitationOccurrenceSchema>;
export type BibliographyEntry = z.infer<typeof BibliographyEntrySchema>;
export type LabelDefinition = z.infer<typeof LabelDefinitionSchema>;
export type ReferenceOccurrence = z.infer<typeof ReferenceOccurrenceSchema>;
export type AcronymDefinition = z.infer<typeof AcronymDefinitionSchema>;
export type AcronymOccurrence = z.infer<typeof AcronymOccurrenceSchema>;
export type EquationOccurrence = z.infer<typeof EquationOccurrenceSchema>;
export type FloatOccurrence = z.infer<typeof FloatOccurrenceSchema>;
export type VariableOccurrence = z.infer<typeof VariableOccurrenceSchema>;
export type DocumentDiagnostic = z.infer<typeof DocumentDiagnosticSchema>;
export type DocumentIndex = z.infer<typeof DocumentIndexSchema>;
