import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import type { ReactElement } from "react";
import type { CompileDiagnostic } from "@shared/schemas/compile";
import type { SupervisorReviewResult, SupervisorSuggestedEdit } from "@shared/schemas/supervisor";
import { SuggestedEditCard } from "./SuggestedEditCard";
import type { SuggestedEditUiStatus } from "./SuggestedEditCard";

type SuggestedEditCategory = SupervisorSuggestedEdit["issueCategory"];
type CategoryFilter = "all" | SuggestedEditCategory;
type SuggestedEditConfidence = SupervisorSuggestedEdit["confidence"];
type ConfidenceFilter = "all" | SuggestedEditConfidence;

const confidenceOrder: SuggestedEditConfidence[] = ["high", "medium", "low"];
const safeBatchCategories = new Set<SuggestedEditCategory>(["grammar", "rephrase", "formatting"]);

interface SupervisorReviewResultViewProps {
  applyingSuggestedEditIds: string[];
  review: SupervisorReviewResult;
  onApplySuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onOpenSuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onOpenValidationDiagnostic?: (diagnostic: CompileDiagnostic) => void;
  suggestedEditStatuses: Record<string, SuggestedEditUiStatus>;
}

export function SupervisorReviewResultView({
  applyingSuggestedEditIds,
  review,
  onApplySuggestedEdit,
  onOpenSuggestedEdit,
  onOpenValidationDiagnostic,
  suggestedEditStatuses
}: SupervisorReviewResultViewProps): ReactElement {
  const Icon = review.status === "success" ? CheckCircle2 : AlertTriangle;
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [activeConfidence, setActiveConfidence] = useState<ConfidenceFilter>("all");
  const categoryCounts = categoryCountsFor(review.suggestedEdits);
  const confidenceCounts = confidenceCountsFor(review.suggestedEdits);
  const visibleEdits = review.suggestedEdits.filter((edit) => {
    const categoryMatches = activeCategory === "all" || edit.issueCategory === activeCategory;
    const confidenceMatches = activeConfidence === "all" || edit.confidence === activeConfidence;

    return categoryMatches && confidenceMatches;
  });
  const safeVisibleEdits = visibleEdits.filter((edit) =>
    isSafeBatchEdit(edit, suggestedEditStatuses[edit.id], applyingSuggestedEditIds)
  );

  return (
    <div className="review-result">
      <div className={`review-status ${review.status}`}>
        <Icon size={14} />
        <span>{review.status.replaceAll("_", " ")}</span>
        {review.model ? <span>{review.model}</span> : null}
        {review.reviewCache?.status === "hit" ? <span>cached</span> : null}
      </div>

      {review.agentTrace ? (
        <details className="agent-trace">
          <summary>
            Why did the agent do this? · {review.agentTrace.intent} · {review.agentTrace.permissionPolicy.replaceAll("_", " ")}
          </summary>
          <p>{review.agentTrace.summary}</p>
          <div className="agent-trace-steps" aria-label="Agent tool-call timeline">
            {review.agentTrace.steps.map((step) => (
              <div className={`agent-trace-step ${step.status}`} key={step.label}>
                <strong>{step.label}</strong>
                <span>{step.detail}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {review.suggestedEdits.length > 0 ? (
        <>
          <div className="suggested-edit-filter-groups">
            <div className="suggested-edit-filter-group" aria-label="Suggested edit categories">
              <span>Type</span>
              <button
                type="button"
                className={activeCategory === "all" ? "suggested-edit-filter active" : "suggested-edit-filter"}
                onClick={() => {
                  setActiveCategory("all");
                }}
              >
                All ({review.suggestedEdits.length})
              </button>
              {categoryCounts.map(({ category, count }) => (
                <button
                  type="button"
                  className={activeCategory === category ? "suggested-edit-filter active" : "suggested-edit-filter"}
                  key={category}
                  onClick={() => {
                    setActiveCategory(category);
                  }}
                >
                  {categoryLabel(category)} ({count})
                </button>
              ))}
            </div>
            <div className="suggested-edit-filter-group" aria-label="Suggested edit confidence">
              <span>Confidence</span>
              <button
                type="button"
                className={activeConfidence === "all" ? "suggested-edit-filter active" : "suggested-edit-filter"}
                onClick={() => {
                  setActiveConfidence("all");
                }}
              >
                All ({review.suggestedEdits.length})
              </button>
              {confidenceOrder.map((confidence) => (
                <button
                  type="button"
                  className={activeConfidence === confidence ? "suggested-edit-filter active" : "suggested-edit-filter"}
                  key={confidence}
                  onClick={() => {
                    setActiveConfidence(confidence);
                  }}
                >
                  {confidence} ({confidenceCounts.get(confidence) ?? 0})
                </button>
              ))}
            </div>
          </div>
          <div className="suggested-edit-batch-toolbar" aria-label="Suggested edit batch actions">
            <button
              type="button"
              className="secondary-button compact"
              disabled={safeVisibleEdits.length === 0}
              onClick={() => {
                safeVisibleEdits.forEach((edit) => {
                  onApplySuggestedEdit(edit);
                });
              }}
            >
              Apply all safe fixes ({safeVisibleEdits.length})
            </button>
            <span>High-confidence grammar, rephrase, or formatting edits only.</span>
          </div>
          <div className="suggested-edit-list" aria-label="Suggested source edits">
            {visibleEdits.length > 0 ? (
              visibleEdits.map((edit) => (
                <SuggestedEditCard
                  edit={edit}
                  isApplying={applyingSuggestedEditIds.includes(edit.id)}
                  key={edit.id}
                  onApplySuggestedEdit={onApplySuggestedEdit}
                  onOpenSuggestedEdit={onOpenSuggestedEdit}
                  onOpenValidationDiagnostic={onOpenValidationDiagnostic}
                  status={suggestedEditStatuses[edit.id]}
                />
              ))
            ) : (
              <p className="suggested-edit-empty">No suggested edits match the active filters.</p>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

function categoryCountsFor(edits: SupervisorSuggestedEdit[]): Array<{ category: SuggestedEditCategory; count: number }> {
  const counts = new Map<SuggestedEditCategory, number>();

  for (const edit of edits) {
    counts.set(edit.issueCategory, (counts.get(edit.issueCategory) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((left, right) => left.category.localeCompare(right.category));
}

function confidenceCountsFor(edits: SupervisorSuggestedEdit[]): Map<SuggestedEditConfidence, number> {
  const counts = new Map<SuggestedEditConfidence, number>();

  for (const edit of edits) {
    counts.set(edit.confidence, (counts.get(edit.confidence) ?? 0) + 1);
  }

  return counts;
}

function categoryLabel(category: SuggestedEditCategory): string {
  return category.replaceAll("_", " ");
}

function isSafeBatchEdit(
  edit: SupervisorSuggestedEdit,
  status: SuggestedEditUiStatus | undefined,
  applyingSuggestedEditIds: string[]
): boolean {
  return (
    edit.confidence === "high" &&
    safeBatchCategories.has(edit.issueCategory) &&
    !edit.validation?.requiresCompile &&
    status?.status !== "applied" &&
    !applyingSuggestedEditIds.includes(edit.id)
  );
}
