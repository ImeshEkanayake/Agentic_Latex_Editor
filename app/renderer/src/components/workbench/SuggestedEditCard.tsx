import { CheckCircle2, FileSearch, ShieldCheck } from "lucide-react";
import type { ReactElement } from "react";
import type { CompileDiagnostic } from "@shared/schemas/compile";
import type { SupervisorApplyEditResult, SupervisorSuggestedEdit } from "@shared/schemas/supervisor";

type SuggestedEditUiStatus = Pick<SupervisorApplyEditResult, "status" | "message" | "validation">;

interface SuggestedEditCardProps {
  edit: SupervisorSuggestedEdit;
  isApplying: boolean;
  onApplySuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onOpenSuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onOpenValidationDiagnostic?: (diagnostic: CompileDiagnostic) => void;
  status?: SuggestedEditUiStatus;
}

export function SuggestedEditCard({
  edit,
  isApplying,
  onApplySuggestedEdit,
  onOpenSuggestedEdit,
  onOpenValidationDiagnostic,
  status
}: SuggestedEditCardProps): ReactElement {
  const isApplied = status?.status === "applied";
  const lineLabel = `${edit.filePath}:${edit.startLine}${edit.endLine > edit.startLine ? `-${edit.endLine}` : ""}`;

  return (
    <article className="suggested-edit">
      <div className="suggested-edit-heading">
        <strong>{edit.title}</strong>
        <span>{edit.issueCategory.replaceAll("_", " ")} · {edit.confidence} confidence</span>
      </div>
      <p>{edit.rationale}</p>
      <small>{lineLabel} · approval required</small>
      {edit.validation?.requiresCompile ? (
        <div className="suggested-edit-validation pending">
          <ShieldCheck size={13} />
          <span>Compile validation required after approval · {edit.validation.reason}</span>
        </div>
      ) : null}

      <div className="suggested-edit-diff" aria-label={`Diff preview for ${edit.title}`}>
        {edit.currentText.trim() ? (
          <div>
            <span>Current</span>
            <pre>{edit.currentText}</pre>
          </div>
        ) : null}
        <div>
          <span>Proposed</span>
          <pre>{edit.replacementText}</pre>
        </div>
      </div>

      {status ? <p className={`suggested-edit-status ${status.status}`}>{status.message}</p> : null}
      {status?.validation ? (
        <div className={`suggested-edit-validation ${status.validation.status}`}>
          <ShieldCheck size={13} />
          <span>
            Compile validation {status.validation.status.replaceAll("_", " ")}
            {status.validation.diagnosticCount > 0 ? ` · ${status.validation.diagnosticCount} diagnostic(s)` : ""}
          </span>
        </div>
      ) : null}
      {status?.validation?.diagnostics.length ? (
        <div className="suggested-edit-validation-diagnostics" aria-label="Compile validation diagnostics">
          {status.validation.diagnostics.map((diagnostic) => (
            <button
              type="button"
              className="validation-diagnostic-row"
              key={diagnostic.id}
              onClick={() => {
                onOpenValidationDiagnostic?.(diagnostic);
              }}
            >
              [{diagnostic.severity}] {diagnostic.filePath}
              {diagnostic.line ? `:${diagnostic.line}` : ""} {diagnostic.message}
            </button>
          ))}
        </div>
      ) : null}

      <div className="suggested-edit-actions">
        <button
          type="button"
          className="secondary-button compact"
          aria-label={`Open suggested edit ${edit.title}`}
          onClick={() => {
            onOpenSuggestedEdit(edit);
          }}
        >
          <FileSearch size={14} />
          Open source
        </button>
        <button
          type="button"
          className="primary-button compact"
          aria-label={`Apply suggested edit ${edit.title}`}
          disabled={isApplying || isApplied}
          onClick={() => {
            onApplySuggestedEdit(edit);
          }}
        >
          <CheckCircle2 size={14} />
          {isApplied ? "Applied" : isApplying ? "Applying" : "Apply"}
        </button>
      </div>
    </article>
  );
}

export type { SuggestedEditUiStatus };
