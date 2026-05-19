import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("release packaging configuration", () => {
  it("ships only production build output through Electron Builder", async () => {
    const packageJson = JSON.parse(await readFile(resolve(__dirname, "..", "package.json"), "utf8")) as {
      build?: {
        appId?: string;
        artifactName?: string;
        asar?: boolean;
        directories?: { output?: string };
        files?: string[];
        linux?: { icon?: string };
        mac?: {
          entitlements?: string;
          entitlementsInherit?: string;
          gatekeeperAssess?: boolean;
          hardenedRuntime?: boolean;
          icon?: string;
        };
        win?: { icon?: string };
      };
      main?: string;
      productName?: string;
      scripts?: Record<string, string>;
    };

    expect(packageJson.productName).toBe("ScholarTeX");
    expect(packageJson.main).toBe("out/main/index.js");
    expect(packageJson.scripts).toMatchObject({
      "package:dir": expect.stringContaining("electron-builder --dir"),
      "dist:signed": expect.stringContaining("scripts/signedDist.mjs"),
      "release:assets": "node scripts/generateReleaseAssets.mjs",
      "release:audit": "node scripts/releaseAudit.mjs",
      "release:readiness": "node scripts/releaseReadiness.mjs"
    });
    expect(packageJson.build).toMatchObject({
      appId: "com.scholartex.desktop",
      artifactName: "ScholarTeX-${version}-${os}-${arch}-${channel}.${ext}",
      asar: true,
      directories: {
        output: "release"
      }
    });
    expect(packageJson.build?.files).toEqual(["out/**", "package.json"]);
    expect(packageJson.build?.files).not.toEqual(expect.arrayContaining(["docs/**", "tests/**", "template-cache/**"]));
    expect(packageJson.build?.mac).toMatchObject({
      entitlements: "build/entitlements.mac.plist",
      entitlementsInherit: "build/entitlements.mac.plist",
      gatekeeperAssess: false,
      hardenedRuntime: true,
      icon: "build/icon.icns"
    });
    expect(packageJson.build?.win).toMatchObject({
      icon: "build/icon.ico"
    });
    expect(packageJson.build?.linux).toMatchObject({
      icon: "build/icons/512x512.png"
    });
  });
});
