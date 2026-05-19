import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

const root = process.cwd();
const releaseRoot = resolve(root, "release");
const requiredBuildOutputs = [
  "out/main/index.js",
  "out/preload/index.mjs",
  "out/renderer/index.html"
];
const requiredReleaseAssets = [
  "build/entitlements.mac.plist",
  "build/icon.icns",
  "build/icon.ico",
  "build/icon.png",
  "build/icons/16x16.png",
  "build/icons/32x32.png",
  "build/icons/48x48.png",
  "build/icons/64x64.png",
  "build/icons/128x128.png",
  "build/icons/256x256.png",
  "build/icons/512x512.png",
  "build/icons/1024x1024.png"
];
const forbiddenReleasePathFragments = [
  "docs/",
  "template-cache/",
  "tests/",
  ".git/",
  ".latexai/",
  "app/main/",
  "app/renderer/src/",
  "app/shared/"
];

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function fileSha256(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

async function scanFiles(directory) {
  if (!(await exists(directory))) {
    return [];
  }

  const files = [];

  async function visit(currentDirectory) {
    const entries = await readdir(currentDirectory, { withFileTypes: true });
    for (const entry of entries) {
      const absolutePath = join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        await visit(absolutePath);
      } else if (entry.isFile()) {
        files.push(relative(root, absolutePath).split(sep).join("/"));
      }
    }
  }

  await visit(directory);
  return files.sort((left, right) => left.localeCompare(right));
}

function assertPackageConfig(packageJson) {
  const failures = [];
  const warnings = [];
  const build = packageJson.build ?? {};

  if (packageJson.productName !== "ScholarTeX") {
    failures.push("package.json productName must be ScholarTeX.");
  }

  if (packageJson.main !== "out/main/index.js") {
    failures.push("package.json main must point to out/main/index.js.");
  }

  if (build.appId !== "com.scholartex.desktop") {
    failures.push("Electron Builder appId must be com.scholartex.desktop.");
  }

  if (build.asar !== true) {
    failures.push("Electron Builder must package app files into an asar archive.");
  }

  if (build.directories?.output !== "release") {
    failures.push("Electron Builder output directory must be release/.");
  }

  if (build.artifactName !== "ScholarTeX-${version}-${os}-${arch}-${channel}.${ext}") {
    failures.push("Electron Builder artifactName must include version, OS, architecture, and release channel.");
  }

  const files = new Set(build.files ?? []);
  if (!files.has("out/**") || !files.has("package.json")) {
    failures.push("Electron Builder files must include only out/** plus package.json.");
  }

  if (files.has("docs/**") || files.has("template-cache/**") || files.has("tests/**")) {
    failures.push("Electron Builder files must not include docs, tests, or template-cache.");
  }

  if (build.mac?.icon !== "build/icon.icns") {
    failures.push("macOS packaging must use build/icon.icns.");
  }

  if (build.win?.icon !== "build/icon.ico") {
    failures.push("Windows packaging must use build/icon.ico.");
  }

  if (build.linux?.icon !== "build/icons/512x512.png") {
    failures.push("Linux packaging must use build/icons/512x512.png.");
  }

  if (build.mac?.hardenedRuntime !== true) {
    failures.push("macOS packaging must keep hardenedRuntime enabled for signing readiness.");
  }

  if (build.mac?.entitlements !== "build/entitlements.mac.plist") {
    failures.push("macOS packaging must use build/entitlements.mac.plist.");
  }

  if (build.mac?.entitlementsInherit !== "build/entitlements.mac.plist") {
    failures.push("macOS inherited entitlements must use build/entitlements.mac.plist.");
  }

  if (build.mac?.gatekeeperAssess !== false) {
    failures.push("macOS gatekeeperAssess must be disabled for CI/package builds and handled after notarization.");
  }

  if (build.mac?.identity === null) {
    warnings.push("macOS signing is intentionally disabled for local packages; set a signing identity before public distribution.");
  }

  if (
    !packageJson.scripts?.["package:dir"] ||
    !packageJson.scripts?.dist ||
    !packageJson.scripts?.["dist:signed"] ||
    !packageJson.scripts?.["release:audit"] ||
    !packageJson.scripts?.["release:assets"] ||
    !packageJson.scripts?.["release:readiness"]
  ) {
    failures.push("Release scripts package:dir, dist, dist:signed, release:assets, release:audit, and release:readiness must be present.");
  }

  return { failures, warnings };
}

async function main() {
  const packagePath = resolve(root, "package.json");
  const packageJson = JSON.parse(await readFile(packagePath, "utf8"));
  const { failures, warnings } = assertPackageConfig(packageJson);
  const outputArtifacts = [];
  const releaseAssets = [];

  for (const relativePath of requiredBuildOutputs) {
    const absolutePath = resolve(root, relativePath);
    if (!(await exists(absolutePath))) {
      failures.push(`Required build output is missing: ${relativePath}`);
      continue;
    }

    const outputStat = await stat(absolutePath);
    outputArtifacts.push({
      path: relativePath,
      bytes: outputStat.size,
      sha256: await fileSha256(absolutePath)
    });
  }

  for (const relativePath of requiredReleaseAssets) {
    const absolutePath = resolve(root, relativePath);
    if (!(await exists(absolutePath))) {
      failures.push(`Required release asset is missing: ${relativePath}`);
      continue;
    }

    const assetStat = await stat(absolutePath);
    if (assetStat.size === 0) {
      failures.push(`Required release asset is empty: ${relativePath}`);
      continue;
    }

    releaseAssets.push({
      path: relativePath,
      bytes: assetStat.size,
      sha256: await fileSha256(absolutePath)
    });
  }

  const releaseFiles = await scanFiles(releaseRoot);
  const forbiddenReleaseFiles = releaseFiles.filter((filePath) =>
    forbiddenReleasePathFragments.some((fragment) => filePath.includes(fragment))
  );

  if (forbiddenReleaseFiles.length > 0) {
    failures.push(`Release output contains source-only files: ${forbiddenReleaseFiles.slice(0, 8).join(", ")}`);
  }

  if (releaseFiles.length > 0 && !releaseFiles.some((filePath) => filePath.endsWith("app.asar"))) {
    failures.push("Packaged release output exists but does not contain app.asar.");
  }

  const audit = {
    auditedAt: new Date().toISOString(),
    packageName: packageJson.name,
    productName: packageJson.productName,
    version: packageJson.version,
    status: failures.length === 0 ? "passed" : "failed",
    failures,
    warnings,
    outputArtifacts,
    releaseAssets,
    releaseFileCount: releaseFiles.length,
    releaseFiles: releaseFiles.slice(0, 120)
  };

  await mkdir(releaseRoot, { recursive: true });
  await writeFile(resolve(releaseRoot, "release-audit.json"), `${JSON.stringify(audit, null, 2)}\n`, "utf8");

  if (failures.length > 0) {
    throw new Error(`Release audit failed:\n${failures.map((failure) => `- ${failure}`).join("\n")}`);
  }

  console.log(`Release audit passed for ${audit.productName} ${audit.version}.`);
}

await main();
