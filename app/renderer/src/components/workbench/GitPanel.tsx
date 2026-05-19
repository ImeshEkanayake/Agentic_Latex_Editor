import {
  GitBranch,
  GitCommitHorizontal,
  GitCompare,
  Github,
  History,
  RefreshCw,
  RotateCcw,
  UploadCloud,
  X
} from "lucide-react";
import { useState } from "react";
import type { FormEvent, ReactElement } from "react";
import type { GitDiffResult, GitStatus } from "@shared/schemas/git";

interface GitPanelProps {
  activeFilePath: string | null;
  error: string | null;
  gitDiff: GitDiffResult | null;
  gitStatus: GitStatus | null;
  isBusy: boolean;
  notice: string | null;
  onBranch: (branchName: string, create: boolean) => void;
  onClose: () => void;
  onCommit: (message: string) => void;
  onInitialize: () => void;
  onPull: () => void;
  onPush: () => void;
  onRefresh: () => void;
  onRestore: (commitHash: string, filePath: string | null) => void;
  onSelectDiff: (filePath: string | null) => void;
  onSetRemote: (url: string) => void;
}

function snapshotMessage(status: GitStatus | null): string {
  if (!status?.history.length) {
    return "Initial ScholarTeX AI review snapshot.";
  }

  return `ScholarTeX AI review snapshot after ${status.history[0].shortHash}.`;
}

