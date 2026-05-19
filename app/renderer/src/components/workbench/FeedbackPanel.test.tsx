import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DocumentIndex } from "@shared/schemas/document";
import { FeedbackPanel } from "./FeedbackPanel";

const documentIndex: DocumentIndex = {
  rootPath: "/tmp/project",
  mainFile: "main.tex",
  indexedAt: new Date().toISOString(),
  files: ["main.tex"],
  sections: [
    {
      id: "main.tex:1:section:Intro",
      command: "section",
      level: 3,
      title: "Intro",
      filePath: "main.tex",
      line: 1
    }
  ],
  citations: [],
  bibliographyEntries: [],
  labels: [],
  references: [],
  acronymDefinitions: [],
  acronymOccurrences: [],
  diagnostics: [
    {
      id: "missing-cite",
      severity: "medium",
      category: "citation_reference",
      filePath: "main.tex",
      line: 3,
      message: "Citation key 'missing' is not present in the bibliography.",
      suggestedAction: "Add the bibliography entry."
    },
    {
      id: "empty-section",
      severity: "low",
      category: "section_structure",
      filePath: "main.tex",
      line: 1,
      message: "Section 'Intro' has little or no explanatory content.",
      suggestedAction: "Add content."
    }
  ]
};

describe("FeedbackPanel", () => {
  it("filters deterministic diagnostics by category", () => {
    render(
      <FeedbackPanel
        documentError={null}
        documentIndex={documentIndex}
        healthCheck={null}
        isIndexingDocument={false}
        isIndexingKnowledge={false}
        isRefreshingSystem={false}
        knowledgeError={null}
        knowledgeIndex={null}
        ollamaModel="llama3.1:8b"
        onOpenDiagnostic={vi.fn()}
        onOpenKnowledgeChunk={vi.fn()}
        onRefresh={vi.fn()}
        onRefreshSystem={vi.fn()}
        refreshDisabled={false}
      />
    );

    expect(screen.getByText(/Citation key/)).toBeInTheDocument();
    expect(screen.getByText(/little or no explanatory content/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Structure/ }));

    expect(screen.queryByText(/Citation key/)).not.toBeInTheDocument();
    expect(screen.getByText(/little or no explanatory content/)).toBeInTheDocument();
  });

  it("filters deterministic diagnostics by severity and combines with category filters", () => {
    render(
      <FeedbackPanel
        documentError={null}
        documentIndex={documentIndex}
        healthCheck={null}
        isIndexingDocument={false}
        isIndexingKnowledge={false}
        isRefreshingSystem={false}
        knowledgeError={null}
        knowledgeIndex={null}
        ollamaModel="llama3.1:8b"
        onOpenDiagnostic={vi.fn()}
        onOpenKnowledgeChunk={vi.fn()}
        onRefresh={vi.fn()}
        onRefreshSystem={vi.fn()}
        refreshDisabled={false}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "medium, 1 findings" }));

    expect(screen.getByText(/Citation key/)).toBeInTheDocument();
    expect(screen.queryByText(/little or no explanatory content/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Structure/ }));

    expect(screen.queryByText(/Citation key/)).not.toBeInTheDocument();
    expect(screen.getByText("No findings in filter")).toBeInTheDocument();
    expect(screen.getByText("Choose another category or severity to see the remaining findings.")).toBeInTheDocument();
  });

  it("exposes a refresh action", () => {
    const onRefresh = vi.fn();

    render(
      <FeedbackPanel
        documentError={null}
        documentIndex={documentIndex}
        healthCheck={null}
        isIndexingDocument={false}
        isIndexingKnowledge={false}
        isRefreshingSystem={false}
        knowledgeError={null}
        knowledgeIndex={null}
        ollamaModel="llama3.1:8b"
        onOpenDiagnostic={vi.fn()}
        onOpenKnowledgeChunk={vi.fn()}
        onRefresh={onRefresh}
        onRefreshSystem={vi.fn()}
        refreshDisabled={false}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh project indexes" }));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("renders local environment readiness details", () => {
    const onRefreshSystem = vi.fn();
    const checkedAt = "2026-05-18T10:15:00.000Z";

    render(
      <FeedbackPanel
        documentError={null}
        documentIndex={documentIndex}
        healthCheck={{
          checkedAt,
          services: [
            {
              id: "latexmk",
              label: "LaTeX compiler",
              status: "missing",
              detail: "Install MacTeX, TeX Live, or MiKTeX."
            },
            {
              id: "ollama-model",
              label: "Local AI model",
              status: "degraded",
              detail: "Install llama3.1:8b."
            }
          ]
        }}
        isIndexingDocument={false}
        isIndexingKnowledge={false}
        isRefreshingSystem={false}
        knowledgeError={null}
        knowledgeIndex={null}
        ollamaModel="llama3.1:8b"
        onOpenDiagnostic={vi.fn()}
        onOpenKnowledgeChunk={vi.fn()}
        onRefresh={vi.fn()}
        onRefreshSystem={onRefreshSystem}
        refreshDisabled={false}
      />
    );

    expect(screen.getByText("Local environment")).toBeInTheDocument();
    expect(screen.getByText(/Last checked/)).toBeInTheDocument();
    expect(screen.getByText("missing · Install MacTeX, TeX Live, or MiKTeX.")).toBeInTheDocument();
    expect(screen.getByText("degraded · Install llama3.1:8b.")).toBeInTheDocument();
    expect(screen.getByText("brew install --cask basictex")).toBeInTheDocument();
    expect(screen.getByText("ollama pull llama3.1:8b")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Recheck local environment" }));

    expect(onRefreshSystem).toHaveBeenCalledTimes(1);
  });

  it("summarizes project evidence chunks for supervisor review", () => {
    const onOpenKnowledgeChunk = vi.fn();
    const chunk = {
      id: "chunk-1",
      filePath: "experiments/results.csv",
      kind: "csv" as const,
      title: "Columns: model,accuracy",
      startLine: 1,
      endLine: 3,
      content: "Columns: model,accuracy\nRow 1: baseline,0.72"
    };

    render(
      <FeedbackPanel
        documentError={null}
        documentIndex={documentIndex}
        healthCheck={null}
        isIndexingDocument={false}
        isIndexingKnowledge={false}
        isRefreshingSystem={false}
        knowledgeError={null}
        knowledgeIndex={{
          rootPath: "/tmp/project",
          indexedAt: new Date().toISOString(),
          files: [
            {
              filePath: "experiments/results.csv",
              kind: "csv",
              title: "Columns: model,accuracy",
              byteSize: 128,
              lineCount: 3,
              chunkCount: 1
            }
          ],
          chunks: [
            chunk
          ],
          warnings: [
            {
              filePath: "evidence/bad.json",
              message: "JSON file could not be parsed and was indexed as raw text."
            }
          ]
        }}
        ollamaModel="llama3.1:8b"
        onOpenDiagnostic={vi.fn()}
        onOpenKnowledgeChunk={onOpenKnowledgeChunk}
        onRefresh={vi.fn()}
        onRefreshSystem={vi.fn()}
        refreshDisabled={false}
      />
    );

    expect(screen.getByText("Project evidence")).toBeInTheDocument();
    expect(screen.getByText("1 files and 1 chunks are available for supervisor review.")).toBeInTheDocument();
    expect(screen.getByText("1 indexing warnings")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Columns: model,accuracy/ }));

    expect(onOpenKnowledgeChunk).toHaveBeenCalledWith(chunk);
  });
});
