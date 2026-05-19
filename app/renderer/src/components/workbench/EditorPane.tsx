import { Save } from "lucide-react";
import { useEffect, useRef } from "react";
import type { ChangeEvent, ClipboardEvent, KeyboardEvent, ReactElement, UIEvent } from "react";
import type { ProjectWorkspace } from "@shared/schemas/project";

export interface EditorLineMarker {
  id: string;
  line: number;
  severity: "info" | "low" | "medium" | "high" | "error" | "warning";
  category: string;
  message: string;
}

interface EditorPaneProps {
  activeFilePath: string | null;
  content: string;
  isDirty: boolean;
  isProjectBusy: boolean;
  lineJumpRequest: { filePath: string; line: number; requestedAt: number } | null;
  lineMarkers: EditorLineMarker[];
  onChange: (content: string) => void;
  onCompile: () => void;
  onPasteText: (textLength: number) => void;
  onSave: () => void;
  project: ProjectWorkspace | null;
}

export function EditorPane({
  activeFilePath,
  content,
  isDirty,
  isProjectBusy,
  lineJumpRequest,
  lineMarkers,
  onChange,
  onCompile,
  onPasteText,
  onSave,
  project
}: EditorPaneProps): ReactElement {
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!lineJumpRequest || lineJumpRequest.filePath !== activeFilePath) {
      return;
    }

    const textarea = textAreaRef.current;
    if (!textarea) {
      return;
    }

    const lineStart = findLineStart(content, lineJumpRequest.line);
    const lineEnd = findLineEnd(content, lineStart);
    textarea.focus();
    textarea.setSelectionRange(lineStart, lineEnd);
  }, [activeFilePath, content, lineJumpRequest]);

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>): void {
    onChange(event.target.value);
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>): void {
    onPasteText(event.clipboardData.getData("text").length);
  }

  function handleScroll(event: UIEvent<HTMLTextAreaElement>): void {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = event.currentTarget.scrollTop;
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    const hasShortcutModifier = event.metaKey || event.ctrlKey;

    if (!hasShortcutModifier) {
      return;
    }

    if (event.key.toLowerCase() === "s") {
      event.preventDefault();

      if (isDirty && !isProjectBusy) {
        onSave();
      }
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();

      if (!isProjectBusy) {
        onCompile();
      }
    }
  }

  function selectLine(line: number): void {
    const textarea = textAreaRef.current;
    if (!textarea) {
      return;
    }

    const lineStart = findLineStart(content, line);
    const lineEnd = findLineEnd(content, lineStart);
    textarea.focus();
    textarea.setSelectionRange(lineStart, lineEnd);
  }

  const markersByLine = groupMarkersByLine(lineMarkers);
  const lineCount = Math.max(1, content.split(/\r?\n/).length);

  return (
    <section className="editor-pane" aria-label="LaTeX source editor">
      <div className="editor-tabs">
        <button type="button" className="editor-tab active">
          {activeFilePath ?? "No file selected"}
          {isDirty ? " *" : ""}
        </button>
        <button
          type="button"
          className="editor-save-button"
          aria-label="Save active file"
          disabled={!isDirty || isProjectBusy}
          title="Save active file (Cmd/Ctrl+S)"
          onClick={onSave}
        >
          <Save size={15} />
          Save
        </button>
      </div>

      {project && activeFilePath ? (
        <div className="source-editor-shell">
          <div className="source-marker-gutter" ref={gutterRef} aria-label="Source diagnostics">
            {Array.from({ length: lineCount }, (_, index) => {
              const line = index + 1;
              const markers = markersByLine.get(line) ?? [];
              const topMarker = highestPriorityMarker(markers);

              return (
                <button
                  type="button"
                  className={topMarker ? `line-marker ${topMarker.severity}` : "line-marker"}
                  aria-label={
                    topMarker
                      ? `Line ${line}: ${topMarker.category} ${topMarker.message}`
                      : `Line ${line}`
                  }
                  disabled={!topMarker}
                  key={line}
                  title={topMarker ? topMarker.message : `Line ${line}`}
                  onClick={() => {
                    selectLine(line);
                  }}
                >
                  <span>{line}</span>
                </button>
              );
            })}
          </div>
          <textarea
            ref={textAreaRef}
            className="source-textarea"
            aria-label={`${activeFilePath} source`}
            spellCheck={false}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onScroll={handleScroll}
          />
        </div>
      ) : (
        <div className="editor-empty-state">
          <h2>Start with a local LaTeX project</h2>
          <p>Create an article, conference paper, or thesis project, or open an existing project folder.</p>
        </div>
      )}
    </section>
  );
}

function findLineStart(content: string, line: number): number {
  if (line <= 1) {
    return 0;
  }

  let currentLine = 1;

  for (let index = 0; index < content.length; index += 1) {
    if (content[index] === "\n") {
      currentLine += 1;

      if (currentLine === line) {
        return index + 1;
      }
    }
  }

  return content.length;
}

function findLineEnd(content: string, lineStart: number): number {
  const nextNewLine = content.indexOf("\n", lineStart);
  return nextNewLine === -1 ? content.length : nextNewLine;
}

function groupMarkersByLine(markers: EditorLineMarker[]): Map<number, EditorLineMarker[]> {
  const grouped = new Map<number, EditorLineMarker[]>();

  for (const marker of markers) {
    const markersForLine = grouped.get(marker.line) ?? [];
    markersForLine.push(marker);
    grouped.set(marker.line, markersForLine);
  }

  return grouped;
}

function highestPriorityMarker(markers: EditorLineMarker[]): EditorLineMarker | null {
  const priorities: Record<EditorLineMarker["severity"], number> = {
    error: 6,
    high: 5,
    warning: 4,
    medium: 3,
    low: 2,
    info: 1
  };

  return markers.reduce<EditorLineMarker | null>((selected, marker) => {
    if (!selected) {
      return marker;
    }

    return priorities[marker.severity] > priorities[selected.severity] ? marker : selected;
  }, null);
}
