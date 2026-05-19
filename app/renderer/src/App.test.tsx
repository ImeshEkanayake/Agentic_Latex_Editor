import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectTemplateSummary, ProjectWorkspace } from "@shared/schemas/project";
import { App } from "./App";

const openedHash = "a".repeat(64);
const savedHash = "b".repeat(64);

const templates: ProjectTemplateSummary[] = [
  {
    id: "article",
    name: "Article Draft",
    description: "General academic article with abstract, sections, references, and evidence notes.",
    category: "article",
    mainFile: "main.tex",
    fileCount: 7,
    tags: ["paper"],
    supportsBibliography: true,
    evidenceFolder: true
  },
  {
    id: "conference-paper",
    name: "Conference Paper",
    description: "Two-column conference skeleton with contribution and experiment sections.",
    category: "conference",
    mainFile: "main.tex",
    fileCount: 9,
    tags: ["conference"],
    supportsBibliography: true,
    evidenceFolder: true
  },
  {
    id: "thesis",
    name: "Thesis Skeleton",
    description: "Chapter-based thesis draft with bibliography and appendix.",
    category: "thesis",
    mainFile: "main.tex",
    fileCount: 11,
    tags: ["thesis"],
    supportsBibliography: true,
    evidenceFolder: true
  }
];

const cacheableTemplate: ProjectTemplateSummary = {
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
  officialTemplateLicense: "LaTeX Project Public License",
  officialTemplateRedistribution: "allowed",
  officialTemplateCacheable: true
};

const project: ProjectWorkspace = {
  id: "project-1",
  name: "Paper",
  rootPath: "/tmp/paper",
  mainFile: "main.tex",
  settings: {
    projectName: "Paper",
    mainFile: "main.tex",
    compiler: "latexmk",
    engine: "pdflatex",
    bibEngine: "bibtex",
    reviewProfile: "generic-academic-paper",
    aiProvider: "ollama",
    model: "llama3.1",
    reviewMode: "checkpoint",
    autoReview: true,
    gitEnabled: false
  },
  fileTree: [
    {
      id: "main.tex",
      name: "main.tex",
      path: "main.tex",
      kind: "file"
    }
  ]
};

async function createArticleProjectFromDialog(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: "Create project" }));
  fireEvent.click(await screen.findByRole("button", { name: "Create Article Draft" }));
}

