import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  findOfficialTemplateSourceForTemplate,
  listOfficialTemplateCacheStatus,
  listOfficialTemplateSources,
  refreshOfficialTemplateCache
} from "./templateSourceService";
import { listProjectTemplates } from "./projectService";

const originalTemplateCacheDirectory = process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR;

describe("templateSourceService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-template-sources-"));
    process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR = join(temporaryRoot, "official-cache");
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
    vi.unstubAllGlobals();
    if (originalTemplateCacheDirectory) {
      process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR = originalTemplateCacheDirectory;
    } else {
      delete process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR;
    }
  });

  it("validates the official template source catalog", () => {
    const sources = listOfficialTemplateSources();
    const ids = new Set(sources.map((source) => source.id));

    expect(ids.size).toBe(sources.length);
    expect(sources.length).toBeGreaterThanOrEqual(10);
    expect(sources.every((source) => source.officialPageUrl.startsWith("https://"))).toBe(true);
    expect(sources.filter((source) => source.downloadUrl).length).toBeGreaterThanOrEqual(9);
  });

  it("matches specific high-priority venue packs before generic publisher packs", () => {
    const templates = listProjectTemplates();
    const cvpr = templates.find((template) => template.venueAcronym === "CVPR");
    const icml = templates.find((template) => template.venueAcronym === "ICML");
    const ijcai = templates.find((template) => template.venueAcronym === "IJCAI");
    const cikm = templates.find((template) => template.venueAcronym === "CIKM");

    expect(cvpr?.officialTemplateSourceId).toBe("cvpr-2026-author-kit");
    expect(icml?.officialTemplateSourceId).toBe("icml-2026-styles");
    expect(ijcai?.officialTemplateSourceId).toBe("ijcai-ecai-2026-author-kit");
    expect(cikm?.officialTemplateSourceId).toBe("acm-acmart-ctan");
  });

  it("returns undefined for templates without a verified source mapping", () => {
    const source = findOfficialTemplateSourceForTemplate({
      id: "core-icore2026-example",
      name: "Independent Venue",
      venueAcronym: "INDEPENDENT",
      venueId: "example",
      venueTitle: "Independent Venue"
    });

    expect(source).toBeUndefined();
  });

  it("reports cached, stale, missing, and source-only official template package states", async () => {
    const cacheRoot = process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR ?? "";
    const packagePath = join(cacheRoot, "acm-acmart-ctan", "acm-acmart-ctan.zip");
    const packageBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    const packageSha256 = createHash("sha256").update(packageBytes).digest("hex");
    const stalePackagePath = join(cacheRoot, "ieee-ieeetran-ctan", "ieee-ieeetran-ctan.zip");
    await mkdir(join(cacheRoot, "acm-acmart-ctan"), { recursive: true });
    await mkdir(join(cacheRoot, "ieee-ieeetran-ctan"), { recursive: true });
    await writeFile(packagePath, packageBytes);
    await writeFile(stalePackagePath, packageBytes);
    await writeFile(
      join(cacheRoot, "cache-index.json"),
      JSON.stringify({
        generatedAt: "2026-05-18T12:00:00.000Z",
        results: [
          {
            sourceId: "acm-acmart-ctan",
            status: "cached",
            sha256: packageSha256,
            retrievedAt: "2026-05-18T12:00:00.000Z"
          },
          {
            sourceId: "ieee-ieeetran-ctan",
            status: "cached",
            sha256: "a".repeat(64),
            retrievedAt: "2026-05-18T12:00:00.000Z"
          }
        ]
      })
    );

    const status = await listOfficialTemplateCacheStatus();
    const acm = status.entries.find((entry) => entry.sourceId === "acm-acmart-ctan");
    const ieee = status.entries.find((entry) => entry.sourceId === "ieee-ieeetran-ctan");
    const springer = status.entries.find((entry) => entry.sourceId === "springer-lncs-proceedings");
    const aaai = status.entries.find((entry) => entry.sourceId === "aaai-2026-overleaf-official");

    expect(status.generatedAt).toBe("2026-05-18T12:00:00.000Z");
    expect(acm).toMatchObject({
      status: "cached",
      bytes: 4,
      sha256: packageSha256,
      retrievedAt: "2026-05-18T12:00:00.000Z"
    });
    expect(ieee).toMatchObject({
      status: "stale",
      bytes: 4,
      sha256: packageSha256,
      expectedSha256: "a".repeat(64),
      reason: "Cached package SHA-256 does not match cache-index.json."
    });
    expect(springer).toMatchObject({
      status: "missing",
      cachePath: "template-cache/official/springer-lncs-proceedings/springer-lncs-proceedings.zip"
    });
    expect(aaai).toMatchObject({
      status: "not_cacheable"
    });
  });

  it("downloads cacheable official template packages and writes a cache index", async () => {
    const packageBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      url: "https://mirrors.ctan.org/macros/latex/contrib/acmart.zip",
      headers: {
        get: (name: string) => (name.toLowerCase() === "content-length" ? String(packageBytes.byteLength) : null)
      },
      arrayBuffer: async () => packageBytes.buffer.slice(0)
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await refreshOfficialTemplateCache({
      sourceIds: ["acm-acmart-ctan", "aaai-2026-overleaf-official"]
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.cachedCount).toBe(1);
    expect(result.skippedCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(result.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceId: "acm-acmart-ctan",
          status: "cached",
          bytes: packageBytes.byteLength,
          cachePath: "acm-acmart-ctan/acm-acmart-ctan.zip"
        }),
        expect.objectContaining({
          sourceId: "aaai-2026-overleaf-official",
          status: "skipped"
        })
      ])
    );

    await expect(readFile(join(result.cacheRoot, "acm-acmart-ctan", "acm-acmart-ctan.zip"))).resolves.toEqual(
      Buffer.from(packageBytes)
    );
    const cacheIndex = JSON.parse(await readFile(result.indexPath, "utf8")) as {
      results: Array<{ sourceId: string; status: string }>;
    };
    expect(cacheIndex.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceId: "acm-acmart-ctan",
          status: "cached"
        })
      ])
    );
    expect(result.cacheStatus.entries.find((entry) => entry.sourceId === "acm-acmart-ctan")).toMatchObject({
      status: "cached",
      bytes: packageBytes.byteLength
    });
  });

  it("preserves existing checksum metadata when refreshing only selected official template sources", async () => {
    const cacheRoot = process.env.SCHOLARTEX_TEMPLATE_CACHE_DIR ?? "";
    const acmBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const ieeeBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x05]);
    const staleExpectedSha = "a".repeat(64);
    await mkdir(join(cacheRoot, "ieee-ieeetran-ctan"), { recursive: true });
    await writeFile(join(cacheRoot, "ieee-ieeetran-ctan", "ieee-ieeetran-ctan.zip"), ieeeBytes);
    await writeFile(
      join(cacheRoot, "cache-index.json"),
      JSON.stringify({
        generatedAt: "2026-05-18T12:00:00.000Z",
        results: [
          {
            sourceId: "ieee-ieeetran-ctan",
            status: "cached",
            sha256: staleExpectedSha,
            retrievedAt: "2026-05-18T12:00:00.000Z"
          }
        ]
      })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        url: "https://mirrors.ctan.org/macros/latex/contrib/acmart.zip",
        headers: {
          get: (name: string) => (name.toLowerCase() === "content-length" ? String(acmBytes.byteLength) : null)
        },
        arrayBuffer: async () => acmBytes.buffer.slice(0)
      })
    );

    const result = await refreshOfficialTemplateCache({
      sourceIds: ["acm-acmart-ctan"]
    });
    const cacheIndex = JSON.parse(await readFile(result.indexPath, "utf8")) as {
      results: Array<{ sourceId: string; sha256?: string }>;
    };

    expect(cacheIndex.results.find((entry) => entry.sourceId === "ieee-ieeetran-ctan")).toMatchObject({
      sha256: staleExpectedSha
    });
    expect(result.cacheStatus.entries.find((entry) => entry.sourceId === "ieee-ieeetran-ctan")).toMatchObject({
      status: "stale",
      expectedSha256: staleExpectedSha
    });
  });

  it("records download failures without aborting the cache refresh", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        url: "https://mirrors.ctan.org/macros/latex/contrib/acmart.zip",
        headers: {
          get: () => null
        },
        arrayBuffer: async () => new ArrayBuffer(0)
      })
    );

    const result = await refreshOfficialTemplateCache({
      sourceIds: ["acm-acmart-ctan"]
    });

    expect(result.cachedCount).toBe(0);
    expect(result.skippedCount).toBe(0);
    expect(result.failedCount).toBe(1);
    expect(result.results[0]).toMatchObject({
      sourceId: "acm-acmart-ctan",
      status: "failed",
      reason: "acm-acmart-ctan returned HTTP 503 from https://mirrors.ctan.org/macros/latex/contrib/acmart.zip"
    });
    expect(result.cacheStatus.entries.find((entry) => entry.sourceId === "acm-acmart-ctan")).toMatchObject({
      status: "missing"
    });
  });

  it("keeps offline cache refresh failure-safe when the network is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network offline"))
    );

    const result = await refreshOfficialTemplateCache({
      sourceIds: ["acm-acmart-ctan"]
    });

    expect(result.cachedCount).toBe(0);
    expect(result.failedCount).toBe(1);
    expect(result.results[0]).toMatchObject({
      sourceId: "acm-acmart-ctan",
      status: "failed",
      reason: "network offline"
    });
    expect(result.cacheStatus.entries.find((entry) => entry.sourceId === "acm-acmart-ctan")).toMatchObject({
      status: "missing"
    });
  });
});
