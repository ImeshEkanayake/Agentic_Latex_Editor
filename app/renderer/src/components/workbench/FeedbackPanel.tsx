import {
  AlertTriangle,
  BookOpenCheck,
  CircleDot,
  Database,
  FileText,
  GraduationCap,
  ListChecks,
  MessageSquareText,
  RefreshCw
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import type { ReactElement } from "react";
import type { DocumentDiagnostic, DocumentIndex } from "@shared/schemas/document";
import type { KnowledgeChunk, KnowledgeIndex } from "@shared/schemas/knowledge";
import type { HealthCheck } from "@shared/schemas/system";
import { SetupGuidance } from "./SetupGuidance";

type CategoryFilter = DocumentDiagnostic["category"] | "all";
type SeverityFilter = DocumentDiagnostic["severity"] | "all";
const severityOrder: DocumentDiagnostic["severity"][] = ["high", "medium", "low", "info"];

interface FeedbackPanelProps {
  documentError: string | null;
  documentIndex: DocumentIndex | null;
  healthCheck: HealthCheck | null;
  isIndexingDocument: boolean;
  isIndexingKnowledge: boolean;
  isRefreshingSystem: boolean;
  knowledgeError: string | null;
  knowledgeIndex: KnowledgeIndex | null;
  ollamaModel: string;
  onOpenDiagnostic: (diagnostic: DocumentDiagnostic) => void;
  onOpenKnowledgeChunk: (chunk: KnowledgeChunk) => void;
  onRefresh: () => void;
  onRefreshSystem: () => void;
  refreshDisabled: boolean;
}

function toneForDiagnostic(diagnostic: DocumentDiagnostic): string {
  if (diagnostic.category === "citation_reference") {
    return "citation";
  }

  if (diagnostic.category === "missing_definition") {
    return "definition";
  }

  if (diagnostic.category === "duplicate_label") {
    return "claim";
  }

  return "flow";
}

function iconForDiagnostic(diagnostic: DocumentDiagnostic): LucideIcon {
  if (diagnostic.category === "citation_reference") {
    return BookOpenCheck;
  }

  if (diagnostic.category === "missing_definition") {
    return GraduationCap;
  }

  if (diagnostic.category === "duplicate_label") {
    return AlertTriangle;
  }

  return MessageSquareText;
}

function readinessLabel(documentIndex: DocumentIndex | null, documentError: string | null): string {
  if (documentError) {
    return "Needs attention";
  }

  if (!documentIndex) {
    return "Not indexed";
  }

  if (documentIndex.diagnostics.some((diagnostic) => diagnostic.severity === "high")) {
    return "Review";
  }

  if (documentIndex.diagnostics.length > 0) {
    return "Draft";
  }

  return "Clean";
}

function formatCheckedAt(checkedAt: string | undefined): string {
  if (!checkedAt) {
    return "Not checked yet";
  }

  const checkedDate = new Date(checkedAt);

  if (Number.isNaN(checkedDate.getTime())) {
    return "Unknown check time";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(checkedDate);
}

export function FeedbackPanel({
  documentError,
  documentIndex,
  healthCheck,
  isIndexingDocument,
  isIndexingKnowledge,
  isRefreshingSystem,
  knowledgeError,
  knowledgeIndex,
  ollamaModel,
  onOpenDiagnostic,
  onOpenKnowledgeChunk,
  onRefresh,
  onRefreshSystem,
  refreshDisabled
}: FeedbackPanelProps): ReactElement {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const diagnostics = documentIndex?.diagnostics ?? [];
  const isIndexing = isIndexingDocument || isIndexingKnowledge;
  const categoryFilters = buildCategoryFilters(diagnostics);
  const severityFilters = buildSeverityFilters(diagnostics);
  const visibleDiagnostics = diagnostics.filter((diagnostic) => {
    const categoryMatches = categoryFilter === "all" || diagnostic.category === categoryFilter;
    const severityMatches = severityFilter === "all" || diagnostic.severity === severityFilter;

    return categoryMatches && severityMatches;
  });

  return (
    <aside className="feedback-panel" aria-label="Supervisor feedback">
      <div className="panel-heading">
        <h2>Feedback</h2>
        <div className="panel-actions">
          <button
            type="button"
            className="icon-button compact"
            aria-label="Refresh project indexes"
            disabled={refreshDisabled || isIndexing}
            title="Refresh project indexes"
            onClick={onRefresh}
          >
            <RefreshCw size={15} />
          </button>
          <span className="panel-chip">{isIndexing ? "Indexing" : "Deterministic"}</span>
        </div>
      </div>

      <div className="readiness-score">
        <span>Readiness</span>
        <strong>{readinessLabel(documentIndex, documentError)}</strong>
      </div>

      <div className="index-summary">
        <div>
          <strong>{documentIndex?.sections.length ?? 0}</strong>
          <span>Sections</span>
        </div>
        <div>
          <strong>{documentIndex?.citations.length ?? 0}</strong>
          <span>Citations</span>
        </div>
        <div>
          <strong>{diagnostics.length}</strong>
          <span>Findings</span>
        </div>
        <div>
          <strong>{knowledgeIndex?.chunks.length ?? 0}</strong>
          <span>Evidence</span>
        </div>
      </div>

      <div className="filter-strip" aria-label="Feedback category filters">
        {categoryFilters.map((filter) => (
          <button
            type="button"
            aria-label={`${filter.label}, ${filter.count} findings`}
            className={categoryFilter === filter.id ? "filter-chip active" : "filter-chip"}
            key={filter.id}
            onClick={() => {
              setCategoryFilter(filter.id);
            }}
          >
            {filter.label}
            <span>{filter.count}</span>
          </button>
        ))}
      </div>

      <div className="filter-strip severity-filter-strip" aria-label="Feedback severity filters">
        {severityFilters.map((filter) => (
          <button
            type="button"
            aria-label={`${filter.label}, ${filter.count} findings`}
            className={severityFilter === filter.id ? `filter-chip severity-${filter.id} active` : `filter-chip severity-${filter.id}`}
            key={filter.id}
            onClick={() => {
              setSeverityFilter(filter.id);
            }}
          >
            {filter.label}
            <span>{filter.count}</span>
          </button>
        ))}
      </div>

      <div className="feedback-list">
        {documentError ? (
          <article className="feedback-card claim">
            <div className="feedback-card-heading">
              <AlertTriangle size={17} />
              <strong>Indexing error</strong>
            </div>
            <p>{documentError}</p>
          </article>
        ) : visibleDiagnostics.length > 0 ? (
          visibleDiagnostics.map((diagnostic) => {
            const Icon = iconForDiagnostic(diagnostic);

            return (
              <button
                type="button"
                className={`feedback-card feedback-button ${toneForDiagnostic(diagnostic)}`}
                key={diagnostic.id}
                onClick={() => {
                  onOpenDiagnostic(diagnostic);
                }}
              >
                <div className="feedback-card-heading">
                  <Icon size={17} />
                  <strong>{diagnostic.severity} · {diagnostic.category.replaceAll("_", " ")}</strong>
                </div>
                <p>{diagnostic.message}</p>
                <small>{diagnostic.filePath}:{diagnostic.line}</small>
              </button>
            );
          })
        ) : (
          <article className="feedback-card knowledge">
            <div className="feedback-card-heading">
              <ListChecks size={17} />
              <strong>{diagnostics.length > 0 ? "No findings in filter" : "No deterministic findings"}</strong>
            </div>
            <p>
              {diagnostics.length > 0
                ? "Choose another category or severity to see the remaining findings."
                : "The parser has not found missing citations, missing references, duplicate labels, or acronym-order issues."}
            </p>
          </article>
        )}

        {!documentIndex ? (
          <article className="feedback-card knowledge">
            <div className="feedback-card-heading">
              <Database size={17} />
              <strong>Project knowledge</strong>
            </div>
            <p>Create or open a project to build the local document and evidence indexes.</p>
          </article>
        ) : null}

        {knowledgeError ? (
          <article className="feedback-card knowledge">
            <div className="feedback-card-heading">
              <AlertTriangle size={17} />
              <strong>Knowledge indexing error</strong>
            </div>
            <p>{knowledgeError}</p>
          </article>
        ) : knowledgeIndex ? (
          <article className="feedback-card knowledge">
            <div className="feedback-card-heading">
              <Database size={17} />
              <strong>Project evidence</strong>
            </div>
            <p>
              {knowledgeIndex.files.length} files and {knowledgeIndex.chunks.length} chunks are available for supervisor review.
            </p>
            {knowledgeIndex.warnings.length > 0 ? (
              <small>{knowledgeIndex.warnings.length} indexing warnings</small>
            ) : null}
            {knowledgeIndex.files.length > 0 ? (
              <div className="evidence-file-list" aria-label="Indexed evidence files">
                {knowledgeIndex.files.slice(0, 5).map((file) => (
                  <div className="evidence-file-row" key={file.filePath}>
                    <FileText size={13} />
                    <span>{file.filePath}</span>
                    <strong>{file.chunkCount}</strong>
                  </div>
                ))}
              </div>
            ) : null}
            {knowledgeIndex.warnings.length > 0 ? (
              <div className="knowledge-warning-list" aria-label="Knowledge indexing warnings">
                {knowledgeIndex.warnings.slice(0, 3).map((warning) => (
                  <div className="knowledge-warning-row" key={`${warning.filePath}:${warning.message}`}>
                    <AlertTriangle size={13} />
                    <span>{warning.filePath}: {warning.message}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {knowledgeIndex.chunks.length > 0 ? (
              <div className="evidence-chunk-list" aria-label="Evidence chunks">
                {knowledgeIndex.chunks.slice(0, 4).map((chunk) => (
                  <button
                    type="button"
                    className="evidence-chunk-button"
                    key={chunk.id}
                    onClick={() => {
                      onOpenKnowledgeChunk(chunk);
                    }}
                  >
                    <span>{chunk.title}</span>
                    <small>{chunk.filePath}:{chunk.startLine}</small>
                    <p>{chunk.content}</p>
                  </button>
                ))}
              </div>
            ) : null}
          </article>
        ) : null}
      </div>

      <div className="service-list">
        <div className="service-list-heading-row">
          <div>
            <div className="service-list-heading">Local environment</div>
            {healthCheck ? (
              <time className="service-last-checked" dateTime={healthCheck.checkedAt}>
                Last checked {formatCheckedAt(healthCheck.checkedAt)}
              </time>
            ) : (
              <span className="service-last-checked">{formatCheckedAt(undefined)}</span>
            )}
          </div>
          <button
            type="button"
            className="secondary-button compact"
            aria-label="Recheck local environment"
            disabled={isRefreshingSystem}
            onClick={onRefreshSystem}
          >
            <RefreshCw size={13} />
            {isRefreshingSystem ? "Checking" : "Recheck"}
          </button>
        </div>
        {(healthCheck?.services ?? []).map((service) => (
          <div className={`service-row ${service.status}`} key={service.id}>
            <CircleDot size={13} />
            <div>
              <span>{service.label}</span>
              <small>{service.status}{service.detail ? ` · ${service.detail}` : ""}</small>
            </div>
          </div>
        ))}
        <SetupGuidance ollamaModel={ollamaModel} services={healthCheck?.services ?? []} />
      </div>
    </aside>
  );
}

function buildSeverityFilters(diagnostics: DocumentDiagnostic[]): Array<{
  id: SeverityFilter;
  label: string;
  count: number;
}> {
  const counts = diagnostics.reduce<Record<DocumentDiagnostic["severity"], number>>(
    (result, diagnostic) => ({
      ...result,
      [diagnostic.severity]: result[diagnostic.severity] + 1
    }),
    {
      high: 0,
      info: 0,
      low: 0,
      medium: 0
    }
  );

  return [
    { id: "all", label: "All severity", count: diagnostics.length },
    ...severityOrder.map((severity) => ({
      id: severity,
      label: severity,
      count: counts[severity]
    }))
  ];
}

function buildCategoryFilters(diagnostics: DocumentDiagnostic[]): Array<{
  id: CategoryFilter;
  label: string;
  count: number;
}> {
  const counts = diagnostics.reduce<Record<DocumentDiagnostic["category"], number>>(
    (result, diagnostic) => ({
      ...result,
      [diagnostic.category]: result[diagnostic.category] + 1
    }),
    {
      citation_reference: 0,
      duplicate_label: 0,
      missing_definition: 0,
      section_structure: 0
    }
  );

  return [
    { id: "all", label: "All", count: diagnostics.length },
    { id: "citation_reference", label: "Citations", count: counts.citation_reference },
    { id: "missing_definition", label: "Definitions", count: counts.missing_definition },
    { id: "duplicate_label", label: "Labels", count: counts.duplicate_label },
    { id: "section_structure", label: "Structure", count: counts.section_structure }
  ];
}