describe("App", () => {
  beforeEach(() => {
    window.latexai = {
      advancedReview: {
        export: vi.fn(),
        run: vi.fn()
      },
      authorship: {
        exportReport: vi.fn().mockResolvedValue({
          content: "# ScholarTeX Authorship and Manuscript Integrity Report\n",
          filePath: "/tmp/paper/.latexai/authorship/authorship-report.md",
          message: "Exported authorship report to .latexai/authorship/authorship-report.md.",
          report: {
            rootPath: project.rootPath,
            generatedAt: "2026-05-19T00:00:00.000Z",
            auditEventCount: 0,
            firstEventAt: null,
            lastEventAt: null,
            typedCharacters: 0,
            pastedCharacters: 0,
            bulkInsertedCharacters: 0,
            deletedCharacters: 0,
            aiInsertedCharacters: 0,
            fileSummaries: [],
            authorshipAssessment: "insufficient_audit_trail",
            statement: "The project does not yet contain enough local audit data to support an authorship statement.",
            limitations: []
          },
          status: "exported"
        }),
        recordEvent: vi.fn().mockResolvedValue({
          status: "recorded",
          message: "Recorded audit event.",
          event: {
            id: "audit-1",
            rootPath: project.rootPath,
            filePath: project.mainFile,
            eventType: "typing",
            insertedTextLength: 1,
            removedTextLength: 0,
            contentHash: "hash",
            occurredAt: "2026-05-19T00:00:00.000Z"
          }
        }),
        report: vi.fn().mockResolvedValue({
          rootPath: project.rootPath,
          generatedAt: "2026-05-19T00:00:00.000Z",
          auditEventCount: 0,
          firstEventAt: null,
          lastEventAt: null,
          typedCharacters: 0,
          pastedCharacters: 0,
          bulkInsertedCharacters: 0,
          deletedCharacters: 0,
          aiInsertedCharacters: 0,
          fileSummaries: [],
          authorshipAssessment: "insufficient_audit_trail",
          statement: "The project does not yet contain enough local audit data to support an authorship statement.",
          limitations: []
        })
      },
      compile: {
        checkLatexmk: vi.fn().mockResolvedValue({
          available: true,
          version: "Latexmk, John Collins, 4.87",
          message: null
        }),
        project: vi.fn()
      },
      documents: {
        reindex: vi.fn()
      },
      git: {
        branch: vi.fn(),
        commit: vi.fn(),
        diff: vi.fn(),
        init: vi.fn(),
        pull: vi.fn(),
        push: vi.fn(),
        restore: vi.fn(),
        setRemote: vi.fn(),
        status: vi.fn().mockResolvedValue({
          rootPath: project.rootPath,
          isGitAvailable: true,
          isRepository: false,
          branch: null,
          ahead: 0,
          behind: 0,
          hasConflicts: false,
          files: [],
          remotes: [],
          history: [],
          message: "Project is not a Git repository yet."
        })
      },
      knowledge: {
        reindex: vi.fn(),
        retrieve: vi.fn()
      },
	      pdf: {
	        readPreview: vi.fn()
	      },
	      privacy: {
	        clearLocalData: vi.fn(),
	        exportLocalDataManifest: vi.fn(),
	        localDataStatus: vi.fn().mockResolvedValue({
	          artifacts: [
	            {
	              byteSize: 128,
	              canClear: false,
	              exists: true,
	              fileCount: 1,
	              kind: "settings",
	              label: "Project settings",
	              path: ".latexai/settings.json"
	            }
	          ],
	          checkedAt: "2026-05-19T00:00:00.000Z",
	          privacyNotes: ["ScholarTeX stores project-local metadata under .latexai/."],
	          rootPath: project.rootPath,
	          totalBytes: 128
	        })
	      },
	      projects: {
        createFromDialog: vi.fn().mockResolvedValue({ cancelled: true, project: null }),
        createEntry: vi.fn(),
        deleteEntry: vi.fn(),
        importTemplateFromGitHub: vi.fn().mockResolvedValue({ cancelled: true, project: null }),
        importTemplateZipFromDialog: vi.fn().mockResolvedValue({ cancelled: true, project: null }),
        listTemplateCacheStatus: vi.fn().mockResolvedValue({
          cacheRoot: "/tmp/template-cache/official",
          indexPath: "/tmp/template-cache/official/cache-index.json",
          entries: [
            {
              sourceId: "acm-acmart-ctan",
              status: "cached",
              cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip",
              bytes: 128
            }
          ]
        }),
        listTemplates: vi.fn().mockResolvedValue(templates),
        openFromDialog: vi.fn().mockResolvedValue({ cancelled: true, project: null }),
        readFile: vi.fn(),
        refreshTemplateCache: vi.fn().mockResolvedValue({
          generatedAt: "2026-05-19T00:00:00.000Z",
          cacheRoot: "/tmp/template-cache/official",
          indexPath: "/tmp/template-cache/official/cache-index.json",
          cachedCount: 0,
          skippedCount: 0,
          failedCount: 0,
          results: [],
          cacheStatus: {
            cacheRoot: "/tmp/template-cache/official",
            indexPath: "/tmp/template-cache/official/cache-index.json",
            entries: []
          }
        }),
        renameEntry: vi.fn(),
        saveAsTemplate: vi.fn().mockResolvedValue({
          ...templates[0]!,
          id: "user-paper-template",
          name: "Paper Template",
          description: "Saved paper template."
        }),
        saveFile: vi.fn()
      },
	      supervisor: {
	        applyEdit: vi.fn(),
	        checkOllama: vi.fn(),
	        review: vi.fn()
	      },
	      sync: {
	        status: vi.fn().mockResolvedValue({
	          checkedAt: "2026-05-19T00:00:00.000Z",
	          externalChanges: [],
	          gitBacked: false,
	          guidance: ["This project is local-only. Initialize Git before sharing it with collaborators."],
	          isSyncedFolder: false,
	          lock: {
	            message: "This window owns the active project lock.",
	            ownerId: "test-window",
	            status: "owned",
	            updatedAt: "2026-05-19T00:00:00.000Z"
	          },
	          provider: "local",
	          recoverySnapshots: [],
	          rootPath: project.rootPath
	        })
	      },
	      system: {
        getAppInfo: vi.fn().mockResolvedValue({
          name: "ScholarTeX",
          version: "0.1.0",
          platform: "darwin",
          arch: "arm64",
          electron: "39.0.0",
          node: "25.0.0",
          chrome: "140.0.0"
        }),
        getRuntimeSettings: vi.fn().mockResolvedValue({
          latexmkCommand: "latexmk",
          ollamaBaseUrl: "http://127.0.0.1:11434",
          ollamaModel: "llama3.1:8b",
          agentBackend: "native_ollama",
          agentBridgeCommand: "ollama",
          agentRunTimeoutMs: 60_000
        }),
        healthCheck: vi.fn().mockResolvedValue({
          checkedAt: new Date().toISOString(),
          services: [
            {
              id: "typed-ipc",
              label: "Typed IPC bridge",
              status: "ready"
            }
          ]
        }),
        saveRuntimeSettings: vi.fn().mockResolvedValue({
          latexmkCommand: "/Library/TeX/texbin/latexmk",
          ollamaBaseUrl: "http://localhost:11434",
          ollamaModel: "mistral:7b",
          agentBackend: "native_ollama",
          agentBridgeCommand: "ollama",
          agentRunTimeoutMs: 60_000
        })
      }
    };
  });

  it("renders the production workbench shell", async () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "ScholarTeX" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compile project" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "LaTeX source editor" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Project files" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Supervisor feedback" })).toBeInTheDocument();
    expect(screen.getByText("No project open")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("1/1 services ready")).toBeInTheDocument();
    });
  });

  it("opens and saves runtime settings from the toolbar", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("1/1 services ready")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.change(screen.getByLabelText("latexmk command"), {
      target: { value: "/Library/TeX/texbin/latexmk" }
    });
    fireEvent.change(screen.getByLabelText("Ollama URL"), {
      target: { value: "http://localhost:11434" }
    });
    fireEvent.change(screen.getByLabelText("Ollama model"), {
      target: { value: "mistral:7b" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Settings" }));

    await waitFor(() => {
      expect(window.latexai?.system.saveRuntimeSettings).toHaveBeenCalledWith({
        latexmkCommand: "/Library/TeX/texbin/latexmk",
        ollamaBaseUrl: "http://localhost:11434",
        ollamaModel: "mistral:7b",
        agentBackend: "native_ollama",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 60_000
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Runtime Settings" })).not.toBeInTheDocument();
    });
  });

  it("creates a project from the selected template", async () => {
    const conferenceProject: ProjectWorkspace = {
      ...project,
      name: "Conference Paper",
      settings: {
        ...project.settings,
        projectName: "Conference Paper",
        templateId: "conference-paper"
      }
    };
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project: conferenceProject
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nConference draft.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    expect(await screen.findByRole("dialog", { name: "New Project" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create Conference Paper" }));

    await waitFor(() => {
      expect(window.latexai?.projects.createFromDialog).toHaveBeenCalledWith({
        templateId: "conference-paper"
      });
    });
    expect(await screen.findByRole("textbox", { name: "main.tex source" })).toHaveValue(
      "\\section{Intro}\nConference draft."
    );
    expect(screen.queryByRole("dialog", { name: "New Project" })).not.toBeInTheDocument();
  });

  it("keeps templates usable when offline cache status cannot be read", async () => {
    window.latexai!.projects.listTemplateCacheStatus = vi.fn().mockRejectedValue(new Error("cache index is invalid"));

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("Templates loaded, but offline cache status is unavailable.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create Article Draft" })).toBeInTheDocument();
  });

  it("refreshes template cache status from the template dialog", async () => {
    window.latexai!.projects.listTemplates = vi.fn().mockResolvedValue([...templates, cacheableTemplate]);
    window.latexai!.projects.listTemplateCacheStatus = vi
      .fn()
      .mockResolvedValueOnce({
        cacheRoot: "/tmp/template-cache/official",
        indexPath: "/tmp/template-cache/official/cache-index.json",
        entries: [
          {
            sourceId: "acm-acmart-ctan",
            status: "missing",
            cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip"
          }
        ]
      })
      .mockResolvedValueOnce({
        cacheRoot: "/tmp/template-cache/official",
        indexPath: "/tmp/template-cache/official/cache-index.json",
        entries: [
          {
            sourceId: "acm-acmart-ctan",
            status: "missing",
            cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip"
          }
        ]
      })
      .mockResolvedValueOnce({
        cacheRoot: "/tmp/template-cache/official",
        indexPath: "/tmp/template-cache/official/cache-index.json",
        entries: [
          {
            sourceId: "acm-acmart-ctan",
            status: "cached",
            cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip",
            bytes: 128
          }
        ]
      });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByRole("button", { name: /Create CIKM:/u })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText("Cache needed").length).toBeGreaterThan(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Refresh template cache status" }));

    await waitFor(() => {
      expect(screen.getAllByText("Cached offline").length).toBeGreaterThan(1);
    });
    expect(window.latexai?.projects.listTemplateCacheStatus).toHaveBeenCalledTimes(3);
  });

  it("downloads the official template cache from the template dialog", async () => {
    window.latexai!.projects.listTemplates = vi.fn().mockResolvedValue([...templates, cacheableTemplate]);
    window.latexai!.projects.listTemplateCacheStatus = vi.fn().mockResolvedValue({
      cacheRoot: "/tmp/template-cache/official",
      indexPath: "/tmp/template-cache/official/cache-index.json",
      entries: [
        {
          sourceId: "acm-acmart-ctan",
          status: "missing",
          cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip"
        }
      ]
    });
    window.latexai!.projects.refreshTemplateCache = vi.fn().mockResolvedValue({
      generatedAt: "2026-05-19T00:00:00.000Z",
      cacheRoot: "/tmp/template-cache/official",
      indexPath: "/tmp/template-cache/official/cache-index.json",
      cachedCount: 1,
      skippedCount: 0,
      failedCount: 0,
      results: [
        {
          sourceId: "acm-acmart-ctan",
          status: "cached",
          bytes: 128,
          sha256: "a".repeat(64),
          cachePath: "acm-acmart-ctan/acm-acmart-ctan.zip",
          officialPageUrl: "https://authors.acm.org/proceedings/production-information/preparing-your-article-with-latex",
          downloadUrl: "https://mirrors.ctan.org/macros/latex/contrib/acmart.zip",
          finalUrl: "https://mirrors.ctan.org/macros/latex/contrib/acmart.zip",
          retrievedAt: "2026-05-19T00:00:00.000Z"
        }
      ],
      cacheStatus: {
        cacheRoot: "/tmp/template-cache/official",
        indexPath: "/tmp/template-cache/official/cache-index.json",
        entries: [
          {
            sourceId: "acm-acmart-ctan",
            status: "cached",
            cachePath: "template-cache/official/acm-acmart-ctan/acm-acmart-ctan.zip",
            bytes: 128,
            sha256: "a".repeat(64),
            retrievedAt: "2026-05-19T00:00:00.000Z"
          }
        ]
      }
    });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    expect(await screen.findByRole("button", { name: /Create CIKM:/u })).toBeInTheDocument();
    expect(screen.getAllByText("Cache needed").length).toBeGreaterThan(1);

    fireEvent.click(screen.getByRole("button", { name: "Download official template cache" }));

    await waitFor(() => {
      expect(window.latexai?.projects.refreshTemplateCache).toHaveBeenCalledWith({});
    });
    expect(screen.getByRole("status")).toHaveTextContent("Template cache updated: 1 cached, 0 skipped, 0 failed.");
    expect(screen.getAllByText("Cached offline").length).toBeGreaterThan(1);
  });

  it("imports a custom LaTeX template ZIP from the template dialog", async () => {
    const importedProject: ProjectWorkspace = {
      ...project,
      name: "Imported Template",
      rootPath: "/tmp/imported-template",
      settings: {
        ...project.settings,
        projectName: "Imported Template",
        mainFile: "paper.tex"
      },
      mainFile: "paper.tex",
      fileTree: [
        {
          id: "paper.tex",
          name: "paper.tex",
          path: "paper.tex",
          kind: "file"
        }
      ]
    };
    window.latexai!.projects.importTemplateZipFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project: importedProject
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: importedProject.rootPath,
      filePath: "paper.tex",
      content: "\\documentclass{article}\n\\begin{document}\nImported.\n\\end{document}\n",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    expect(await screen.findByRole("dialog", { name: "New Project" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Import LaTeX template ZIP" }));

    await waitFor(() => {
      expect(window.latexai?.projects.importTemplateZipFromDialog).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole("textbox", { name: "paper.tex source" })).toHaveValue(
      "\\documentclass{article}\n\\begin{document}\nImported.\n\\end{document}\n"
    );
    expect(screen.queryByRole("dialog", { name: "New Project" })).not.toBeInTheDocument();
  });

  it("imports a GitHub LaTeX template from the template dialog", async () => {
    const importedProject: ProjectWorkspace = {
      ...project,
      name: "latex-template",
      rootPath: "/tmp/latex-template",
      settings: {
        ...project.settings,
        projectName: "latex-template",
        mainFile: "main.tex"
      },
      mainFile: "main.tex"
    };
    const promptSpy = vi.spyOn(window, "prompt").mockReturnValue("https://github.com/example/latex-template");
    window.latexai!.projects.importTemplateFromGitHub = vi.fn().mockResolvedValue({
      cancelled: false,
      project: importedProject
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: importedProject.rootPath,
      filePath: "main.tex",
      content: "\\documentclass{article}\n\\begin{document}\nGitHub.\n\\end{document}\n",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    expect(await screen.findByRole("dialog", { name: "New Project" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Import GitHub template" }));

    await waitFor(() => {
      expect(window.latexai?.projects.importTemplateFromGitHub).toHaveBeenCalledWith({
        url: "https://github.com/example/latex-template"
      });
    });
    expect(await screen.findByRole("textbox", { name: "main.tex source" })).toHaveValue(
      "\\documentclass{article}\n\\begin{document}\nGitHub.\n\\end{document}\n"
    );
    expect(screen.queryByRole("dialog", { name: "New Project" })).not.toBeInTheDocument();
    promptSpy.mockRestore();
  });

  it("saves edited files with the hash from the opened disk copy", async () => {
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });
    window.latexai!.projects.saveFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nEdited.",
      contentHash: savedHash,
      savedAt: new Date().toISOString()
    });

    render(<App />);

    await createArticleProjectFromDialog();
    const editor = await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.change(editor, {
      target: { value: "\\section{Intro}\nEdited." }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save file" }));

    await waitFor(() => {
      expect(window.latexai?.projects.saveFile).toHaveBeenCalledWith({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nEdited.",
        expectedContentHash: openedHash
      });
    });
  });

  it("saves the open project as a reusable template", async () => {
    const promptSpy = vi
      .spyOn(window, "prompt")
      .mockReturnValueOnce("Paper Template")
      .mockReturnValueOnce("Saved paper template.");
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });
    window.latexai!.projects.listTemplates = vi.fn().mockResolvedValue([
      ...templates,
      {
        ...templates[0]!,
        id: "user-paper-template",
        name: "Paper Template",
        description: "Saved paper template."
      }
    ]);

    render(<App />);

    await createArticleProjectFromDialog();
    await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.click(screen.getByRole("button", { name: "Save project as template" }));

    await waitFor(() => {
      expect(window.latexai?.projects.saveAsTemplate).toHaveBeenCalledWith({
        rootPath: project.rootPath,
        name: "Paper Template",
        description: "Saved paper template."
      });
    });
    expect(await screen.findByText('Saved "Paper Template" as a reusable template.')).toBeInTheDocument();
    promptSpy.mockRestore();
  });

  it("reloads the disk copy after a stale-save conflict", async () => {
    const diskHash = "c".repeat(64);
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi
      .fn()
      .mockResolvedValueOnce({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nOriginal.",
        contentHash: openedHash,
        savedAt: new Date().toISOString()
      })
      .mockResolvedValueOnce({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nExternal edit.",
        contentHash: diskHash,
        savedAt: new Date().toISOString()
      })
      .mockResolvedValueOnce({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nExternal edit.",
        contentHash: diskHash,
        savedAt: new Date().toISOString()
      });
    window.latexai!.projects.saveFile = vi.fn().mockRejectedValueOnce(
      new Error("File changed on disk since it was opened. Reload the file before saving to avoid overwriting external changes.")
    );

    render(<App />);

    await createArticleProjectFromDialog();
    const editor = await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.change(editor, {
      target: { value: "\\section{Intro}\nEditor edit." }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save file" }));

    expect(await screen.findByText(/Save conflict: main.tex/)).toBeInTheDocument();
    expect(screen.getByLabelText("Save conflict line comparison")).toHaveTextContent("Disk 2");
    expect(screen.getByLabelText("Save conflict line comparison")).toHaveTextContent("External edit.");
    expect(screen.getByLabelText("Save conflict line comparison")).toHaveTextContent("Editor 2");
    expect(screen.getByLabelText("Save conflict line comparison")).toHaveTextContent("Editor edit.");

    fireEvent.click(screen.getByRole("button", { name: "Reload Disk" }));

    await waitFor(() => {
      expect(screen.getByRole("textbox", { name: "main.tex source" })).toHaveValue(
        "\\section{Intro}\nExternal edit."
      );
    });
    expect(screen.queryByText(/Save conflict: main.tex/)).not.toBeInTheDocument();
  });

  it("can explicitly overwrite the disk copy after a stale-save conflict", async () => {
    const diskHash = "c".repeat(64);
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi
      .fn()
      .mockResolvedValueOnce({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nOriginal.",
        contentHash: openedHash,
        savedAt: new Date().toISOString()
      })
      .mockResolvedValueOnce({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nExternal edit.",
        contentHash: diskHash,
        savedAt: new Date().toISOString()
      });
    window.latexai!.projects.saveFile = vi
      .fn()
      .mockRejectedValueOnce(
        new Error("File changed on disk since it was opened. Reload the file before saving to avoid overwriting external changes.")
      )
      .mockResolvedValueOnce({
        rootPath: project.rootPath,
        filePath: "main.tex",
        content: "\\section{Intro}\nEditor edit.",
        contentHash: savedHash,
        savedAt: new Date().toISOString()
      });

    render(<App />);

    await createArticleProjectFromDialog();
    const editor = await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.change(editor, {
      target: { value: "\\section{Intro}\nEditor edit." }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save file" }));

    expect(await screen.findByText(/Save conflict: main.tex/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Overwrite Disk" }));

    await waitFor(() => {
      expect(window.latexai?.projects.saveFile).toHaveBeenCalledTimes(2);
    });
    expect(window.latexai?.projects.saveFile).toHaveBeenLastCalledWith({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nEditor edit."
    });
    expect(screen.queryByText(/Save conflict: main.tex/)).not.toBeInTheDocument();
  });

  it("sends AI review with the selected editable reviewer profile", async () => {
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project: {
        ...project,
        settings: {
          ...project.settings,
          reviewProfile: "cikm-sigir-kdd"
        }
      }
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });
    window.latexai!.documents.reindex = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      mainFile: "main.tex",
      indexedAt: new Date().toISOString(),
      files: [],
      sections: [],
      citations: [],
      labels: [],
      references: [],
      figures: [],
      tables: [],
      equations: [],
      variables: [],
      diagnostics: []
    });
    window.latexai!.supervisor.review = vi.fn().mockResolvedValue({
      status: "success",
      createdAt: new Date().toISOString(),
      model: "llama3.1:8b",
      reviewProfile: {
        id: "acl",
        name: "ACL / EMNLP / NAACL",
        venueFamily: "Natural language processing conferences",
        paperType: "top_tier_conference",
        expectedStructure: ["Abstract"],
        reviewCriteria: ["Dataset clarity"],
        commonRejectionRisks: ["Dataset ambiguity"],
        evidenceExpectations: ["Tie claims to datasets"],
        writingStyle: ["Plain technical wording"],
        experimentDepth: ["Report baselines"],
        ethicsExpectations: ["Address data consent"],
        citationExpectations: ["Cite recent NLP papers"],
        limitationsExpectations: ["State language coverage"],
        formattingConstraints: ["Preserve examples"],
        checklist: ["Check dataset setup"]
      },
      summary: "Profile-aware review returned.",
      suggestedEdits: [],
      rawResponse: "{}"
    });

    render(<App />);

    await createArticleProjectFromDialog();
    await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.click(screen.getByRole("button", { name: "Open AI chat" }));

    expect(await screen.findByRole("combobox", { name: "Review profile" })).toHaveValue("cikm-sigir-kdd");
    fireEvent.change(screen.getByRole("combobox", { name: "Review profile" }), {
      target: { value: "acl" }
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Editable review checklist" }), {
      target: { value: "Check dataset setup\nCheck ethics section" }
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Message AI revision agent" }), {
      target: { value: "Review this section" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send chat message" }));

    await waitFor(() => {
      expect(window.latexai?.supervisor.review).toHaveBeenCalledWith(
        expect.objectContaining({
          activeFilePath: "main.tex",
          reviewProfile: expect.objectContaining({
            id: "acl",
            checklist: ["Check dataset setup", "Check ethics section"]
          }),
          userPrompt: "Review this section"
        })
      );
    });
  });

  it("marks pending supervisor suggestions in the source gutter until approval applies them", async () => {
    const indexedAt = new Date().toISOString();
    const suggestedEdit = {
      id: "edit-grammar",
      filePath: "main.tex",
      startLine: 2,
      endLine: 2,
      issueCategory: "grammar" as const,
      title: "Fix grammar",
      rationale: "The sentence has a mechanical grammar issue.",
      currentText: "The results is stable.",
      replacementText: "The results are stable.",
      confidence: "high" as const,
      requiresApproval: true as const
    };

    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nThe results is stable.",
      contentHash: openedHash,
      savedAt: indexedAt
    });
    window.latexai!.documents.reindex = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      mainFile: "main.tex",
      indexedAt,
      files: ["main.tex"],
      sections: [],
      citations: [],
      bibliographyEntries: [],
      labels: [],
      references: [],
      acronymDefinitions: [],
      acronymOccurrences: [],
      equations: [],
      figures: [],
      tables: [],
      variables: [],
      diagnostics: []
    });
    window.latexai!.supervisor.review = vi.fn().mockResolvedValue({
      status: "success",
      createdAt: indexedAt,
      model: "llama3.1:8b",
      summary: "A grammar issue needs approval before it changes the source.",
      suggestedEdits: [suggestedEdit],
      rawResponse: "{}"
    });
    window.latexai!.supervisor.applyEdit = vi.fn().mockResolvedValue({
      status: "applied",
      rootPath: project.rootPath,
      filePath: "main.tex",
      editId: "edit-grammar",
      appliedAt: indexedAt,
      content: "\\section{Intro}\nThe results are stable.",
      message: "Applied suggestion 'Fix grammar'."
    });

    render(<App />);

    await createArticleProjectFromDialog();
    await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.click(screen.getByRole("button", { name: "Open AI chat" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message AI revision agent" }), {
      target: { value: "Check grammar" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send chat message" }));

    expect(
      await screen.findByRole("button", {
        name: "Line 2: suggestion_grammar Fix grammar (high confidence)"
      })
    ).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Apply suggested edit Fix grammar" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: "Line 2: suggestion_grammar Fix grammar (high confidence)"
        })
      ).not.toBeInTheDocument();
    });
  });

  it("opens the Git panel and initializes project version control", async () => {
    const initializedStatus = {
      rootPath: project.rootPath,
      isGitAvailable: true,
      isRepository: true,
      branch: "main",
      ahead: 0,
      behind: 0,
      hasConflicts: false,
      files: [],
      remotes: [],
      history: [],
      message: null
    };
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });
    window.latexai!.git.init = vi.fn().mockResolvedValue({
      status: "success",
      message: "Initialized Git repository.",
      gitStatus: initializedStatus
    });

    render(<App />);

    await createArticleProjectFromDialog();
    await screen.findByRole("textbox", { name: "main.tex source" });
    fireEvent.click(screen.getByRole("button", { name: "Git status" }));

    expect(await screen.findByRole("button", { name: "Initialize Git" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Initialize Git" }));

    await waitFor(() => {
      expect(window.latexai?.git.init).toHaveBeenCalledWith({
        rootPath: project.rootPath
      });
    });
    expect(await screen.findByText("Initialized Git repository.")).toBeInTheDocument();
  });

  it("opens the sync panel and surfaces external changes and recovery snapshots", async () => {
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });
    window.latexai!.sync.status = vi.fn().mockResolvedValue({
      checkedAt: "2026-05-19T00:00:00.000Z",
      externalChanges: [
        {
          detectedAt: "2026-05-19T00:00:00.000Z",
          filePath: "main.tex",
          id: "active-file-change",
          kind: "active_file_modified",
          message: "main.tex changed on disk after it was opened.",
          severity: "danger",
          contentHash: "b".repeat(64)
        }
      ],
      gitBacked: true,
      guidance: ["This project appears to live in a synced folder. Let the sync client finish before compiling."],
      isSyncedFolder: true,
      lock: {
        message: "This window owns the active project lock.",
        ownerId: "test-window",
        status: "owned",
        updatedAt: "2026-05-19T00:00:00.000Z"
      },
      provider: "icloud",
      recoverySnapshots: [
        {
          createdAt: "2026-05-19T00:00:00.000Z",
          filePath: "main.tex",
          reason: "Unsaved editor content preserved after a stale save conflict.",
          snapshotPath: ".latexai/recovery/recovered-main.txt"
        }
      ],
      rootPath: project.rootPath
    });

    render(<App />);

    await createArticleProjectFromDialog();
    fireEvent.click(await screen.findByRole("button", { name: "Sync status" }));

    expect(await screen.findByRole("dialog", { name: "Sync" })).toBeInTheDocument();
    expect(screen.getByText("iCloud Drive")).toBeInTheDocument();
    expect(screen.getByText("main.tex changed on disk after it was opened.")).toBeInTheDocument();
    expect(screen.getByText(".latexai/recovery/recovered-main.txt")).toBeInTheDocument();
    expect(window.latexai?.sync.status).toHaveBeenCalledWith(
      expect.objectContaining({
        rootPath: project.rootPath,
        activeFilePath: "main.tex",
        expectedActiveFileHash: openedHash
      })
    );
  });

  it("opens privacy controls, exports a manifest, and clears generated caches", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const updatedStatus = {
      artifacts: [
        {
          byteSize: 128,
          canClear: false,
          exists: true,
          fileCount: 1,
          kind: "settings",
          label: "Project settings",
          path: ".latexai/settings.json"
        },
        {
          byteSize: 0,
          canClear: true,
          exists: false,
          fileCount: 0,
          kind: "review_cache",
          label: "Supervisor review cache",
          path: ".latexai/review-cache"
        }
      ],
      checkedAt: "2026-05-19T00:01:00.000Z",
      privacyNotes: ["Settings, exported reports, and Git review snapshots are preserved by cleanup actions."],
      rootPath: project.rootPath,
      totalBytes: 128
    };
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: new Date().toISOString()
    });
    window.latexai!.privacy.localDataStatus = vi.fn().mockResolvedValue({
      artifacts: [
        {
          byteSize: 256,
          canClear: false,
          exists: true,
          fileCount: 1,
          kind: "settings",
          label: "Project settings",
          path: ".latexai/settings.json"
        },
        {
          byteSize: 512,
          canClear: true,
          exists: true,
          fileCount: 2,
          kind: "review_cache",
          label: "Supervisor review cache",
          path: ".latexai/review-cache"
        }
      ],
      checkedAt: "2026-05-19T00:00:00.000Z",
      privacyNotes: ["ScholarTeX stores project-local metadata under .latexai/."],
      rootPath: project.rootPath,
      totalBytes: 768
    });
    window.latexai!.privacy.exportLocalDataManifest = vi.fn().mockResolvedValue({
      content: "{}",
      filePath: "/tmp/paper/.latexai/privacy/local-data-manifest.json",
      message: "Exported local data manifest to .latexai/privacy/local-data-manifest.json.",
      status: "exported"
    });
    window.latexai!.privacy.clearLocalData = vi.fn().mockResolvedValue({
      clearedKinds: ["document_index", "project_lock", "review_cache"],
      message: "Cleared 3 local data artifact group(s).",
      status: "cleared",
      updatedStatus
    });

    render(<App />);

    await createArticleProjectFromDialog();
    fireEvent.click(await screen.findByRole("button", { name: "Privacy controls" }));

    expect(await screen.findByRole("dialog", { name: "Privacy" })).toBeInTheDocument();
    expect(screen.getByText("Supervisor review cache")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Export Manifest" }));
    await waitFor(() => {
      expect(window.latexai?.privacy.exportLocalDataManifest).toHaveBeenCalledWith({
        rootPath: project.rootPath
      });
    });
    expect(await screen.findByText("Exported local data manifest to .latexai/privacy/local-data-manifest.json.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Authorship Report" }));
    await waitFor(() => {
      expect(window.latexai?.authorship.exportReport).toHaveBeenCalledWith({
        rootPath: project.rootPath
      });
    });
    expect(await screen.findByText(/Exported authorship report/u)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear Caches" }));
    await waitFor(() => {
      expect(window.latexai?.privacy.clearLocalData).toHaveBeenCalledWith({
        rootPath: project.rootPath,
        kinds: ["document_index", "project_lock", "review_cache"]
      });
    });
    expect(confirmSpy).toHaveBeenCalled();
    expect(await screen.findByText("Cleared 3 local data artifact group(s).")).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("runs and exports a full paper review report", async () => {
    const indexedAt = new Date().toISOString();
    const report = {
      status: "success",
      createdAt: indexedAt,
      rootPath: project.rootPath,
      profileName: "Generic Academic Paper",
      summary: "The paper needs stronger evidence links.",
      readinessScore: {
        overall: 72,
        flow: 80,
        evidence: 60,
        venueReadiness: 76
      },
      checks: [
        {
          id: "abstract-introduction",
          title: "Abstract-introduction alignment",
          status: "warning",
          summary: "Keyword overlap score is 18/100."
        }
      ],
      reviewerRisks: ["A reviewer may find the novelty unclear."],
      issues: [],
      claimEvidenceMap: [
        {
          id: "claim-1",
          claim: "This paper shows a strong improvement.",
          filePath: "main.tex",
          line: 8,
          status: "unsupported",
          evidence: []
        }
      ],
      revisionPlan: ["Add evidence near main.tex:8."],
      rewriteSuggestions: [],
      exportPath: null
    } as const;
    window.latexai!.projects.createFromDialog = vi.fn().mockResolvedValue({
      cancelled: false,
      project
    });
    window.latexai!.projects.readFile = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      filePath: "main.tex",
      content: "\\section{Intro}\nOriginal.",
      contentHash: openedHash,
      savedAt: indexedAt
    });
    window.latexai!.documents.reindex = vi.fn().mockResolvedValue({
      rootPath: project.rootPath,
      mainFile: "main.tex",
      indexedAt,
      files: ["main.tex"],
      sections: [],
      citations: [],
      bibliographyEntries: [],
      labels: [],
      references: [],
      acronymDefinitions: [],
      acronymOccurrences: [],
      equations: [],
      figures: [],
      tables: [],
      variables: [],
      diagnostics: []
    });
    window.latexai!.advancedReview.run = vi.fn().mockResolvedValue(report);
    window.latexai!.advancedReview.export = vi.fn().mockResolvedValue({
      status: "exported",
      filePath: "/tmp/paper/.latexai/reports/submission-readiness.md",
      content: "# report",
      message: "Exported submission readiness report."
    });

    render(<App />);

    await createArticleProjectFromDialog();
    fireEvent.click(screen.getByRole("button", { name: "Open AI chat" }));
    fireEvent.click(await screen.findByRole("button", { name: "Full Paper Review" }));

    await waitFor(() => {
      expect(window.latexai?.advancedReview.run).toHaveBeenCalledWith(
        expect.objectContaining({
          rootPath: project.rootPath,
          mainFile: "main.tex",
          documentIndex: expect.objectContaining({
            files: ["main.tex"]
          })
        })
      );
    });
    expect(await screen.findByText("72/100 readiness")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    await waitFor(() => {
      expect(window.latexai?.advancedReview.export).toHaveBeenCalledWith({
        rootPath: project.rootPath,
        report
      });
    });
    expect(await screen.findByText("Exported submission readiness report.")).toBeInTheDocument();
  });
});
