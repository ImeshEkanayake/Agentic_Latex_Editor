import { AlertTriangle, CheckCircle2, Download, ListChecks } from "lucide-react";
import type { ReactElement } from "react";
import type { AdvancedReviewReport } from "@shared/schemas/advancedReview";

interface AdvancedReviewReportViewProps {
  isExporting: boolean;
  onExport: (report: AdvancedReviewReport) => void;
  report: AdvancedReviewReport;
}

export function AdvancedReviewReportView({
  isExporting,
  onExport,
  report
}: AdvancedReviewReportViewProps): ReactElement {
  const highRiskCount = report.issues.filter((issue) => issue.severity === "high").length;

  return (
    <section className="advanced-review-report" aria-label="Submission readiness report">
      <div className={`advanced-review-summary ${report.status}`}>
        <div>
          <span>{report.profileName}</span>
          <strong>{report.readinessScore.overall}/100 readiness</strong>
        </div>
        {highRiskCount > 0 ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}
      </div>

      <div className="advanced-review-score-grid">
        <div>
          <span>Flow</span>
          <strong>{report.readinessScore.flow}</strong>
        </div>
        <div>
          <span>Evidence</span>
          <strong>{report.readinessScore.evidence}</strong>
        </div>
        <div>
          <span>Venue</span>
          <strong>{report.readinessScore.venueReadiness}</strong>
        </div>
      </div>

      <div className="advanced-review-section">
        <h3>Checks</h3>
        {report.checks.map((check) => (
          <article className={`advanced-review-check ${check.status}`} key={check.id}>
            <span>{check.status}</span>
            <strong>{check.title}</strong>
            <p>{check.summary}</p>
          </article>
        ))}
      </div>

      <div className="advanced-review-section">
        <h3>Reviewer Risks</h3>
        <ul>
          {report.reviewerRisks.slice(0, 5).map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </div>

      <div className="advanced-review-section">
        <h3>Claim Evidence</h3>
        {report.claimEvidenceMap.slice(0, 5).map((claim) => (
          <article className={`claim-evidence-row ${claim.status}`} key={claim.id}>
            <span>{claim.status}</span>
            <p>{claim.claim}</p>
            <small>
              {claim.filePath}:{claim.line} · {claim.evidence.length} evidence link
              {claim.evidence.length === 1 ? "" : "s"}
            </small>
          </article>
        ))}
      </div>

      <div className="advanced-review-section">
        <h3>Revision Plan</h3>
        <ol>
          {report.revisionPlan.slice(0, 6).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </div>

      <div className="advanced-review-actions">
        <button
          type="button"
          className="secondary-button compact"
          disabled={isExporting || report.status !== "success"}
          onClick={() => {
            onExport(report);
          }}
        >
          <Download size={14} />
          {isExporting ? "Exporting" : "Export"}
        </button>
        <span>
          <ListChecks size={13} />
          {report.issues.length} issue{report.issues.length === 1 ? "" : "s"}
        </span>
      </div>
    </section>
  );
}
