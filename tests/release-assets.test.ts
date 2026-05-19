import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");

async function expectAsset(path: string, signature: Buffer): Promise<void> {
  const absolutePath = resolve(root, path);
  const assetStat = await stat(absolutePath);
  const bytes = await readFile(absolutePath);

  expect(assetStat.size).toBeGreaterThan(signature.length);
  expect(bytes.subarray(0, signature.length)).toEqual(signature);
}

describe("release identity assets", () => {
  it("generates branded icons for every packaged platform", async () => {
    await expectAsset("build/icon.icns", Buffer.from("icns", "ascii"));
    await expectAsset("build/icon.ico", Buffer.from([0x00, 0x00, 0x01, 0x00]));
    await expectAsset("build/icon.png", Buffer.from([0x89, 0x50, 0x4e, 0x47]));

    for (const size of [16, 32, 48, 64, 128, 256, 512, 1024]) {
      await expectAsset(`build/icons/${size}x${size}.png`, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }
  });
});
