import type { ReactElement } from "react";
import type { AdvancedReviewReport } from "@shared/schemas/advancedReview";
import type { ChatAgentMode, ChatMessage } from "@shared/schemas/chat";
import type { CompileDiagnostic, CompileResult } from "@shared/schemas/compile";
import type { DocumentDiagnostic, DocumentIndex, DocumentSection } from "@shared/schemas/document";
import type { GitDiffResult, GitStatus } from "@shared/schemas/git";
import type { KnowledgeChunk, KnowledgeIndex } from "@shared/schemas/knowledge";
import type { PdfPreviewData } from "@shared/schemas/pdf";
import type { ClearableLocalDataArtifactKind, LocalDataStatus } from "@shared/schemas/privacy";
import type { ProjectTemplateId, ProjectTemplateSummary, ProjectWorkspace } from "@shared/schemas/project";
import type { ReviewerProfile, ReviewerProfileId } from "@shared/schemas/reviewerProfile";
import type { SupervisorApplyEditResult, SupervisorSuggestedEdit } from "@shared/schemas/supervisor";
import type { AppInfo, HealthCheck, RuntimeSettings } from "@shared/schemas/system";
import type { CollaborationStatus } from "@shared/schemas/sync";
import type { OfficialTemplateCacheEntry } from "@shared/schemas/templateSource";
import { BottomPanel } from "./workbench/BottomPanel";
import { CollaborationPanel } from "./workbench/CollaborationPanel";
import type { SaveConflict } from "./workbench/BottomPanel";
import { EditorPane } from "./workbench/EditorPane";
import type { EditorLineMarker } from "./workbench/EditorPane";
import { FeedbackPanel } from "./workbench/FeedbackPanel";
import { GitPanel } from "./workbench/GitPanel";
import { PrivacyPanel } from "./workbench/PrivacyPanel";
import { ProjectTree } from "./workbench/ProjectTree";
import { RightPane } from "./workbench/RightPane";
import type { RightPaneMode } from "./workbench/RightPane";
import { RuntimeSettingsDialog } from "./workbench/RuntimeSettingsDialog";
import { TemplateDialog } from "./workbench/TemplateDialog";
import { Toolbar } from "./workbench/Toolbar";

