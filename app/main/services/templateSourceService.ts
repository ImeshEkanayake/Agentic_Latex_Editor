import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import type { ProjectTemplateSummary } from "../../shared/schemas/project";
import type {
  OfficialTemplateCacheEntry,
  OfficialTemplateCacheRefreshInput,
  OfficialTemplateCacheRefreshResult,
  OfficialTemplateCacheStatus,
  OfficialTemplateSource
} from "../../shared/schemas/templateSource";
import { OfficialTemplateSourceListSchema } from "../../shared/schemas/templateSource";
import officialTemplateSourcesData from "../data/officialTemplateSources.json";

type TemplateSourceMatchTarget = Pick<ProjectTemplateSummary, "id"> &
  Partial<Pick<ProjectTemplateSummary, "name" | "venueAcronym" | "venueId" | "venueTitle">>;

const OFFICIAL_TEMPLATE_SOURCES: OfficialTemplateSource[] = [
  ...OfficialTemplateSourceListSchema.parse(officialTemplateSourcesData)
].sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id));
const MAX_TEMPLATE_DOWNLOAD_BYTES = 100 * 1024 * 1024;

function normalizeText(value: string | undefined): string {
  return (value ?? "").toLocaleLowerCase("en-US").replace(/\s+/gu, " ").trim();
}

function matchesTitleRegex(title: string, pattern: string): boolean {
  return new RegExp(pattern, "iu").test(title);
}

