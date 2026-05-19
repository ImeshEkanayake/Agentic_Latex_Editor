import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ProjectTemplateSummary } from "@shared/schemas/project";
import { TemplateDialog } from "./TemplateDialog";

const templates: ProjectTemplateSummary[] = [
  {
    id: "article",
    name: "Article Draft",
    description: "General paper template.",
    category: "article",
    mainFile: "main.tex",
    fileCount: 7,
    tags: ["article"],
    supportsBibliography: true,
    evidenceFolder: true
  },
  {
    id: "core-icore2026-25",
    name: "CIKM: ACM International Conference on Information and Knowledge Management",
    description: "ICORE2026 A venue template.",
    category: "conference",
    mainFile: "main.tex",
    fileCount: 9,
    tags: ["core", "icore2026", "a"],
    supportsBibliography: true,
    evidenceFolder: true,
    rank: "A",
    venueAcronym: "CIKM",
    venueId: "25",
    venueTitle: "ACM International Conference on Information and Knowledge Management",
    officialTemplateSourceId: "acm-acmart-ctan",
    officialTemplateName: "ACM acmart Primary Article Template",
    officialTemplateStatus: "verified",
    officialTemplateUrl: "https://authors.acm.org/proceedings/production-information/preparing-your-article-with-latex",
    officialTemplateDownloadUrl: "https://mirrors.ctan.org/macros/latex/contrib/acmart.zip",
    officialTemplateRetrievedAt: "2026-05-18",
    officialTemplateAgeDays: 2,
    officialTemplateFreshness: "fresh",
    officialTemplateLicense: "LaTeX Project Public License",
    officialTemplateRedistribution: "allowed",
    officialTemplateCacheable: true
  },
  {
    id: "core-icore2026-1488",
    name: "ISS: ACM International Conference on Interactive Surfaces and Spaces",
    description: "ICORE2026 Journal Published venue template.",
    category: "journal",
    mainFile: "main.tex",
    fileCount: 9,
    tags: ["core", "icore2026", "journal"],
    supportsBibliography: true,
    evidenceFolder: true,
    rank: "Journal Published",
    venueAcronym: "ISS",
    venueId: "1488",
    venueTitle: "ACM International Conference on Interactive Surfaces and Spaces"
  },
  {
    id: "core-icore2026-604",
    name: "CVPR: IEEE Conference on Computer Vision and Pattern Recognition",
    description: "ICORE2026 A* venue template.",
    category: "conference",
    mainFile: "main.tex",
    fileCount: 9,
    tags: ["core", "icore2026", "a*"],
    supportsBibliography: true,
    evidenceFolder: true,
    rank: "A*",
    venueAcronym: "CVPR",
    venueId: "604",
    venueTitle: "IEEE Conference on Computer Vision and Pattern Recognition",
    officialTemplateSourceId: "cvpr-2026-author-kit",
    officialTemplateName: "CVPR 2026 Submission Template",
    officialTemplateStatus: "verified",
    officialTemplateUrl: "https://cvpr.thecvf.com/Conferences/2026/AuthorGuidelines",
    officialTemplateDownloadUrl: "https://github.com/cvpr-org/author-kit/archive/refs/heads/main.zip",
    officialTemplateRetrievedAt: "2026-05-18",
    officialTemplateLicense: "See source package",
    officialTemplateRedistribution: "unknown",
    officialTemplateCacheable: true
  },
  {
    id: "core-icore2026-1629",
    name: "AAAI: National Conference of the American Association for Artificial Intelligence",
    description: "ICORE2026 A* venue template.",
    category: "conference",
    mainFile: "main.tex",
    fileCount: 9,
    tags: ["core", "icore2026", "a*"],
    supportsBibliography: true,
    evidenceFolder: true,
    rank: "A*",
    venueAcronym: "AAAI",
    venueId: "1629",
    venueTitle: "National Conference of the American Association for Artificial Intelligence",
    officialTemplateSourceId: "aaai-2026-overleaf-official",
    officialTemplateName: "AAAI 2026 Press Formatting Instructions",
    officialTemplateStatus: "needs_review",
    officialTemplateUrl: "https://aaai.org/authorkit26/",
    officialTemplateRetrievedAt: "2026-05-18",
    officialTemplateLicense: "Creative Commons CC BY 4.0 on Overleaf listing",
    officialTemplateRedistribution: "unknown",
    officialTemplateCacheable: false
  },
  {
    id: "core-icore2026-1121",
    name: "ICML: International Conference on Machine Learning",
    description: "ICORE2026 A* venue template.",
    category: "conference",
    mainFile: "main.tex",
    fileCount: 9,
    tags: ["core", "icore2026", "a*"],
    supportsBibliography: true,
    evidenceFolder: true,
    rank: "A*",
    venueAcronym: "ICML",
    venueId: "1121",
    venueTitle: "International Conference on Machine Learning",
    officialTemplateSourceId: "icml-2026-styles",
    officialTemplateName: "ICML 2026 Style Files",
    officialTemplateStatus: "verified",
    officialTemplateUrl: "https://icml.cc/",
    officialTemplateDownloadUrl: "https://media.icml.cc/Conferences/ICML2026/Styles/icml2026.zip",
    officialTemplateRetrievedAt: "2026-05-18",
    officialTemplateLicense: "See source package",
    officialTemplateRedistribution: "unknown",
    officialTemplateCacheable: true
  }
];