export interface WorkbenchProps {
  appInfo: AppInfo | null;
  activeFilePath: string | null;
  applyingSuggestedEditIds: string[];
  chatMessages: ChatMessage[];
  healthCheck: HealthCheck | null;
  runtimeSettings: RuntimeSettings | null;
  bridgeError: string | null;
  fileContent: string;
  compileError: string | null;
  compileResult: CompileResult | null;
  documentError: string | null;
  documentIndex: DocumentIndex | null;
  gitDiff: GitDiffResult | null;
  gitError: string | null;
  gitNotice: string | null;
  gitStatus: GitStatus | null;
  collaborationError: string | null;
  collaborationStatus: CollaborationStatus | null;
  localDataError: string | null;
  localDataNotice: string | null;
  localDataStatus: LocalDataStatus | null;
  knowledgeError: string | null;
  knowledgeIndex: KnowledgeIndex | null;
  isDirty: boolean;
  isCompiling: boolean;
  isIndexingDocument: boolean;
  isIndexingKnowledge: boolean;
  isExportingAdvancedReview: boolean;
  isRunningAdvancedReview: boolean;
  isPdfLoading: boolean;
  isProjectBusy: boolean;
  isCachingTemplates: boolean;
  isImportingGitHubTemplate: boolean;
  isImportingTemplate: boolean;
  isGitBusy: boolean;
  isGitPanelOpen: boolean;
  isCollaborationPanelOpen: boolean;
  isPrivacyPanelOpen: boolean;
  isRefreshingCollaboration: boolean;
  isRefreshingLocalData: boolean;
  isRefreshingTemplateCache: boolean;
  isRefreshingSystem: boolean;
  isRuntimeSettingsOpen: boolean;
  isReviewingChat: boolean;
  isSavingRuntimeSettings: boolean;
  isTemplateDialogOpen: boolean;
  lineJumpRequest: { filePath: string; line: number; requestedAt: number } | null;
  lineMarkers: EditorLineMarker[];
  profileChecklistDraft: string;
  reviewerProfiles: readonly ReviewerProfile[];
  selectedReviewProfileId: ReviewerProfileId;
  onCompileProject: () => void;
  onApplySuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onExportAdvancedReview: (report: AdvancedReviewReport) => void;
  onCreateProject: () => void;
  onFileContentChange: (content: string) => void;
  onFilePasteText: (textLength: number) => void;
  onGitBranch: (branchName: string, create: boolean) => void;
  onGitCommit: (message: string) => void;
  onGitInitialize: () => void;
  onGitPull: () => void;
  onGitPush: () => void;
  onGitRefresh: () => void;
  onGitRestore: (commitHash: string, filePath: string | null) => void;
  onGitSelectDiff: (filePath: string | null) => void;
	  onGitSetRemote: (url: string) => void;
	  onOpenChat: () => void;
  onOpenCollaborationPanel: () => void;
  onOpenGitPanel: () => void;
  onOpenProject: () => void;
  onOpenPrivacyPanel: () => void;
  onOpenRuntimeSettings: () => void;
  onCloseRuntimeSettings: () => void;
  onCloseCollaborationPanel: () => void;
  onClosePrivacyPanel: () => void;
  onCloseGitPanel: () => void;
  onCloseTemplateDialog: () => void;
  onCacheTemplates: () => void;
  onImportTemplateFromGitHub: () => void;
  onImportTemplateZip: () => void;
  onCreateProjectDirectory: () => void;
  onCreateProjectFile: () => void;
  onCreateProjectFromTemplate: (templateId: ProjectTemplateId) => void;
  onDeleteProjectEntry: (filePath: string) => void;
  onRenameProjectEntry: (filePath: string) => void;
  onRefreshTemplateCache: () => void;
  onSaveFile: () => void;
  onOpenDocumentDiagnostic: (diagnostic: DocumentDiagnostic) => void;
  onOpenDiagnostic: (diagnostic: CompileDiagnostic) => void;
  onOpenKnowledgeChunk: (chunk: KnowledgeChunk) => void;
  onOpenSection: (section: DocumentSection) => void;
  onOpenSuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onProfileChecklistChange: (checklist: string) => void;
  onRefreshDocumentIndex: () => void;
  onRefreshCollaborationStatus: () => void;
  onRefreshLocalDataStatus: () => void;
  onRefreshSystem: () => void;
  onRightPaneModeChange: (mode: RightPaneMode) => void;
  onRunAdvancedReview: () => void;
  onClearLocalData: (kinds: ClearableLocalDataArtifactKind[]) => void;
  onExportLocalDataManifest: () => void;
  onExportAuthorshipReport: () => void;
  onReviewProfileChange: (profileId: ReviewerProfileId) => void;
  onSaveProjectAsTemplate: () => void;
  onSaveRuntimeSettings: (settings: RuntimeSettings) => void;
  onSendChatMessage: (content: string, agentMode: ChatAgentMode) => void;
  onSelectFile: (filePath: string) => void;
  pdfError: string | null;
  pdfPreview: PdfPreviewData | null;
  project: ProjectWorkspace | null;
  projectError: string | null;
  projectNotice: string | null;
  readyServiceCount: number;
  rightPaneMode: RightPaneMode;
  runtimeSettingsError: string | null;
  saveConflict: SaveConflict | null;
  suggestedEditStatuses: Record<string, Pick<SupervisorApplyEditResult, "status" | "message" | "validation">>;
  templateCacheNotice: string | null;
  templateError: string | null;
  templateCacheEntries: OfficialTemplateCacheEntry[];
  templates: ProjectTemplateSummary[];
  onKeepEditingConflict: () => void;
  onOverwriteConflict: () => void;
  onReloadConflict: () => void;
}

