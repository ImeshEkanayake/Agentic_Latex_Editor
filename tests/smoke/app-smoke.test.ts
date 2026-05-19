import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

describe("application scaffold smoke test", () => {
  it("has the production-critical entry points", async () => {
    const root = resolve(__dirname, "../..");
    const files = await Promise.all([
      readFile(resolve(root, "app/main/index.ts"), "utf8"),
      readFile(resolve(root, "app/preload/index.ts"), "utf8"),
      readFile(resolve(root, "app/renderer/src/main.tsx"), "utf8"),
      readFile(resolve(root, "app/shared/ipc/channels.ts"), "utf8")
    ]);

    expect(files[0]).toContain("BrowserWindow");
    expect(files[0]).toContain("../preload/index.mjs");
    expect(files[0]).not.toContain("../preload/index.js");
    expect(files[1]).toContain("contextBridge.exposeInMainWorld");
    expect(files[1]).toContain("latexai");
    expect(files[2]).toContain("createRoot");
    expect(files[3]).toContain("advanced-review:run");
    expect(files[3]).toContain("system:health-check");
    expect(files[3]).toContain("compile:project");
    expect(files[3]).toContain("document:reindex");
    expect(files[3]).toContain("git:status");
    expect(files[3]).toContain("pdf:read-preview");
    expect(files[3]).toContain("privacy:local-data-status");
    expect(files[3]).toContain("sync:status");
  });
});
