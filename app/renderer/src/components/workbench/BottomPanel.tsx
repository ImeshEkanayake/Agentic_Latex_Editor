import { AlertCircle, CheckCircle2, TerminalSquare } from "lucide-react";
import type { ReactElement } from "react";
import type { CompileDiagnostic, CompileResult } from "@shared/schemas/compile";

const MAX_CONFLICT_DIFF_LINES = 10;

export interface SaveConflict {
  diskContent: string;
  editorContent: string;
  filePath: string;
  message: string;
}

interface BottomPanelProps {
  bridgeError: string | null;
  compileError: string | null;
  compileResult: CompileResult | null;
  onKeepEditingConflict: () => void;
  onOpenDiagnostic: (diagnostic: CompileDiagnostic) => void;
  onOverwriteConflict: () => void;
  onReloadConflict: () => void;
  projectError: string | null;
  projectNotice: string | null;
  saveConflict: SaveConflict | null;
}

export function BottomPanel({
  bridgeError,
  compileError,
  compileResult,
  onKeepEditingConflict,
  onOpenDiagnostic,
  onOverwriteConflict,
  onReloadConflict,
  projectError,
  projectNotice,
  saveConflict
}: BottomPanelProps): ReactElement {
  const error = bridgeError ?? projectError ?? compileError;
  const logLines = compileResult?.log
    ? compileResult.log.split(/\r?\n/).filter((line) => line.trim().length > 0).slice(-80)
    : [];

  return (
    <section className="bottom-panel" aria-label="Compiler logs and diagnostics">
      <div className="bottom-tabs">
        <button type="button" className="bottom-tab active">
          <TerminalSquare size={15} />
          Logs
        </button>
        <button type="button" className="bottom-tab">
          <AlertCircle size={15} />
          Diagnostics
        </button>
        <button type="button" className="bottom-tab">
          <CheckCircle2 size={15} />
          Test Gate
        </button>
      </div>

      <div className={error ? "log-output error" : "log-output"}>
        {saveConflict ? (
          <SaveConflictNotice
            conflict={saveConflict}
            onKeepEditing={onKeepEditingConflict}
            onOverwrite={onOverwriteConflict}
            onReload={onReloadConflict}
          />
        ) : error ? (
          <>
            <span>{error}</span>
            {compileResult?.diagnostics.map((diagnostic) => (
              <button
                type="button"
                className="diagnostic-row"
                key={diagnostic.id}
                onClick={() => {
                  onOpenDiagnostic(diagnostic);
                }}
              >
                [{diagnostic.severity}] {diagnostic.filePath}
                {diagnostic.line ? `:${diagnostic.line}` : ""} {diagnostic.message}
              </button>
            ))}
          </>
        ) : projectNotice ? (
          <span>{projectNotice}</span>
        ) : logLines.length > 0 ? (
          logLines.map((line, index) => <span key={`${index}-${line}`}>{line}</span>)
        ) : (
          <>
            <span>[system] desktop bridge ready</span>
            <span>[project] create/open project service ready</span>
            <span>[compile] latexmk compile service ready</span>
            <span>[tests] production gate requires typecheck, lint, unit, smoke, build</span>
          </>
        )}
      </div>
    </section>
  );
}

function lineCount(content: string): number {
  if (content.length === 0) {
    return 0;
  }

  return content.split(/\r?\n/).length;
}

function previewContent(content: string): string {
  const trimmed = content.trim();

  if (!trimmed) {
    return "[empty file]";
  }

  return trimmed.length > 420 ? `${trimmed.slice(0, 420)}...` : trimmed;
}

function normalizeLines(content: string): string[] {
  if (!content) {
    return [];
  }

  return content.split(/\r?\n/);
}

function buildConflictDiff(conflict: SaveConflict): Array<{
  id: string;
  kind: "same" | "editor" | "disk";
  label: string;
  text: string;
}> {
  const editorLines = normalizeLines(conflict.editorContent);
  const diskLines = normalizeLines(conflict.diskContent);
  const maxLines = Math.max(editorLines.length, diskLines.length);
  const rows: Array<{
    id: string;
    kind: "same" | "editor" | "disk";
    label: string;
    text: string;
  }> = [];

  for (let index = 0; index < maxLines && rows.length < MAX_CONFLICT_DIFF_LINES; index += 1) {
    const editorLine = editorLines[index];
    const diskLine = diskLines[index];
    const lineNumber = index + 1;

    if (editorLine === diskLine) {
      rows.push({
        id: `${lineNumber}:same`,
        kind: "same",
        label: ` ${lineNumber}`,
        text: editorLine ?? ""
      });
      continue;
    }

    if (diskLine !== undefined) {
      rows.push({
        id: `${lineNumber}:disk`,
        kind: "disk",
        label: `Disk ${lineNumber}`,
        text: diskLine
      });
    }

    if (editorLine !== undefined && rows.length < MAX_CONFLICT_DIFF_LINES) {
      rows.push({
        id: `${lineNumber}:editor`,
        kind: "editor",
        label: `Editor ${lineNumber}`,
        text: editorLine
      });
    }
  }

  if (rows.length === MAX_CONFLICT_DIFF_LINES && maxLines > MAX_CONFLICT_DIFF_LINES) {
    rows.push({
      id: "truncated",
      kind: "same",
      label: "...",
      text: `${maxLines - MAX_CONFLICT_DIFF_LINES} more lines hidden`
    });
  }

  return rows;
}

function SaveConflictNotice({
  conflict,
  onKeepEditing,
  onOverwrite,
  onReload
}: {
  conflict: SaveConflict;
  onKeepEditing: () => void;
  onOverwrite: () => void;
  onReload: () => void;
}): ReactElement {
  return (
    <div className="save-conflict-notice" role="alert">
      <strong>Save conflict: {conflict.filePath}</strong>
      <span>{conflict.message}</span>
      <div className="save-conflict-summary" aria-label="Save conflict summary">
        <span>Editor draft: {lineCount(conflict.editorContent)} lines</span>
        <span>Disk copy: {lineCount(conflict.diskContent)} lines</span>
      </div>
      <pre className="save-conflict-preview" aria-label="Current disk copy preview">
        {previewContent(conflict.diskContent)}
      </pre>
      <div className="save-conflict-diff" aria-label="Save conflict line comparison">
        {buildConflictDiff(conflict).map((row) => (
          <div className={`save-conflict-diff-row ${row.kind}`} key={row.id}>
            <span>{row.label}</span>
            <code>{row.text || "[blank]"}</code>
          </div>
        ))}
      </div>
      <div className="save-conflict-actions" aria-label="Save conflict actions">
        <button type="button" className="secondary-button compact" onClick={onReload}>
          Reload Disk
        </button>
        <button type="button" className="secondary-button compact" onClick={onKeepEditing}>
          Keep Editing
        </button>
        <button type="button" className="danger-button compact" onClick={onOverwrite}>
          Overwrite Disk
        </button>
      </div>
    </div>
  );
}
