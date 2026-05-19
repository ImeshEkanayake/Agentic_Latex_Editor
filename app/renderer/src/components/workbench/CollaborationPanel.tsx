import { Cloud, GitBranch, RefreshCw, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { ReactElement } from "react";
import type { GitStatus } from "@shared/schemas/git";
import type { CollaborationProvider, CollaborationStatus } from "@shared/schemas/sync";

interface CollaborationPanelProps {
  error: string | null;
  gitStatus: GitStatus | null;
  isRefreshing: boolean;
  onClose: () => void;
  onOpenGitPanel: () => void;
  onRefresh: () => void;
  status: CollaborationStatus | null;
}

const PROVIDER_LABELS: Record<CollaborationProvider, string> = {
  dropbox: "Dropbox",
  github: "Git/GitHub",
  google_drive: "Google Drive",
  icloud: "iCloud Drive",
  local: "Local folder",
  onedrive: "OneDrive"
};

export function CollaborationPanel({
  error,
  gitStatus,
  isRefreshing,
  onClose,
  onOpenGitPanel,
  onRefresh,
  status
}: CollaborationPanelProps): ReactElement {
  const issueCount = status?.externalChanges.length ?? 0;
  const recoveryCount = status?.recoverySnapshots.length ?? 0;
  const hasForeignLock = status?.lock.status === "foreign";
  const StatusIcon = issueCount > 0 || hasForeignLock ? ShieldAlert : ShieldCheck;

  return (
    <div className="settings-overlay" role="presentation">
      <section aria-labelledby="collaboration-panel-title" aria-modal="true" className="collaboration-panel" role="dialog">
        <div className="settings-dialog-heading">
          <div>
            <h2 id="collaboration-panel-title">Sync</h2>
            <span>
              {status
                ? `${PROVIDER_LABELS[status.provider]} · ${issueCount} change signal${issueCount === 1 ? "" : "s"}`
                : "Project collaboration status"}
            </span>
          </div>
          <button
            type="button"
            className="icon-button compact"
            aria-label="Close sync panel"
            disabled={isRefreshing}
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div className="collaboration-status-grid">
          <section className="collaboration-section" aria-label="Sync provider">
            <div className="git-section-heading">
              <Cloud size={16} />
              <strong>Location</strong>
              <button
                type="button"
                className="icon-button compact"
                aria-label="Refresh sync status"
                disabled={isRefreshing}
                onClick={onRefresh}
              >
                <RefreshCw size={14} />
              </button>
            </div>
            <div className="git-status-row">
              <span>Provider</span>
              <strong>{status ? PROVIDER_LABELS[status.provider] : "Unknown"}</strong>
            </div>
            <div className="git-status-row">
              <span>Synced folder</span>
              <strong>{status?.isSyncedFolder ? "Detected" : "Not detected"}</strong>
            </div>
            <div className="git-status-row">
              <span>Last checked</span>
              <strong>{status?.checkedAt ? new Date(status.checkedAt).toLocaleTimeString() : "Not checked"}</strong>
            </div>
          </section>

          <section className="collaboration-section" aria-label="Project lock">
            <div className="git-section-heading">
              <StatusIcon size={16} />
              <strong>Project Lock</strong>
            </div>
            <p className={hasForeignLock ? "collaboration-warning" : "git-muted"}>
              {status?.lock.message ?? "Open a project to create a local collaboration lock."}
            </p>
            {status?.lock.ownerId ? (
              <div className="git-status-row">
                <span>Owner</span>
                <strong>{status.lock.ownerId}</strong>
              </div>
            ) : null}
          </section>

          <section className="collaboration-section" aria-label="GitHub collaboration">
            <div className="git-section-heading">
              <GitBranch size={16} />
              <strong>GitHub</strong>
            </div>
            <div className="git-status-row">
              <span>Repository</span>
              <strong>{gitStatus?.isRepository ? gitStatus.branch ?? "detached" : "Not initialized"}</strong>
            </div>
            <div className="git-status-row">
              <span>Remote</span>
              <strong>{gitStatus?.remotes.find((remote) => remote.name === "origin") ? "Connected" : "Missing"}</strong>
            </div>
            <button type="button" className="secondary-button" onClick={onOpenGitPanel}>
              Open Git
            </button>
          </section>

          <section className="collaboration-section collaboration-wide" aria-label="External change detection">
            <div className="git-section-heading">
              <ShieldAlert size={16} />
              <strong>External Changes</strong>
            </div>
            {status?.externalChanges.length ? (
              <div className="collaboration-list">
                {status.externalChanges.map((change) => (
                  <article className={`collaboration-row ${change.severity}`} key={change.id}>
                    <strong>{change.filePath ?? change.kind.replace(/_/gu, " ")}</strong>
                    <span>{change.message}</span>
                  </article>
                ))}
              </div>
            ) : (
              <p className="git-muted">No external changes detected for the open project snapshot.</p>
            )}
          </section>

          <section className="collaboration-section collaboration-wide" aria-label="Recovery snapshots">
            <div className="git-section-heading">
              <ShieldCheck size={16} />
              <strong>Recovery</strong>
              <span>{recoveryCount} snapshot{recoveryCount === 1 ? "" : "s"}</span>
            </div>
            {status?.recoverySnapshots.length ? (
              <div className="collaboration-list">
                {status.recoverySnapshots.map((snapshot) => (
                  <article className="collaboration-row" key={snapshot.snapshotPath}>
                    <strong>{snapshot.filePath}</strong>
                    <span>{snapshot.reason}</span>
                    <code>{snapshot.snapshotPath}</code>
                  </article>
                ))}
              </div>
            ) : (
              <p className="git-muted">No recovery snapshots have been created.</p>
            )}
          </section>

          <section className="collaboration-section collaboration-wide" aria-label="Collaboration guidance">
            <div className="git-section-heading">
              <ShieldCheck size={16} />
              <strong>Guidance</strong>
            </div>
            <ul className="collaboration-guidance">
              {(status?.guidance ?? ["Open a project to inspect sync and collaboration safety."]).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>

        {error ? (
          <div className="settings-error" role="alert">
            {error}
          </div>
        ) : null}
      </section>
    </div>
  );
}
