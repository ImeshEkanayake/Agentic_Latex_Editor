import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { runAdvancedReview, exportAdvancedReviewReport } from "../app/main/services/advancedReviewService";
import { compileService } from "../app/main/services/compileService";
import { reindexDocument } from "../app/main/services/documentParserService";
import {
  checkoutGitBranch,
  commitGitChanges,
  getGitDiff,
  getGitStatus,
  initializeGitRepository,
  setGitRemote
} from "../app/main/services/gitService";
import { reindexKnowledge, retrieveKnowledge } from "../app/main/services/knowledgeService";
import { readPdfForPreview } from "../app/main/services/pdfPreviewService";
import { clearLocalData, exportLocalDataManifest, getLocalDataStatus } from "../app/main/services/privacyService";
import {
  createProjectEntry,
  deleteProjectEntry,
  listProjectTemplates,
  openProject,
  readProjectFile,
  renameProjectEntry,
  saveProjectAsUserTemplate,
  saveProjectFile
} from "../app/main/services/projectService";
import { supervisorService } from "../app/main/services/supervisorService";
import { createRecoverySnapshot, getCollaborationStatus } from "../app/main/services/syncService";
import {
  listOfficialTemplateCacheStatus,
  listOfficialTemplateSources
} from "../app/main/services/templateSourceService";
import { reviewerProfileById } from "../app/shared/schemas/reviewerProfile";

const rootPath = "/tmp/scholartex-uat-parent/Differential-Privacy-One-Pager";

describe.skipIf(process.env.SCHOLARTEX_UAT !== "1")("student UAT flow for a differential privacy one-pager", () => {
  it("uses the production services behind the main app actions", async () => {
    const templates = listProjectTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(991);
    expect(listOfficialTemplateSources().length).toBeGreaterThan(0);
    expect((await listOfficialTemplateCacheStatus()).entries.length).toBeGreaterThan(0);

    const workspace = await openProject(rootPath);
    expect(workspace.mainFile).toBe("main.tex");

    await createProjectEntry({ rootPath, path: "scratch.tex", kind: "file" });
    await saveProjectFile({ rootPath, filePath: "scratch.tex", content: "% temporary scratch file\n" });
    await renameProjectEntry({ rootPath, fromPath: "scratch.tex", toPath: "notes_scratch.tex" });
    await deleteProjectEntry({ rootPath, path: "notes_scratch.tex" });

    const source = await readProjectFile({ rootPath, filePath: "main.tex" });
    expect(source.content).toContain("Differential Privacy in One Page");
    const saved = await saveProjectFile({
      rootPath,
      filePath: "main.tex",
      content: source.content,
      expectedContentHash: source.contentHash
    });
    expect(saved.contentHash).toMatch(/^[a-f0-9]{64}$/u);

    const compileResult = await compileService.compileProject({ rootPath, mainFile: "main.tex" });
    expect(compileResult.status).toBe("success");
    expect(compileResult.pdfPath).toContain("main.pdf");

    const preview = await readPdfForPreview({ rootPath, pdfPath: compileResult.pdfPath ?? "main.pdf" });
    expect(preview.dataUrl).toContain("application/pdf");

    const documentIndex = await reindexDocument({ rootPath, mainFile: "main.tex" });
    expect(documentIndex.sections.length).toBeGreaterThanOrEqual(4);

    const knowledgeIndex = await reindexKnowledge({ rootPath });
    expect(knowledgeIndex.files.some((file) => file.filePath === "evidence/notes.md")).toBe(true);
    const retrieved = await retrieveKnowledge({
      rootPath,
      activeFilePath: "main.tex",
      query: "epsilon sensitivity privacy budget",
      maxChunks: 3
    });
    expect(retrieved.chunks.length).toBeGreaterThan(0);

    const profile = reviewerProfileById("generic-academic-paper");
    const advanced = await runAdvancedReview({ rootPath, mainFile: "main.tex", documentIndex, reviewProfile: profile });
    expect(advanced.status).toBe("success");
    const exported = await exportAdvancedReviewReport({ rootPath, report: advanced });
    expect(exported.status).toBe("exported");

    const ollama = await supervisorService.checkOllama();
    expect(ollama.available).toBe(true);
    const review = await supervisorService.reviewProject({
      rootPath,
      activeFilePath: "main.tex",
      userPrompt: "Act as my supervisor and suggest how to improve this one-page differential privacy draft.",
      draftContent: source.content,
      documentIndex,
      reviewProfile: profile,
      model: "llama3.1:8b"
    });
    expect(["tool_missing", "failed", "success", "invalid_response"]).toContain(review.status);

    await initializeGitRepository({ rootPath });
    const revisionNotePath = `revision-note-${Date.now()}.md`;
    await writeFile(join(rootPath, "evidence", revisionNotePath), "# Revision note\n\nAdded during student UAT.\n", "utf8");
    const diff = await getGitDiff({ rootPath });
    expect(diff.diff).toContain(revisionNotePath);
    const commit = await commitGitChanges({ rootPath, message: "Student UAT revision note" });
    expect(commit.status).toBe("success");
    await checkoutGitBranch({ rootPath, branchName: `student-uat-branch-${Date.now()}`, create: true });
    await setGitRemote({ rootPath, name: "origin", url: "https://github.com/example/scholartex-uat.git" });
    const gitStatus = await getGitStatus({ rootPath });
    expect(gitStatus.isRepository).toBe(true);

    await createRecoverySnapshot({ rootPath, filePath: "main.tex", content: source.content, reason: "student-uat" });
    const collaboration = await getCollaborationStatus({ rootPath, activeFilePath: "main.tex", knownFilePaths: ["main.tex"] });
    expect(collaboration.recoverySnapshots.length).toBeGreaterThan(0);

    const privacy = await getLocalDataStatus({ rootPath });
    expect(privacy.artifacts.length).toBeGreaterThan(0);
    const manifest = await exportLocalDataManifest({ rootPath });
    expect(manifest.status).toBe("exported");
    const cleared = await clearLocalData({ rootPath, kinds: ["recovery"] });
    expect(cleared.status).toBe("cleared");

    await mkdir(join(rootPath, "uat-artifacts"), { recursive: true });
    const userTemplate = await saveProjectAsUserTemplate({
      rootPath,
      name: "Differential Privacy One Pager Template",
      description: "A reusable one-page explanatory document template."
    });
    expect(userTemplate.name).toBe("Differential Privacy One Pager Template");
  }, 120_000);
});