function matchesOfficialTemplateSource(source: OfficialTemplateSource, template: TemplateSourceMatchTarget): boolean {
  const acronym = normalizeText(template.venueAcronym);
  const title = normalizeText(template.venueTitle ?? template.name);
  const templateId = normalizeText(template.id);
  const venueId = normalizeText(template.venueId);

  if (source.match.templateIds.some((candidate) => normalizeText(candidate) === templateId)) {
    return true;
  }

  if (venueId && source.match.venueIds.some((candidate) => normalizeText(candidate) === venueId)) {
    return true;
  }

  if (acronym && source.match.acronymExact.some((candidate) => normalizeText(candidate) === acronym)) {
    return true;
  }

  if (acronym && source.match.acronymPrefixes.some((candidate) => acronym.startsWith(normalizeText(candidate)))) {
    return true;
  }

  if (source.match.titleIncludes.some((candidate) => title.includes(normalizeText(candidate)))) {
    return true;
  }

  return source.match.titleRegexes.some((pattern) => matchesTitleRegex(title, pattern));
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function readCacheIndex(
  indexPath: string
): Promise<{ generatedAt?: string; results?: Array<Record<string, unknown>> }> {
  if (!(await exists(indexPath))) {
    return {};
  }

  return JSON.parse(await readFile(indexPath, "utf8")) as {
    generatedAt?: string;
    results?: Array<Record<string, unknown>>;
  };
}

async function sha256File(path: string): Promise<string> {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

function safeFileName(value: string): string {
  return value.replace(/[^a-z0-9._-]+/giu, "-").replace(/^-+|-+$/gu, "").toLowerCase();
}

function cacheFileName(source: OfficialTemplateSource): string {
  if (source.packageFormat === "single_file" && source.downloadUrl) {
    return safeFileName(basename(new URL(source.downloadUrl).pathname));
  }

  return `${source.id}.zip`;
}

function assertPackagePayload(source: OfficialTemplateSource, bytes: Buffer): void {
  if (bytes.length > MAX_TEMPLATE_DOWNLOAD_BYTES) {
    throw new Error(`${source.id} exceeded the ${MAX_TEMPLATE_DOWNLOAD_BYTES} byte package limit.`);
  }

  if (source.packageFormat !== "zip" && source.packageFormat !== "repository_zip") {
    return;
  }

  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(`${source.id} did not return a ZIP payload.`);
  }
}

async function writeFileAtomically(filePath: string, content: Buffer | string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;

  try {
    await writeFile(temporaryPath, content);
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

async function downloadOfficialTemplateSource(
  source: OfficialTemplateSource,
  cacheRoot: string
): Promise<OfficialTemplateCacheRefreshResult["results"][number]> {
  if (!source.downloadUrl) {
    return {
      sourceId: source.id,
      status: "skipped",
      reason: "No direct download URL is available.",
      officialPageUrl: source.officialPageUrl
    };
  }

  const response = await fetch(source.downloadUrl, {
    redirect: "follow",
    headers: {
      "User-Agent": "ScholarTeX template cache/0.1 (+local offline template provenance)"
    }
  });

  if (!response.ok) {
    throw new Error(`${source.id} returned HTTP ${response.status} from ${source.downloadUrl}`);
  }

  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (contentLength > MAX_TEMPLATE_DOWNLOAD_BYTES) {
    throw new Error(`${source.id} advertised a package larger than ${MAX_TEMPLATE_DOWNLOAD_BYTES} bytes.`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  assertPackagePayload(source, bytes);

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const relativePath = join(source.id, cacheFileName(source));
  await writeFileAtomically(join(cacheRoot, relativePath), bytes);

  return {
    sourceId: source.id,
    status: "cached",
    bytes: bytes.length,
    sha256,
    cachePath: relativePath,
    officialPageUrl: source.officialPageUrl,
    downloadUrl: source.downloadUrl,
    finalUrl: response.url,
    retrievedAt: new Date().toISOString()
  };
}

async function cacheEntryForSource(
  source: OfficialTemplateSource,
  indexResults: Map<string, Record<string, unknown>>
): Promise<OfficialTemplateCacheEntry> {
  if (!source.downloadUrl) {
    return {
      sourceId: source.id,
      status: "not_cacheable",
      reason: "No direct public package URL is available."
    };
  }

  const packagePath = officialTemplateCachePath(source);
  if (!(await exists(packagePath))) {
    return {
      sourceId: source.id,
      status: "missing",
      cachePath: officialTemplateCacheRelativePath(source)
    };
  }

  const packageStat = await stat(packagePath);
  const indexedResult = indexResults.get(source.id);
  const actualSha256 = await sha256File(packagePath);
  const expectedSha256 = typeof indexedResult?.sha256 === "string" ? indexedResult.sha256 : undefined;
  const retrievedAt = typeof indexedResult?.retrievedAt === "string" ? indexedResult.retrievedAt : undefined;
  const status = expectedSha256 && expectedSha256 !== actualSha256 ? "stale" : "cached";

  return {
    sourceId: source.id,
    status,
    cachePath: officialTemplateCacheRelativePath(source),
    bytes: packageStat.size,
    sha256: actualSha256,
    ...(expectedSha256 ? { expectedSha256 } : {}),
    ...(retrievedAt ? { retrievedAt } : {}),
    ...(status === "stale" ? { reason: "Cached package SHA-256 does not match cache-index.json." } : {})
  };
}

export function listOfficialTemplateSources(): OfficialTemplateSource[] {
  return OFFICIAL_TEMPLATE_SOURCES;
}

export function configuredOfficialTemplateCacheRoot(): string {
  return process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR
    ? resolve(process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR)
    : resolve(process.cwd(), "template-cache", "official");
}

export function officialTemplateCacheRelativePath(source: OfficialTemplateSource): string {
  return `template-cache/official/${source.id}/${source.id}.zip`;
}

export function officialTemplateCachePath(source: OfficialTemplateSource): string {
  return join(configuredOfficialTemplateCacheRoot(), source.id, `${source.id}.zip`);
}

export function officialTemplateProjectPackagePath(source: OfficialTemplateSource): string {
  return `official-templates/${source.id}/${source.id}.zip`;
}

export async function officialTemplateCacheEntry(source: OfficialTemplateSource): Promise<OfficialTemplateCacheEntry> {
  const cacheRoot = configuredOfficialTemplateCacheRoot();
  const cacheIndex = await readCacheIndex(join(cacheRoot, "cache-index.json"));
  const indexResults = new Map((cacheIndex.results ?? []).map((result) => [String(result.sourceId), result]));

  return cacheEntryForSource(source, indexResults);
}

export async function listOfficialTemplateCacheStatus(): Promise<OfficialTemplateCacheStatus> {
  const cacheRoot = configuredOfficialTemplateCacheRoot();
  const indexPath = join(cacheRoot, "cache-index.json");
  const cacheIndex = await readCacheIndex(indexPath);
  const indexResults = new Map((cacheIndex.results ?? []).map((result) => [String(result.sourceId), result]));
  const entries: OfficialTemplateCacheEntry[] = [];

  for (const source of OFFICIAL_TEMPLATE_SOURCES) {
    entries.push(await cacheEntryForSource(source, indexResults));
  }

  return {
    cacheRoot,
    indexPath,
    ...(cacheIndex.generatedAt ? { generatedAt: cacheIndex.generatedAt } : {}),
    entries
  };
}

export async function refreshOfficialTemplateCache(
  input: OfficialTemplateCacheRefreshInput = {}
): Promise<OfficialTemplateCacheRefreshResult> {
  const cacheRoot = configuredOfficialTemplateCacheRoot();
  const indexPath = join(cacheRoot, "cache-index.json");
  const existingCacheIndex = await readCacheIndex(indexPath);
  const selectedIds = new Set(input.sourceIds ?? []);
  const selectedSources = selectedIds.size
    ? OFFICIAL_TEMPLATE_SOURCES.filter((source) => selectedIds.has(source.id))
    : OFFICIAL_TEMPLATE_SOURCES;

  if (selectedIds.size && selectedSources.length !== selectedIds.size) {
    const knownIds = new Set(selectedSources.map((source) => source.id));
    const missingIds = [...selectedIds].filter((id) => !knownIds.has(id));
    throw new Error(`Unknown template source id(s): ${missingIds.join(", ")}`);
  }

  await mkdir(cacheRoot, { recursive: true });

  const results: OfficialTemplateCacheRefreshResult["results"] = [];
  for (const source of selectedSources) {
    try {
      results.push(await downloadOfficialTemplateSource(source, cacheRoot));
    } catch (error) {
      results.push({
        sourceId: source.id,
        status: "failed",
        officialPageUrl: source.officialPageUrl,
        downloadUrl: source.downloadUrl,
        reason: error instanceof Error ? error.message : String(error)
      });
    }
  }

  const generatedAt = new Date().toISOString();
  const mergedResults = selectedIds.size
    ? [
        ...(existingCacheIndex.results ?? []).filter(
          (result) => typeof result.sourceId === "string" && !selectedIds.has(result.sourceId)
        ),
        ...results
      ]
    : results;

  await writeFileAtomically(
    indexPath,
    `${JSON.stringify(
      {
        generatedAt,
        sourceCatalogPath: "app/main/data/officialTemplateSources.json",
        results: mergedResults
      },
      null,
      2
    )}\n`
  );

  return {
    generatedAt,
    cacheRoot,
    indexPath,
    cachedCount: results.filter((result) => result.status === "cached").length,
    skippedCount: results.filter((result) => result.status === "skipped").length,
    failedCount: results.filter((result) => result.status === "failed").length,
    results,
    cacheStatus: await listOfficialTemplateCacheStatus()
  };
}

export function findOfficialTemplateSourceForTemplate(
  template: TemplateSourceMatchTarget
): OfficialTemplateSource | undefined {
  return OFFICIAL_TEMPLATE_SOURCES.find((source) => matchesOfficialTemplateSource(source, template));
}
