import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REVIEWER_PROFILE_BY_ID } from "../../shared/schemas/reviewerProfile";
import { exportAdvancedReviewReport, runAdvancedReview } from "./advancedReviewService";
import { reindexDocument } from "./documentParserService";
import { createProjectFromTemplate } from "./projectService";

describe("advancedReviewService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-advanced-review-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("produces a structured whole-paper reviewer report and exports it", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "AdvancedReviewPaper"
    });
    await writeFile(
      join(project.rootPath, "main.tex"),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "\\begin{abstract}",
        "We propose a fairness method.",
        "\\end{abstract}",
        "\\section{Introduction}",
        "This paper shows a novel fairness improvement for ranking systems.",
        "\\section{Related Work}",
        "Prior work studies ranking systems.",
        "\\section{Experiments}",
        "The experiments compare baselines on a benchmark.",
        "\\begin{table}",
        "\\caption{Main results}",
        "\\label{tab:results}",
        "\\end{table}",
        "\\end{document}"
      ].join("\n"),
      "utf8"
    );
    await mkdir(join(project.rootPath, "evidence"), { recursive: true });
    await writeFile(join(project.rootPath, "evidence", "runs.md"), "Baseline accuracy improved in run 4.", "utf8");
    const documentIndex = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: "main.tex"
    });

    const report = await runAdvancedReview({
      rootPath: project.rootPath,
      mainFile: "main.tex",
      documentIndex,
      reviewProfile: REVIEWER_PROFILE_BY_ID["cikm-sigir-kdd"]
    });

    expect(report.status).toBe("success");
    expect(report.profileName).toBe("CIKM / SIGIR / KDD");
    expect(report.checks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["abstract-introduction", "contribution-experiment", "related-work-gap"])
    );
    expect(report.claimEvidenceMap.length).toBeGreaterThan(0);
    expect(report.reviewerRisks.length).toBeGreaterThan(0);
    expect(report.revisionPlan.length).toBeGreaterThan(0);

    const exported = await exportAdvancedReviewReport({
      rootPath: project.rootPath,
      report
    });

    expect(exported.status).toBe("exported");
    expect(exported.filePath).toContain(".latexai/reports/submission-readiness-");
    await expect(readFile(exported.filePath ?? "", "utf8")).resolves.toContain("Claim-Evidence Map");
  });

  it("supports the Springer supervisor profile for venue-aware review", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "SpringerReviewPaper"
    });
    await writeFile(
      join(project.rootPath, "main.tex"),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "\\begin{abstract}",
        "We propose a method.",
        "\\end{abstract}",
        "\\section{Introduction}",
        "This paper shows a novel method for private analytics.",
        "\\section{Related Work}",
        "Prior work studies private analytics, but the proceedings gap remains unclear.",
        "\\section{Experiments}",
        "The experiments compare baselines on a benchmark.",
        "\\end{document}"
      ].join("\n"),
      "utf8"
    );
    const documentIndex = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: "main.tex"
    });

    const report = await runAdvancedReview({
      rootPath: project.rootPath,
      mainFile: "main.tex",
      documentIndex,
      reviewProfile: REVIEWER_PROFILE_BY_ID.springer
    });

    expect(report.status).toBe("success");
    expect(report.profileName).toBe("Springer / LNCS");
    expect(report.readinessScore.venueReadiness).toBeGreaterThanOrEqual(0);
    expect(report.reviewerRisks.length).toBeGreaterThan(0);
  });

  it("flags venue-specific citation and LaTeX style mismatches", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "IEEEStyleMismatch"
    });
    await writeFile(
      join(project.rootPath, "main.tex"),
      [
        "\\documentclass{article}",
        "\\begin{document}",
        "\\begin{abstract}",
        "We evaluate a private analytics system.",
        "\\end{abstract}",
        "\\section{Introduction}",
        "This paper shows a system improvement for private analytics~\\cite{smith2024}.",
        "\\section{Experiments}",
        "The experiments compare baselines on a benchmark.",
        "\\bibliographystyle{plain}",
        "\\bibliography{references}",
        "\\end{document}"
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      join(project.rootPath, "references.bib"),
      "@article{smith2024,title={Private Analytics},author={Smith, A.},year={2024}}\n",
      "utf8"
    );
    const documentIndex = await reindexDocument({
      rootPath: project.rootPath,
      mainFile: "main.tex"
    });

    const report = await runAdvancedReview({
      rootPath: project.rootPath,
      mainFile: "main.tex",
      documentIndex,
      reviewProfile: REVIEWER_PROFILE_BY_ID["ieee-journal"]
    });

    expect(report.status).toBe("success");
    expect(report.checks.find((check) => check.id === "citation-style-compliance")).toMatchObject({
      status: "fail"
    });
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: "citation_style_compliance",
          message: expect.stringContaining("IEEE Journal review expects")
        })
      ])
    );
    expect(report.revisionPlan.some((item) => item.includes("official venue style"))).toBe(true);
  });
});
