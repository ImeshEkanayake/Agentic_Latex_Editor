import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("release signing readiness configuration", () => {
  it("defines signed and local release channels with macOS entitlements", async () => {
    const root = resolve(__dirname, "..");
    const packageJson = JSON.parse(await readFile(resolve(root, "package.json"), "utf8")) as {
      build?: {
        appId?: string;
        artifactName?: string;
        mac?: {
          entitlements?: string;
          entitlementsInherit?: string;
          gatekeeperAssess?: boolean;
          hardenedRuntime?: boolean;
        };
      };
      productName?: string;
      scripts?: Record<string, string>;
    };
    const releaseConfig = JSON.parse(await readFile(resolve(root, "release.config.json"), "utf8")) as {
      artifactNamePattern?: string;
      channels?: Array<{ name?: string; prerelease?: boolean }>;
      defaultChannel?: string;
      mac?: {
        entitlements?: string;
        notarizationRequiredForPublicRelease?: boolean;
        signingEnvironment?: Record<string, string[]>;
      };
      productId?: string;
      productName?: string;
    };
    const entitlements = await readFile(resolve(root, "build/entitlements.mac.plist"), "utf8");

    expect(releaseConfig.productId).toBe(packageJson.build?.appId);
    expect(releaseConfig.productName).toBe(packageJson.productName);
    expect(releaseConfig.defaultChannel).toBe("beta");
    expect(releaseConfig.artifactNamePattern).toBe("ScholarTeX-${version}-${os}-${arch}-${channel}.${ext}");
    expect(packageJson.build?.artifactName).toBe(releaseConfig.artifactNamePattern);
    expect(packageJson.scripts).toMatchObject({
      "dist:signed": expect.stringContaining("release:readiness:signed"),
      "release:readiness": "node scripts/releaseReadiness.mjs",
      "release:readiness:signed": "node scripts/releaseReadiness.mjs --require-signing"
    });
    expect(packageJson.scripts?.["dist:signed"]).toContain("scripts/signedDist.mjs");
    expect(new Set(releaseConfig.channels?.map((channel) => channel.name))).toEqual(new Set(["stable", "beta", "local"]));
    expect(releaseConfig.channels?.find((channel) => channel.name === "stable")?.prerelease).toBe(false);
    expect(releaseConfig.mac?.notarizationRequiredForPublicRelease).toBe(true);
    expect(packageJson.build?.mac).toMatchObject({
      entitlements: releaseConfig.mac?.entitlements,
      entitlementsInherit: releaseConfig.mac?.entitlements,
      gatekeeperAssess: false,
      hardenedRuntime: true
    });
    expect(releaseConfig.mac?.signingEnvironment).toMatchObject({
      certificate: ["CSC_LINK", "CSC_NAME"],
      notarizationAccount: ["APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID"],
      notarizationApiKey: ["APPLE_API_KEY", "APPLE_API_KEY_ID", "APPLE_API_ISSUER"]
    });
    expect(entitlements).toContain("com.apple.security.cs.allow-jit");
    expect(entitlements).toContain("com.apple.security.cs.disable-library-validation");
  });

  it("documents final production UAT and local crash reporting", async () => {
    const root = resolve(__dirname, "..");
    const readme = await readFile(resolve(root, "README.md"), "utf8");
    const uatReport = await readFile(resolve(root, "docs/planning/final_production_uat_report_2026-05-20.md"), "utf8");
    const crashService = await readFile(resolve(root, "app/main/services/crashReportService.ts"), "utf8");

    expect(readme).toContain("Onboarding Sample Project");
    expect(readme).toContain("Local Error Reporting");
    expect(readme).toContain("crash-reports/");
    expect(uatReport).toContain("Status: production MVP ready for local unsigned distribution.");
    expect(uatReport).toContain("pnpm package:dir");
    expect(crashService).toContain("MAX_REPORTS = 50");
    expect(crashService).toContain("installProcessHandlers");
  });
});
