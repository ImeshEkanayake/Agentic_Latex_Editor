import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EditorPane } from "./EditorPane";

const project = {
  id: "project-1",
  name: "Paper",
  rootPath: "/tmp/paper",
  mainFile: "main.tex",
  settings: {
    projectName: "Paper",
    mainFile: "main.tex",
    compiler: "latexmk" as const,
    engine: "pdflatex" as const,
    bibEngine: "bibtex" as const,
    reviewProfile: "generic-academic-paper",
    aiProvider: "ollama" as const,
    model: "llama3.1",
    reviewMode: "checkpoint" as const,
    autoReview: true,
    gitEnabled: false
  },
  fileTree: []
};

describe("EditorPane", () => {
  it("focuses and selects the requested diagnostic line", () => {
    render(
      <EditorPane
        activeFilePath="main.tex"
        content={"line one\nline two\nline three"}
        isDirty={false}
        isProjectBusy={false}
        lineJumpRequest={{ filePath: "main.tex", line: 2, requestedAt: Date.now() }}
        lineMarkers={[]}
        onChange={vi.fn()}
        onCompile={vi.fn()}
        onPasteText={vi.fn()}
        onSave={vi.fn()}
        project={project}
      />
    );

    const editor = screen.getByRole("textbox", { name: "main.tex source" }) as HTMLTextAreaElement;

    expect(editor.selectionStart).toBe("line one\n".length);
    expect(editor.selectionEnd).toBe("line one\nline two".length);
  });

  it("renders source line markers for diagnostics", () => {
    render(
      <EditorPane
        activeFilePath="main.tex"
        content={"line one\nline two"}
        isDirty={false}
        isProjectBusy={false}
        lineJumpRequest={null}
        lineMarkers={[
          {
            id: "marker-1",
            line: 2,
            severity: "high",
            category: "missing_definition",
            message: "Acronym is used before definition."
          }
        ]}
        onChange={vi.fn()}
        onCompile={vi.fn()}
        onPasteText={vi.fn()}
        onSave={vi.fn()}
        project={project}
      />
    );

    expect(screen.getByRole("button", { name: /Line 2: missing_definition/ })).toBeEnabled();
  });

  it("supports save and compile keyboard shortcuts in the editor", () => {
    const save = vi.fn();
    const compile = vi.fn();

    render(
      <EditorPane
        activeFilePath="main.tex"
        content={"\\section{Intro}\nDraft."}
        isDirty
        isProjectBusy={false}
        lineJumpRequest={null}
        lineMarkers={[]}
        onChange={vi.fn()}
        onCompile={compile}
        onPasteText={vi.fn()}
        onSave={save}
        project={project}
      />
    );

    const editor = screen.getByRole("textbox", { name: "main.tex source" });
    fireEvent.keyDown(editor, { key: "s", ctrlKey: true });
    fireEvent.keyDown(editor, { key: "Enter", metaKey: true });

    expect(save).toHaveBeenCalledTimes(1);
    expect(compile).toHaveBeenCalledTimes(1);
  });

  it("does not run editor shortcuts while project work is busy", () => {
    const save = vi.fn();
    const compile = vi.fn();

    render(
      <EditorPane
        activeFilePath="main.tex"
        content={"\\section{Intro}\nDraft."}
        isDirty
        isProjectBusy
        lineJumpRequest={null}
        lineMarkers={[]}
        onChange={vi.fn()}
        onCompile={compile}
        onPasteText={vi.fn()}
        onSave={save}
        project={project}
      />
    );

    const editor = screen.getByRole("textbox", { name: "main.tex source" });
    fireEvent.keyDown(editor, { key: "s", ctrlKey: true });
    fireEvent.keyDown(editor, { key: "Enter", metaKey: true });

    expect(save).not.toHaveBeenCalled();
    expect(compile).not.toHaveBeenCalled();
  });

  it("reports pasted text length for authorship auditing", () => {
    const pasteText = vi.fn();

    render(
      <EditorPane
        activeFilePath="main.tex"
        content={"\\section{Intro}\nDraft."}
        isDirty={false}
        isProjectBusy={false}
        lineJumpRequest={null}
        lineMarkers={[]}
        onChange={vi.fn()}
        onCompile={vi.fn()}
        onPasteText={pasteText}
        onSave={vi.fn()}
        project={project}
      />
    );

    const editor = screen.getByRole("textbox", { name: "main.tex source" });
    fireEvent.paste(editor, {
      clipboardData: {
        getData: () => "pasted author text"
      }
    });

    expect(pasteText).toHaveBeenCalledWith("pasted author text".length);
  });
});
