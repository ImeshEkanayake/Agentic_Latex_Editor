import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cloud,
  FilePlus2,
  FolderOpen,
  GitBranch,
  Play,
  Save,
  Settings,
  ShieldCheck,
  ShieldQuestion
} from "lucide-react";
import type { ReactElement } from "react";
import type { AppInfo } from "@shared/schemas/system";

interface ToolbarProps {
  appInfo: AppInfo | null;
  bridgeError: string | null;
  hasProject: boolean;
  isBusy: boolean;
  isCompiling: boolean;
  isDirty: boolean;
  syncIssueCount: number;
  onCompileProject: () => void;
  onCreateProject: () => void;
  onOpenCollaborationPanel: () => void;
  onOpenGitPanel: () => void;
  onOpenChat: () => void;
  onOpenProject: () => void;
  onOpenPrivacyPanel: () => void;
  onOpenRuntimeSettings: () => void;
  onSaveProjectAsTemplate: () => void;
  onSaveFile: () => void;
  readyServiceCount: number;
  serviceCount: number;
}

export function Toolbar({
  appInfo,
  bridgeError,
  hasProject,
  isBusy,
  isCompiling,
  isDirty,
  syncIssueCount,
  onCompileProject,
  onCreateProject,
  onOpenCollaborationPanel,
  onOpenGitPanel,
  onOpenChat,
  onOpenProject,
  onOpenPrivacyPanel,
  onOpenRuntimeSettings,
  onSaveProjectAsTemplate,
  onSaveFile,
  readyServiceCount,
  serviceCount
}: ToolbarProps): ReactElement {
  const statusLabel = bridgeError
    ? "Bridge unavailable"
    : `${readyServiceCount}/${Math.max(serviceCount, 1)} services ready`;
  const runtimeStatusClass = bridgeError
    ? "runtime-status runtime-status-error"
    : readyServiceCount < serviceCount
      ? "runtime-status runtime-status-warning"
      : "runtime-status";
  const RuntimeIcon = bridgeError ? ShieldCheck : readyServiceCount < serviceCount ? AlertTriangle : CheckCircle2;

  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <span className="brand-mark">ST</span>
        <div>
          <h1>ScholarTeX</h1>
          <span>File&nbsp;&nbsp;Edit&nbsp;&nbsp;Insert&nbsp;&nbsp;View&nbsp;&nbsp;Format&nbsp;&nbsp;Help</span>
        </div>
      </div>

      <div className="toolbar-document-title">
        {appInfo ? `Local-first paper workspace · v${appInfo.version}` : "Starting desktop services"}
      </div>

      <nav className="toolbar-actions" aria-label="Primary actions">
        <button
          type="button"
          className="icon-button"
          aria-label="Create project"
          disabled={isBusy}
          title="Create project"
          onClick={onCreateProject}
        >
          <FilePlus2 size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Open project"
          disabled={isBusy}
          title="Open project"
          onClick={onOpenProject}
        >
          <FolderOpen size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Save file"
          disabled={isBusy || !isDirty}
          title="Save file (Cmd/Ctrl+S)"
          onClick={onSaveFile}
        >
          <Save size={18} />
        </button>
        <button
          type="button"
          className="secondary-button"
          aria-label="Save project as template"
          disabled={!hasProject || isBusy}
          title="Save project as reusable template"
          onClick={onSaveProjectAsTemplate}
        >
          <FilePlus2 size={17} />
          Template
        </button>
        <button
          type="button"
          className="primary-button"
          aria-label="Compile project"
          disabled={!hasProject || isBusy || isCompiling}
          title="Compile project (Cmd/Ctrl+Enter)"
          onClick={onCompileProject}
        >
          <Play size={17} />
          {isCompiling ? "Compiling" : "Compile"}
        </button>
        <button
          type="button"
          className="secondary-button"
          aria-label="Open AI chat"
          title="AI chat"
          onClick={onOpenChat}
        >
          <Bot size={17} />
          AI Chat
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Sync status"
          title={syncIssueCount > 0 ? `${syncIssueCount} sync signal(s)` : "Sync status"}
          disabled={!hasProject}
          onClick={onOpenCollaborationPanel}
        >
          <Cloud size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Git status"
          title="Git status"
          disabled={!hasProject}
          onClick={onOpenGitPanel}
        >
          <GitBranch size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Privacy controls"
          title="Privacy controls"
          disabled={!hasProject}
          onClick={onOpenPrivacyPanel}
        >
          <ShieldQuestion size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Settings"
          title="Settings"
          onClick={onOpenRuntimeSettings}
        >
          <Settings size={18} />
        </button>
      </nav>

      <div className={runtimeStatusClass}>
        <RuntimeIcon size={16} />
        <span>{statusLabel}</span>
      </div>
    </header>
  );
}
