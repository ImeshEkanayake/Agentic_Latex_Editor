import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { compileService } from "./compileService";
import { createProjectFromTemplate, listProjectTemplates } from "./projectService";

const runRealTexSmoke = process.env.SCHOLARTEX_REAL_TEX_SMOKE === "1";
const describeRealTex = runRealTexSmoke ? describe : describe.skip;

describeRealTex("template compile smoke", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-template-smoke-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("compiles representative base and CORE venue templates with the configured latexmk command", async () => {
    const templates = listProjectTemplates();
    const representativeTemplateIds = [
      "article",
      "conference-paper",
      "journal-article",
      "thesis",
      "core-icore2026-25",
      "core-icore2026-1488"
    ];

    expect(templates.filter((template) => template.id.startsWith("core-icore2026-"))).toHaveLength(987);

    for (const templateId of representativeTemplateIds) {
      expect(templates.some((template) => template.id === templateId)).toBe(true);
      const project = await createProjectFromTemplate({
        parentDirectory: temporaryRoot,
        projectName: `Compile ${templateId}`,
        templateId
      });
      const result = await compileService.compileProject({
        rootPath: project.rootPath,
        mainFile: project.mainFile
      });

      expect(result.status, result.log).toBe("success");
      expect(result.pdfPath).not.toBeNull();
    }
  }, 180_000);
});
