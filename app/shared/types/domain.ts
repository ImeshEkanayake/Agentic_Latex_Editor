export type Severity = "info" | "low" | "medium" | "high" | "blocking";

export type FeedbackCategory =
  | "compile_error"
  | "latex_warning"
  | "grammar_spelling"
  | "clarity_flow"
  | "missing_definition"
  | "citation_reference"
  | "unsupported_claim"
  | "experiment_inconsistency"
  | "supervisor_concern"
  | "venue_readiness";

export interface SourceRange {
  filePath: string;
  startLine: number;
  endLine: number;
}

export interface Diagnostic {
  id: string;
  severity: Severity;
  category: FeedbackCategory;
  sourceRange: SourceRange;
  message: string;
  suggestedAction?: string;
}

export interface FeedbackItem extends Diagnostic {
  status: "open" | "accepted" | "dismissed" | "resolved" | "stale";
  evidenceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FileTreeNode {
  id: string;
  name: string;
  path: string;
  kind: "file" | "directory";
  children?: FileTreeNode[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  rootPath: string;
  mainFile: string;
  reviewProfile: string;
}
