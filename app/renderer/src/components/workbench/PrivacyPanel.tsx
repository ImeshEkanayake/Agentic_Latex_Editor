import { Download, RefreshCw, ShieldCheck, Trash2, X } from "lucide-react";
import type { ReactElement } from "react";
import type { ClearableLocalDataArtifactKind, LocalDataStatus } from "@shared/schemas/privacy";

interface PrivacyPanelProps {
  error: string | null;
  isBusy: boolean;
  notice: string | null;
  onClearLocalData: (kinds: ClearableLocalDataArtifactKind[]) => void;
  onClose: () => void;
  onExportAuthorshipReport: () => void;
  onExportManifest: () => void;
  onRefresh: () => void;
  status: LocalDataStatus | null;
}

const GENERATED_CACHE_KINDS: ClearableLocalDataArtifactKind[] = ["document_index", "project_lock", "review_cache"];
const RECOVERY_KIND: ClearableLocalDataArtifactKind[] = ["recovery"];

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PrivacyPanel({
  error,
  isBusy,
  notice,
  onClearLocalData,
  onClose,
  onExportAuthorshipReport,
  onExportManifest,
  onRefresh,
  status
}: PrivacyPanelProps): ReactElement {
  return (
    <div className="settings-overlay" role="presentation">
      <section aria-labelledby="privacy-panel-title" aria-modal="true" className="privacy-panel" role="dialog">
        <div className="settings-dialog-heading">
          <div>
            <h2 id="privacy-panel-title">Privacy</h2>
            <span>{status ? `${formatBytes(status.totalBytes)} local metadata` : "Local project data controls"}</span>
          </div>
          <button
            type="button"
            className="icon-button compact"
            aria-label="Close privacy panel"
            disabled={isBusy}
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div className="privacy-actions">
          <button type="button" className="secondary-button" disabled={isBusy} onClick={onRefresh}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <button type="button" className="secondary-button" disabled={!status || isBusy} onClick={onExportManifest}>
            <Download size={14} />
            Export Manifest
          </button>
          <button type="button" className="secondary-button" disabled={!status || isBusy} onClick={onExportAuthorshipReport}>
            <Download size={14} />
            Authorship Report
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={!status || isBusy}
            onClick={() => {
              onClearLocalData(GENERATED_CACHE_KINDS);
            }}
          >
            <Trash2 size={14} />
            Clear Caches
          </button>
          <button
            type="button"
            className="secondary-button danger"
            disabled={!status || isBusy}
            onClick={() => {
              onClearLocalData(RECOVERY_KIND);
            }}
          >
            <Trash2 size={14} />
            Clear Recovery
          </button>
        </div>

        <div className="privacy-grid">
          <section className="privacy-section privacy-wide" aria-label="Local privacy notes">
            <div className="git-section-heading">
              <ShieldCheck size={16} />
              <strong>Local Data Policy</strong>
            </div>
            <ul className="collaboration-guidance">
              {(status?.privacyNotes ?? ["Open a project to inspect local data storage."]).map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>

          <section className="privacy-section privacy-wide" aria-label="Local data artifacts">
            <div className="git-section-heading">
              <ShieldCheck size={16} />
              <strong>Artifacts</strong>
              <span>{status?.checkedAt ? new Date(status.checkedAt).toLocaleTimeString() : "Not checked"}</span>
            </div>
            <div className="privacy-artifact-list">
              {status?.artifacts.map((artifact) => (
                <article className={artifact.exists ? "privacy-artifact-row" : "privacy-artifact-row muted"} key={artifact.kind}>
                  <div>
                    <strong>{artifact.label}</strong>
                    <span>{artifact.path}</span>
                  </div>
                  <span>{artifact.exists ? `${artifact.fileCount} file(s)` : "Missing"}</span>
                  <span>{formatBytes(artifact.byteSize)}</span>
                  <span>{artifact.canClear ? "Clearable" : "Preserved"}</span>
                </article>
              )) ?? <p className="git-muted">No project data status loaded.</p>}
            </div>
          </section>
        </div>

        {error ? (
          <div className="settings-error" role="alert">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="settings-info" role="status">
            {notice}
          </div>
        ) : null}
      </section>
    </div>
  );
}