export function GitPanel({
  activeFilePath,
  error,
  gitDiff,
  gitStatus,
  isBusy,
  notice,
  onBranch,
  onClose,
  onCommit,
  onInitialize,
  onPull,
  onPush,
  onRefresh,
  onRestore,
  onSelectDiff,
  onSetRemote
}: GitPanelProps): ReactElement {
  const [branchName, setBranchName] = useState("");
  const [commitMessage, setCommitMessage] = useState("");
  const [remoteUrl, setRemoteUrl] = useState(gitStatus?.remotes[0]?.url ?? "");
  const isRepository = gitStatus?.isRepository ?? false;
  const changedFiles = gitStatus?.files ?? [];

  function submitCommit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmedMessage = commitMessage.trim();

    if (!trimmedMessage) {
      return;
    }

    onCommit(trimmedMessage);
    setCommitMessage("");
  }

  function submitRemote(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmedUrl = remoteUrl.trim();

    if (trimmedUrl) {
      onSetRemote(trimmedUrl);
    }
  }

  function submitBranch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmedBranch = branchName.trim();

    if (trimmedBranch) {
      onBranch(trimmedBranch, true);
      setBranchName("");
    }
  }

  return (
    <div className="settings-overlay" role="presentation">
      <section aria-labelledby="git-panel-title" aria-modal="true" className="git-panel" role="dialog">
        <div className="settings-dialog-heading">
          <div>
            <h2 id="git-panel-title">Git</h2>
            <span>
              {isRepository
                ? `${gitStatus?.branch ?? "detached"} · ${changedFiles.length} changed`
                : "Local project versioning"}
            </span>
          </div>
          <button
            type="button"
            className="icon-button compact"
            aria-label="Close Git panel"
            disabled={isBusy}
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div className="git-panel-grid">
          <section className="git-section" aria-label="Git repository status">
            <div className="git-section-heading">
              <GitBranch size={16} />
              <strong>Status</strong>
              <button
                type="button"
                className="icon-button compact"
                aria-label="Refresh Git status"
                disabled={isBusy}
                onClick={onRefresh}
              >
                <RefreshCw size={14} />
              </button>
            </div>

            {!gitStatus?.isGitAvailable ? (
              <p className="git-muted">Git is not available on PATH.</p>
            ) : !isRepository ? (
              <div className="git-empty">
                <p>This project is not versioned yet.</p>
                <button type="button" className="primary-button" disabled={isBusy} onClick={onInitialize}>
                  Initialize Git
                </button>
              </div>
            ) : (
              <>
                <div className="git-status-row">
                  <span>Branch</span>
                  <strong>{gitStatus?.branch ?? "detached"}</strong>
                </div>
                <div className="git-status-row">
                  <span>Sync</span>
                  <strong>
                    ahead {gitStatus?.ahead ?? 0} · behind {gitStatus?.behind ?? 0}
                  </strong>
                </div>
                {gitStatus?.hasConflicts ? (
                  <div className="git-conflict" role="alert">
                    Merge conflicts detected. Resolve conflicted files before committing.
                  </div>
                ) : null}
                <div className="git-file-list" aria-label="Changed files">
                  {changedFiles.length > 0 ? (
                    changedFiles.map((file) => (
                      <button
                        type="button"
                        className={`git-file-row ${file.kind}`}
                        key={`${file.kind}-${file.path}`}
                        onClick={() => {
                          onSelectDiff(file.path);
                        }}
                      >
                        <span>{file.kind}</span>
                        <strong>{file.path}</strong>
                      </button>
                    ))
                  ) : (
                    <p className="git-muted">Working tree clean.</p>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="git-section" aria-label="Commit changes">
            <div className="git-section-heading">
              <GitCommitHorizontal size={16} />
              <strong>Commit</strong>
            </div>
            <form className="git-form" onSubmit={submitCommit}>
              <label className="settings-field">
                <span>Commit message</span>
                <textarea
                  aria-label="Commit message"
                  maxLength={500}
                  value={commitMessage}
                  disabled={!isRepository || isBusy || gitStatus?.hasConflicts}
                  onChange={(event) => {
                    setCommitMessage(event.target.value);
                  }}
                />
              </label>
              <small>{snapshotMessage(gitStatus)}</small>
              <button
                type="submit"
                className="primary-button"
                disabled={!isRepository || isBusy || !commitMessage.trim() || gitStatus?.hasConflicts}
              >
                Commit Changes
              </button>
            </form>
          </section>

          <section className="git-section" aria-label="Branch and remote">
            <div className="git-section-heading">
              <Github size={16} />
              <strong>GitHub</strong>
            </div>
            <form className="git-form" onSubmit={submitRemote}>
              <label className="settings-field">
                <span>Origin remote</span>
                <input
                  aria-label="GitHub remote URL"
                  maxLength={500}
                  value={remoteUrl}
                  disabled={!isRepository || isBusy}
                  placeholder="https://github.com/user/repo.git"
                  onChange={(event) => {
                    setRemoteUrl(event.target.value);
                  }}
                />
              </label>
              <button type="submit" className="secondary-button" disabled={!isRepository || isBusy || !remoteUrl.trim()}>
                Connect GitHub
              </button>
            </form>

            <form className="git-form" onSubmit={submitBranch}>
              <label className="settings-field">
                <span>New branch</span>
                <input
                  aria-label="New branch name"
                  maxLength={160}
                  value={branchName}
                  disabled={!isRepository || isBusy}
                  placeholder="paper-revision"
                  onChange={(event) => {
                    setBranchName(event.target.value);
                  }}
                />
              </label>
              <button type="submit" className="secondary-button" disabled={!isRepository || isBusy || !branchName.trim()}>
                Create Branch
              </button>
            </form>

            <div className="git-sync-actions">
              <button type="button" className="secondary-button" disabled={!isRepository || isBusy} onClick={onPull}>
                <RefreshCw size={14} />
                Pull
              </button>
              <button type="button" className="secondary-button" disabled={!isRepository || isBusy} onClick={onPush}>
                <UploadCloud size={14} />
                Push
              </button>
            </div>
          </section>

          <section className="git-section git-wide" aria-label="Diff viewer">
            <div className="git-section-heading">
              <GitCompare size={16} />
              <strong>Diff</strong>
              <button
                type="button"
                className="secondary-button compact"
                disabled={!isRepository || isBusy}
                onClick={() => {
                  onSelectDiff(null);
                }}
              >
                Full Diff
              </button>
            </div>
            <pre className="git-diff-preview">
              {gitDiff?.diff ?? "Select a changed file to inspect the diff."}
            </pre>
          </section>

          <section className="git-section git-wide" aria-label="Project history timeline">
            <div className="git-section-heading">
              <History size={16} />
              <strong>History</strong>
            </div>
            <div className="git-history-list">
              {gitStatus?.history.length ? (
                gitStatus.history.map((commit) => (
                  <article className="git-history-row" key={commit.hash}>
                    <div>
                      <strong>{commit.subject}</strong>
                      <span>
                        {commit.shortHash} · {commit.author} · {commit.date}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="secondary-button compact"
                      disabled={isBusy}
                      onClick={() => {
                        onRestore(commit.hash, activeFilePath);
                      }}
                    >
                      <RotateCcw size={13} />
                      Restore {activeFilePath ? "File" : "Project"}
                    </button>
                  </article>
                ))
              ) : (
                <p className="git-muted">No commits yet.</p>
              )}
            </div>
          </section>
        </div>

        {error ? <div className="settings-error" role="alert">{error}</div> : null}
        {notice ? <div className="settings-info" role="status">{notice}</div> : null}
      </section>
    </div>
  );
}