describe("TemplateDialog", () => {
  it("filters a large venue catalog by search text and category", () => {
    const createTemplate = vi.fn();

    render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={createTemplate}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[
          {
            sourceId: "acm-acmart-ctan",
            status: "cached",
            cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip",
            bytes: 128
          }
        ]}
        templates={templates}
      />
    );

    expect(screen.getByText("Showing 6 of 6 matching templates")).toBeInTheDocument();
    expect(screen.getByText("1 cached")).toBeInTheDocument();
    expect(screen.getByText("0 stale")).toBeInTheDocument();
    expect(screen.getByText("2 need cache")).toBeInTheDocument();
    expect(screen.getByText("1 source-only")).toBeInTheDocument();
    expect(screen.getByText("2 without verified source")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All, 6 templates" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Article, 1 templates" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Conference, 4 templates" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Journal, 1 templates" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thesis, 0 templates" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search templates"), {
      target: { value: "CIKM" }
    });

    expect(screen.getByText("Showing 1 of 1 matching templates from 6 total")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Preview CIKM:/u })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create CIKM:/u })).toBeInTheDocument();
    expect(screen.getAllByText("Cached offline").length).toBeGreaterThan(1);

    fireEvent.click(screen.getByRole("button", { name: "Journal, 1 templates" }));

    expect(screen.getByText("Showing 0 of 0 matching templates from 6 total")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Journal, 1 templates" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.change(screen.getByLabelText("Search templates"), {
      target: { value: "journal" }
    });

    fireEvent.click(screen.getByRole("button", { name: /Create ISS:/u }));
    expect(createTemplate).toHaveBeenCalledWith("core-icore2026-1488");
  });

  it("previews template metadata and starter source before creation", () => {
    const createTemplate = vi.fn();

    render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={createTemplate}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={[
          {
            ...templates[0]!,
            previewSource: "\\documentclass{article}\n\\begin{document}\nArticle preview.\n\\end{document}\n"
          },
          {
            ...templates[1]!,
            previewSource: "\\documentclass{acmart}\n\\begin{document}\nCIKM preview.\n\\end{document}\n"
          }
        ]}
      />
    );

    expect(screen.getByLabelText("main.tex preview")).toHaveTextContent("Article preview.");
    fireEvent.click(screen.getByRole("button", { name: /Preview CIKM:/u }));
    expect(screen.getByLabelText("main.tex preview")).toHaveTextContent("CIKM preview.");
    expect(screen.getByText("fresh · 2 days old")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create from preview" }));
    expect(createTemplate).toHaveBeenCalledWith("core-icore2026-25");
  });

  it("filters templates by offline readiness", () => {
    render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[
          {
            sourceId: "acm-acmart-ctan",
            status: "cached",
            cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip",
            bytes: 128
          },
          {
            sourceId: "cvpr-2026-author-kit",
            status: "stale",
            cachePath: "template-cache/official/cvpr-2026-author-kit/cvpr-2026-author-kit.zip",
            bytes: 128,
            sha256: "b".repeat(64),
            expectedSha256: "a".repeat(64),
            reason: "Cached package SHA-256 does not match cache-index.json."
          },
          {
            sourceId: "icml-2026-styles",
            status: "missing",
            cachePath: "template-cache/official/icml-2026-styles/icml-2026-styles.zip"
          },
          {
            sourceId: "aaai-2026-overleaf-official",
            status: "not_cacheable",
            reason: "No direct public package URL is available."
          }
        ]}
        templates={templates}
      />
    );

    fireEvent.change(screen.getByLabelText("Offline status"), {
      target: { value: "cached" }
    });
    expect(screen.getByText("Showing 1 of 1 matching templates from 6 total")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create CIKM:/u })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Offline status"), {
      target: { value: "stale" }
    });
    expect(screen.getByRole("button", { name: /Create CVPR:/u })).toBeInTheDocument();
    expect(screen.getAllByText("Cache stale").length).toBeGreaterThan(1);

    fireEvent.change(screen.getByLabelText("Offline status"), {
      target: { value: "missing" }
    });
    expect(screen.getByRole("button", { name: /Create ICML:/u })).toBeInTheDocument();
    expect(screen.getAllByText("Cache needed").length).toBeGreaterThan(1);

    fireEvent.change(screen.getByLabelText("Offline status"), {
      target: { value: "source-only" }
    });
    expect(screen.getByRole("button", { name: /Create AAAI:/u })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Offline status"), {
      target: { value: "none" }
    });
    expect(screen.getByText("Showing 2 of 2 matching templates from 6 total")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create Article Draft" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create ISS:/u })).toBeInTheDocument();
  });

  it("exposes a cache-status refresh action", () => {
    const refreshCache = vi.fn();

    const { rerender } = render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={refreshCache}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh template cache status" }));
    expect(refreshCache).toHaveBeenCalledTimes(1);

    rerender(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={refreshCache}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    expect(screen.getByRole("button", { name: "Refresh template cache status" })).toBeDisabled();
    expect(screen.getByText("Checking")).toBeInTheDocument();
  });

  it("exposes an offline template download action and completion notice", () => {
    const cacheTemplates = vi.fn();

    const { rerender } = render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={cacheTemplates}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Download official template cache" }));
    expect(cacheTemplates).toHaveBeenCalledTimes(1);

    rerender(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice="Template cache updated: 1 cached, 0 skipped, 0 failed."
        onCacheTemplates={cacheTemplates}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    expect(screen.getByRole("button", { name: "Download official template cache" })).toBeDisabled();
    expect(screen.getByText("Caching")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Template cache updated: 1 cached, 0 skipped, 0 failed.");
  });

  it("exposes a custom ZIP import action with busy-state protection", () => {
    const importTemplateZip = vi.fn();

    const { rerender } = render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={importTemplateZip}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Import LaTeX template ZIP" }));
    expect(importTemplateZip).toHaveBeenCalledTimes(1);

    rerender(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={vi.fn()}
        onImportTemplateZip={importTemplateZip}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    expect(screen.getByRole("button", { name: "Import LaTeX template ZIP" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Refresh template cache status" })).toBeDisabled();
    expect(screen.getByText("Importing")).toBeInTheDocument();
  });

  it("exposes a GitHub template import action with busy-state protection", () => {
    const importTemplateFromGitHub = vi.fn();

    const { rerender } = render(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate={false}
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={importTemplateFromGitHub}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Import GitHub template" }));
    expect(importTemplateFromGitHub).toHaveBeenCalledTimes(1);

    rerender(
      <TemplateDialog
        error={null}
        isBusy={false}
        isCachingTemplates={false}
        isImportingGitHubTemplate
        isImportingTemplate={false}
        isRefreshingCache={false}
        notice={null}
        onCacheTemplates={vi.fn()}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onImportTemplateFromGitHub={importTemplateFromGitHub}
        onImportTemplateZip={vi.fn()}
        onRefreshCache={vi.fn()}
        templateCacheEntries={[]}
        templates={templates}
      />
    );

    expect(screen.getByRole("button", { name: "Import GitHub template" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Import LaTeX template ZIP" })).toBeDisabled();
    expect(screen.queryByText("GitHub")).not.toBeInTheDocument();
    expect(screen.getByText("Importing")).toBeInTheDocument();
  });
});
