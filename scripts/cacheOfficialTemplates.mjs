import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(scriptDirectory, "..");
const sourceCatalogPath = join(projectRoot, "app/main/data/officialTemplateSources.json");
const defaultCacheDirectory = join(projectRoot, "template-cache/official");

function parseArguments(argv) {
  const options = {
    cacheDirectory: defaultCacheDirectory,
    dryRun: false,
    only: new Set()
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];

    if (argument === "--dry-run") {
      options.dryRun = true;
      continue;
    }

    if (argument === "--cache-dir") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("--cache-dir requires a path.");
      }

      options.cacheDirectory = resolve(projectRoot, value);
      index += 1;
      continue;
    }

    if (argument === "--only") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("--only requires a template source id.");
      }

      options.only.add(value);
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${argument}`);
  }

  return options;
}

function safeFileName(value) {
  return value.replace(/[^a-z0-9._-]+/giu, "-").replace(/^-+|-+$/gu, "").toLowerCase();
}

function cacheFileName(source) {
  if (source.packageFormat === "single_file" && source.downloadUrl) {
    return safeFileName(basename(new URL(source.downloadUrl).pathname));
  }

  return `${source.id}.zip`;
}

function assertZipPayload(source, bytes) {
  if (source.packageFormat !== "zip" && source.packageFormat !== "repository_zip") {
    return;
  }

  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(`${source.id} did not return a ZIP payload.`);
  }
}

async function writeFileAtomically(filePath, bytes) {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;

  try {
    await writeFile(temporaryPath, bytes);
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

async function readExistingCacheResults(indexPath) {
  try {
    const cacheIndex = JSON.parse(await readFile(indexPath, "utf8"));
    return Array.isArray(cacheIndex.results) ? cacheIndex.results : [];
  } catch {
    return [];
  }
}

async function downloadSource(source, cacheDirectory) {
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

  const bytes = Buffer.from(await response.arrayBuffer());
  assertZipPayload(source, bytes);

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const relativePath = join(source.id, cacheFileName(source));
  const absolutePath = join(cacheDirectory, relativePath);
  await writeFileAtomically(absolutePath, bytes);

  return {
    sourceId: source.id,
    status: "cached",
    bytes: bytes.length,
    sha256,
    packageFormat: source.packageFormat,
    cachePath: relativePath,
    officialPageUrl: source.officialPageUrl,
    downloadUrl: source.downloadUrl,
    finalUrl: response.url,
    retrievedAt: new Date().toISOString()
  };
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const sources = JSON.parse(await readFile(sourceCatalogPath, "utf8"));
  const selectedSources = options.only.size
    ? sources.filter((source) => options.only.has(source.id))
    : sources;

  if (options.only.size && selectedSources.length !== options.only.size) {
    const selectedIds = new Set(selectedSources.map((source) => source.id));
    const missingIds = [...options.only].filter((id) => !selectedIds.has(id));
    throw new Error(`Unknown template source id(s): ${missingIds.join(", ")}`);
  }

  if (options.dryRun) {
    for (const source of selectedSources) {
      const action = source.downloadUrl ? "cache" : "skip";
      console.log(`${action}\t${source.id}\t${source.downloadUrl ?? source.officialPageUrl}`);
    }
    return;
  }

  await mkdir(options.cacheDirectory, { recursive: true });

  const results = [];
  for (const source of selectedSources) {
    console.log(`Caching ${source.id}...`);
    results.push(await downloadSource(source, options.cacheDirectory));
  }

  const indexPath = join(options.cacheDirectory, "cache-index.json");
  const mergedResults = options.only.size
    ? [
        ...(await readExistingCacheResults(indexPath)).filter(
          (result) => typeof result.sourceId === "string" && !options.only.has(result.sourceId)
        ),
        ...results
      ]
    : results;
  const indexPayload = JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      sourceCatalogPath: "app/main/data/officialTemplateSources.json",
      results: mergedResults
    },
    null,
    2
  );
  await writeFileAtomically(indexPath, `${indexPayload}\n`);

  const cachedCount = results.filter((result) => result.status === "cached").length;
  const skippedCount = results.length - cachedCount;
  console.log(`Cached ${cachedCount} source package(s); skipped ${skippedCount}.`);
  console.log(`Index: ${indexPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