export function Workbench({
  appInfo,
  activeFilePath,
  applyingSuggestedEditIds,
  chatMessages,
  healthCheck,
  runtimeSettings,
  bridgeError,
  fileContent,
  compileError,
  compileResult,
  documentError,
  documentIndex,
  gitDiff,
  gitError,
	  gitNotice,
  gitStatus,
  collaborationError,
  collaborationStatus,
  localDataError,
  localDataNotice,
  localDataStatus,
  knowledgeError,
  knowledgeIndex,
  isDirty,
  isCompiling,
  isIndexingDocument,
  isIndexingKnowledge,
  isExportingAdvancedReview,
  isRunningAdvancedReview,
  isPdfLoading,
  isProjectBusy,
  isCachingTemplates,
  isImportingGitHubTemplate,
  isImportingTemplate,
	  isGitBusy,
  isGitPanelOpen,
  isCollaborationPanelOpen,
  isPrivacyPanelOpen,
  isRefreshingCollaboration,
  isRefreshingLocalData,
  isRefreshingTemplateCache,
  isRefreshingSystem,
  isRuntimeSettingsOpen,
  isReviewingChat,
  isSavingRuntimeSettings,
  isTemplateDialogOpen,
  lineJumpRequest,
  lineMarkers,
  profileChecklistDraft,
  reviewerProfiles,
  selectedReviewProfileId,
  onApplySuggestedEdit,
  onExportAdvancedReview,
  onCompileProject,
  onCreateProject,
  onFileContentChange,
  onFilePasteText,
  onGitBranch,
  onGitCommit,
  onGitInitialize,
  onGitPull,
  onGitPush,
  onGitRefresh,
  onGitRestore,
  onGitSelectDiff,
	  onGitSetRemote,
	  onOpenChat,
  onOpenCollaborationPanel,
  onOpenGitPanel,
  onOpenProject,
  onOpenPrivacyPanel,
  onOpenRuntimeSettings,
  onCloseRuntimeSettings,
  onCloseCollaborationPanel,
  onClosePrivacyPanel,
  onCloseGitPanel,
  onCloseTemplateDialog,
  onCacheTemplates,
  onImportTemplateFromGitHub,
  onImportTemplateZip,
  onCreateProjectDirectory,
  onCreateProjectFile,
  onCreateProjectFromTemplate,
  onDeleteProjectEntry,
  onRenameProjectEntry,
  onRefreshTemplateCache,
  onSaveFile,
  onOpenDocumentDiagnostic,
  onOpenDiagnostic,
  onOpenKnowledgeChunk,
  onOpenSection,
  onOpenSuggestedEdit,
  onProfileChecklistChange,
  onRefreshDocumentIndex,
  onRefreshCollaborationStatus,
  onRefreshLocalDataStatus,
  onRefreshSystem,
  onRightPaneModeChange,
  onRunAdvancedReview,
  onClearLocalData,
  onExportLocalDataManifest,
  onExportAuthorshipReport,
  onReviewProfileChange,
  onSaveProjectAsTemplate,
  onSaveRuntimeSettings,
  onSendChatMessage,
  onSelectFile,
  pdfError,
  pdfPreview,
  project,
  projectError,
  projectNotice,
  readyServiceCount,
  rightPaneMode,
  runtimeSettingsError,
  saveConflict,
  suggestedEditStatuses,
  templateCacheNotice,
  templateError,
  templateCacheEntries,
  templates,
  onKeepEditingConflict,
  onOverwriteConflict,
  onReloadConflict
}: WorkbenchProps): ReactElement {
  return (
    <main className="workbench-shell">
      <Toolbar
        appInfo={appInfo}
        bridgeError={bridgeError}
        isBusy={isProjectBusy}
        isCompiling={isCompiling}
        isDirty={isDirty}
        hasProject={Boolean(project)}
        onCompileProject={onCompileProject}
        onCreateProject={onCreateProject}
        onOpenCollaborationPanel={onOpenCollaborationPanel}
        onOpenGitPanel={onOpenGitPanel}
        onOpenChat={onOpenChat}
        onOpenProject={onOpenProject}
        onOpenPrivacyPanel={onOpenPrivacyPanel}
        onOpenRuntimeSettings={onOpenRuntimeSettings}
        onSaveProjectAsTemplate={onSaveProjectAsTemplate}
        onSaveFile={onSaveFile}
        readyServiceCount={readyServiceCount}
        serviceCount={healthCheck?.services.length ?? 0}
        syncIssueCount={collaborationStatus?.externalChanges.length ?? 0}
      />
      <section className="workbench-grid" aria-label="ScholarTeX workbench">
        <ProjectTree
          activeFilePath={activeFilePath}
          documentSections={documentIndex?.sections ?? []}
          fileTree={project?.fileTree ?? []}
          onCreateDirectory={onCreateProjectDirectory}
          onCreateFile={onCreateProjectFile}
          onDeleteEntry={onDeleteProjectEntry}
          onRenameEntry={onRenameProjectEntry}
          onSelectSection={onOpenSection}
          onSelectFile={onSelectFile}
          project={project}
        />
        <EditorPane
          activeFilePath={activeFilePath}
          content={fileContent}
          isDirty={isDirty}
          isProjectBusy={isProjectBusy}
          lineJumpRequest={lineJumpRequest}
          lineMarkers={lineMarkers}
          onChange={onFileContentChange}
          onCompile={onCompileProject}
          onPasteText={onFilePasteText}
          onSave={onSaveFile}
          project={project}
        />
        <RightPane
          activeFilePath={activeFilePath}
          applyingSuggestedEditIds={applyingSuggestedEditIds}
          chatMessages={chatMessages}
          compileResult={compileResult}
          documentIndex={documentIndex}
          isExportingAdvancedReview={isExportingAdvancedReview}
          isPdfLoading={isPdfLoading}
          isRunningAdvancedReview={isRunningAdvancedReview}
          isReviewingChat={isReviewingChat}
          mode={rightPaneMode}
          profileChecklistDraft={profileChecklistDraft}
          reviewerProfiles={reviewerProfiles}
          selectedReviewProfileId={selectedReviewProfileId}
          onModeChange={onRightPaneModeChange}
          onApplySuggestedEdit={onApplySuggestedEdit}
          onExportAdvancedReview={onExportAdvancedReview}
          onSendChatMessage={onSendChatMessage}
          onOpenSuggestedEdit={onOpenSuggestedEdit}
          onOpenValidationDiagnostic={onOpenDiagnostic}
          onProfileChecklistChange={onProfileChecklistChange}
          onRunAdvancedReview={onRunAdvancedReview}
          onReviewProfileChange={onReviewProfileChange}
          pdfError={pdfError}
          pdfPreview={pdfPreview}
          suggestedEditStatuses={suggestedEditStatuses}
        />
        <FeedbackPanel
          documentError={documentError}
          documentIndex={documentIndex}
          healthCheck={healthCheck}
          isIndexingDocument={isIndexingDocument}
          isIndexingKnowledge={isIndexingKnowledge}
          isRefreshingSystem={isRefreshingSystem}
          knowledgeError={knowledgeError}
          knowledgeIndex={knowledgeIndex}
          ollamaModel={runtimeSettings?.ollamaModel ?? "llama3.1:8b"}
          onOpenDiagnostic={onOpenDocumentDiagnostic}
          onOpenKnowledgeChunk={onOpenKnowledgeChunk}
          onRefresh={onRefreshDocumentIndex}
          onRefreshSystem={onRefreshSystem}
          refreshDisabled={!project}
        />
        <BottomPanel
          bridgeError={bridgeError}
          compileError={compileError}
          compileResult={compileResult}
          onKeepEditingConflict={onKeepEditingConflict}
          onOpenDiagnostic={onOpenDiagnostic}
          onOverwriteConflict={onOverwriteConflict}
          onReloadConflict={onReloadConflict}
          projectError={projectError}
          projectNotice={projectNotice}
          saveConflict={saveConflict}
        />
      </section>
      {isRuntimeSettingsOpen ? (
        <RuntimeSettingsDialog
          error={runtimeSettingsError}
          isSaving={isSavingRuntimeSettings}
          onClose={onCloseRuntimeSettings}
          onSave={onSaveRuntimeSettings}
          settings={runtimeSettings}
        />
      ) : null}
	      {isGitPanelOpen ? (
        <GitPanel
          activeFilePath={activeFilePath}
          error={gitError}
          gitDiff={gitDiff}
          gitStatus={gitStatus}
          isBusy={isGitBusy}
          notice={gitNotice}
          onBranch={onGitBranch}
          onClose={onCloseGitPanel}
          onCommit={onGitCommit}
          onInitialize={onGitInitialize}
          onPull={onGitPull}
          onPush={onGitPush}
          onRefresh={onGitRefresh}
          onRestore={onGitRestore}
          onSelectDiff={onGitSelectDiff}
          onSetRemote={onGitSetRemote}
        />
      ) : null}
      {isCollaborationPanelOpen ? (
        <CollaborationPanel
          error={collaborationError}
          gitStatus={gitStatus}
          isRefreshing={isRefreshingCollaboration}
          onClose={onCloseCollaborationPanel}
          onOpenGitPanel={onOpenGitPanel}
          onRefresh={onRefreshCollaborationStatus}
          status={collaborationStatus}
        />
      ) : null}
      {isPrivacyPanelOpen ? (
        <PrivacyPanel
          error={localDataError}
          isBusy={isRefreshingLocalData}
          notice={localDataNotice}
          onClearLocalData={onClearLocalData}
          onClose={onClosePrivacyPanel}
          onExportAuthorshipReport={onExportAuthorshipReport}
          onExportManifest={onExportLocalDataManifest}
          onRefresh={onRefreshLocalDataStatus}
          status={localDataStatus}
        />
      ) : null}
      {isTemplateDialogOpen ? (
        <TemplateDialog
          error={templateError}
          isBusy={isProjectBusy}
          isCachingTemplates={isCachingTemplates}
          isImportingGitHubTemplate={isImportingGitHubTemplate}
          isImportingTemplate={isImportingTemplate}
          isRefreshingCache={isRefreshingTemplateCache}
          notice={templateCacheNotice}
          onCacheTemplates={onCacheTemplates}
          onClose={onCloseTemplateDialog}
          onCreate={onCreateProjectFromTemplate}
          onImportTemplateFromGitHub={onImportTemplateFromGitHub}
          onImportTemplateZip={onImportTemplateZip}
          onRefreshCache={onRefreshTemplateCache}
          templateCacheEntries={templateCacheEntries}
          templates={templates}
        />
      ) : null}
    </main>
  );
}
