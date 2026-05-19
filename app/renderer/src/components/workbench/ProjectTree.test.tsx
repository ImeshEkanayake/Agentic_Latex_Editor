import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FileTreeNode, ProjectWorkspace } from "@shared/schemas/project";
import { ProjectTree } from "./ProjectTree";

const fileTree: FileTreeNode[] = [
  {
    id: "sections",
    name: "sections",
    path: "sections",
    kind: "directory",
    children: [
      {
        id: "sections/01_introduction.tex",
        name: "01_introduction.tex",
        path: "sections/01_introduction.tex",
        kind: "file"
      }
    ]
  },
  {
    id: "main.tex",
    name: "main.tex",
    path: "main.tex",
    kind: "file"
  }
];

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
  fileTree
};

function renderProjectTree(overrides: Partial<Parameters<typeof ProjectTree>[0]> = {}) {
  const props = {
    activeFilePath: "main.tex",
    documentSections: [],
    fileTree,
    onCreateDirectory: vi.fn(),
    onCreateFile: vi.fn(),
    onDeleteEntry: vi.fn(),
    onRenameEntry: vi.fn(),
    onSelectSection: vi.fn(),
    onSelectFile: vi.fn(),
    project,
    ...overrides
  };

  render(<ProjectTree {...props} />);
  return props;
}

describe("ProjectTree", () => {
  it("filters files by search text", () => {
    renderProjectTree();

    expect(screen.getByRole("button", { name: "main.tex" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "01_introduction.tex" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search files"), {
      target: { value: "intro" }
    });

    expect(screen.queryByRole("button", { name: "main.tex" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "01_introduction.tex" })).toBeInTheDocument();
  });

  it("exposes create, rename, delete, and select actions", () => {
    const props = renderProjectTree();

    fireEvent.click(screen.getByRole("button", { name: "Create project file" }));
    fireEvent.click(screen.getByRole("button", { name: "Create project folder" }));
    fireEvent.click(screen.getByRole("button", { name: "main.tex" }));
    fireEvent.click(screen.getByRole("button", { name: "Rename main.tex" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete main.tex" }));

    expect(props.onCreateFile).toHaveBeenCalledTimes(1);
    expect(props.onCreateDirectory).toHaveBeenCalledTimes(1);
    expect(props.onSelectFile).toHaveBeenCalledWith("main.tex");
    expect(props.onRenameEntry).toHaveBeenCalledWith("main.tex");
    expect(props.onDeleteEntry).toHaveBeenCalledWith("main.tex");
  });
});
