import { z } from "zod";

export const TemplateSourceIdSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9][a-z0-9._-]*$/u);

export const TemplateSourceStatusSchema = z.enum(["verified", "needs_review", "blocked"]);
export const TemplateSourcePackageFormatSchema = z.enum(["zip", "repository_zip", "single_file", "webpage"]);
export const TemplateSourceRedistributionSchema = z.enum(["allowed", "unknown", "restricted"]);
export const TemplateSourceFreshnessSchema = z.enum(["fresh", "aging", "stale", "unknown"]);

export const TemplateSourceMatchSchema = z.object({
  acronymExact: z.array(z.string().min(1)).default([]),
  acronymPrefixes: z.array(z.string().min(1)).default([]),
  titleIncludes: z.array(z.string().min(1)).default([]),
  titleRegexes: z.array(z.string().min(1)).default([]),
  venueIds: z.array(z.string().min(1)).default([]),
  templateIds: z.array(z.string().min(1).max(160).regex(/^[a-z0-9][a-z0-9._-]*$/u)).default([])
});

export const OfficialTemplateSourceSchema = z.object({
  id: TemplateSourceIdSchema,
  name: z.string().min(1),
  publisher: z.string().min(1),
  officialPageUrl: z.string().url(),
  downloadUrl: z.string().url().optional(),
  packageFormat: TemplateSourcePackageFormatSchema,
  versionLabel: z.string().min(1).optional(),
  retrievedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
  status: TemplateSourceStatusSchema,
  licenseLabel: z.string().min(1),
  redistribution: TemplateSourceRedistributionSchema,
  notes: z.string().min(1),
  priority: z.number().int().min(0).max(1000),
  match: TemplateSourceMatchSchema
});

export const OfficialTemplateSourceListSchema = z.array(OfficialTemplateSourceSchema);

export const OfficialTemplateCacheEntrySchema = z.object({
  sourceId: TemplateSourceIdSchema,
  status: z.enum(["cached", "stale", "missing", "not_cacheable"]),
  cachePath: z.string().min(1).optional(),
  bytes: z.number().int().nonnegative().optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/u).optional(),
  expectedSha256: z.string().regex(/^[a-f0-9]{64}$/u).optional(),
  retrievedAt: z.string().datetime().optional(),
  reason: z.string().min(1).optional()
});

export const OfficialTemplateCacheStatusSchema = z.object({
  cacheRoot: z.string().min(1),
  indexPath: z.string().min(1),
  generatedAt: z.string().datetime().optional(),
  entries: z.array(OfficialTemplateCacheEntrySchema)
});

export const OfficialTemplateCacheRefreshInputSchema = z.object({
  sourceIds: z.array(TemplateSourceIdSchema).optional()
});

export const OfficialTemplateCacheRefreshResultSchema = z.object({
  generatedAt: z.string().datetime(),
  cacheRoot: z.string().min(1),
  indexPath: z.string().min(1),
  cachedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  results: z.array(
    z.object({
      sourceId: TemplateSourceIdSchema,
      status: z.enum(["cached", "skipped", "failed"]),
      bytes: z.number().int().nonnegative().optional(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/u).optional(),
      cachePath: z.string().min(1).optional(),
      officialPageUrl: z.string().url().optional(),
      downloadUrl: z.string().url().optional(),
      finalUrl: z.string().url().optional(),
      retrievedAt: z.string().datetime().optional(),
      reason: z.string().min(1).optional()
    })
  ),
  cacheStatus: OfficialTemplateCacheStatusSchema
});

export type TemplateSourceId = z.infer<typeof TemplateSourceIdSchema>;
export type TemplateSourceStatus = z.infer<typeof TemplateSourceStatusSchema>;
export type TemplateSourcePackageFormat = z.infer<typeof TemplateSourcePackageFormatSchema>;
export type TemplateSourceRedistribution = z.infer<typeof TemplateSourceRedistributionSchema>;
export type TemplateSourceFreshness = z.infer<typeof TemplateSourceFreshnessSchema>;
export type OfficialTemplateSource = z.infer<typeof OfficialTemplateSourceSchema>;
export type OfficialTemplateCacheEntry = z.infer<typeof OfficialTemplateCacheEntrySchema>;
export type OfficialTemplateCacheStatus = z.infer<typeof OfficialTemplateCacheStatusSchema>;
export type OfficialTemplateCacheRefreshInput = z.infer<typeof OfficialTemplateCacheRefreshInputSchema>;
export type OfficialTemplateCacheRefreshResult = z.infer<typeof OfficialTemplateCacheRefreshResultSchema>;
