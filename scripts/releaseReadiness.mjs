import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const releaseRoot = resolve(root, "release");
const requireSigning = process.argv.includes("--require-signing");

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

function envPresent(names) {
  return names.filter((name) => Boolean(process.env[name]?.trim()));
}

function isSemver(version) {
  return /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version);
}

function hasChannel(config, name) {
  return Array.isArray(config.channels) && config.channels.some((channel) => channel.name === name);
}

async function inspectFile(path) {
  const absolutePath = resolve(root, path);
  if (!(await exists(absolutePath))) {
    return { path, exists: false };
  }

  const fileStat = await stat(absolutePath);
  return {
    path,
    exists: true,
    bytes: fileStat.size,
    sha256: await fileSha256(absolutePath)
  };
}

async function main() {
  const packageJson = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  const releaseConfig = JSON.parse(await readFile(resolve(root, "release.config.json"), "utf8"));
  const failures = [];
  const warnings = [];
  const build = packageJson.build ?? {};
  const signingEnv = releaseConfig.mac?.signingEnvironment ?? {};
  const certificateVars = envPresent(signingEnv.certificate ?? []);
  const passwordVars = envPresent(signingEnv.certificatePassword ?? []);
  const accountVars = envPresent(signingEnv.notarizationAccount ?? []);
  const apiKeyVars = envPresent(signingEnv.notarizationApiKey ?? []);
  const hasCertificate = certificateVars.length > 0;
  const hasNotarizationAccount = accountVars.includes("APPLE_ID") && accountVars.includes("APPLE_APP_SPECIFIC_PASSWORD") && accountVars.includes("APPLE_TEAM_ID");
  const hasNotarizationApiKey = apiKeyVars.includes("APPLE_API_KEY") && apiKeyVars.includes("APPLE_API_KEY_ID") && apiKeyVars.includes("APPLE_API_ISSUER");
  const hasNotarization = hasNotarizationAccount || hasNotarizationApiKey;

  if (releaseConfig.productId !== build.appId) {
    failures.push("release.config.json productId must match Electron Builder appId.");
  }

  if (releaseConfig.productName !== packageJson.productName) {
    failures.push("release.config.json productName must match package.json productName.");
  }

  if (!isSemver(packageJson.version)) {
    failures.push("package.json version must use semver before release.");
  }

  for (const channel of ["stable", "beta", "local"]) {
    if (!hasChannel(releaseConfig, channel)) {
      failures.push(`release.config.json must define the ${channel} release channel.`);
    }
  }

  if (!releaseConfig.artifactNamePattern?.includes("${version}") || !releaseConfig.artifactNamePattern?.includes("${channel}")) {
    failures.push("release.config.json artifactNamePattern must include version and channel placeholders.");
  }

  if (build.mac?.entitlements !== releaseConfig.mac?.entitlements) {
    failures.push("Electron Builder mac.entitlements must match release.config.json.");
  }

  if (build.mac?.entitlementsInherit !== releaseConfig.mac?.entitlements) {
    failures.push("Electron Builder mac.entitlementsInherit must match release.config.json.");
  }

  if (build.mac?.hardenedRuntime !== true) {
    failures.push("macOS hardened runtime must remain enabled.");
  }

  if (build.mac?.gatekeeperAssess !== false) {
    failures.push("macOS gatekeeperAssess must be disabled for CI/package builds and handled after notarization.");
  }

  if (build.artifactName !== releaseConfig.artifactNamePattern) {
    failures.push("Electron Builder artifactName must match release.config.json artifactNamePattern.");
  }

  if (!packageJson.scripts?.["dist:signed"]?.includes("scripts/signedDist.mjs")) {
    failures.push("dist:signed must route through scripts/signedDist.mjs so signed releases do not use the unsigned local identity override.");
  }

  if (!hasCertificate) {
    warnings.push("No signing certificate environment variable was detected; local package output remains unsigned.");
  }

  if (!hasNotarization) {
    warnings.push("No complete Apple notarization credential set was detected.");
  }

  if (requireSigning && !hasCertificate) {
    failures.push("Signing is required, but CSC_LINK or CSC_NAME is not configured.");
  }

  if (requireSigning && !hasNotarization) {
    failures.push("Signing is required, but Apple notarization credentials are incomplete.");
  }

  const entitlements = await inspectFile(releaseConfig.mac?.entitlements ?? "");
  if (!entitlements.exists || entitlements.bytes === 0) {
    failures.push("macOS entitlements file is missing or empty.");
  }

  const readiness = {
    checkedAt: new Date().toISOString(),
    productName: packageJson.productName,
    version: packageJson.version,
    defaultChannel: releaseConfig.defaultChannel,
    status:
      failures.length > 0
        ? "failed"
        : hasCertificate && hasNotarization
          ? "ready_for_signed_distribution"
          : "ready_for_unsigned_local_distribution",
    requireSigning,
    failures,
    warnings,
    signing: {
      certificateVariablesPresent: certificateVars,
      certificatePasswordVariablesPresent: passwordVars,
      notarizationAccountVariablesPresent: accountVars,
      notarizationApiKeyVariablesPresent: apiKeyVars,
      hasCertificate,
      hasNotarization
    },
    releaseChannels: releaseConfig.channels,
    entitlements
  };

  await mkdir(releaseRoot, { recursive: true });
  await writeFile(resolve(releaseRoot, "release-readiness.json"), `${JSON.stringify(readiness, null, 2)}\n`, "utf8");

  if (failures.length > 0) {
    throw new Error(`Release readiness failed:\n${failures.map((failure) => `- ${failure}`).join("\n")}`);
  }

  console.log(`Release readiness ${readiness.status} for ${readiness.productName} ${readiness.version}.`);
}

await main();
