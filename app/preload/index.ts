import { contextBridge, ipcRenderer } from "electron";
import { IPC_CHANNELS } from "../shared/ipc/channels";
import type {
  AdvancedReviewExportInput,
  AdvancedReviewExportResult,
  AdvancedReviewInput,
  AdvancedReviewReport
} from "../shared/schemas/advancedReview";
import type {
  AuthorshipAuditEventInput,
  AuthorshipAuditRecordResult,
  AuthorshipReport,
  AuthorshipReportExportResult,
  AuthorshipReportInput
} from "../shared/schemas/authorship";
import type { CompileInput, CompileResult, LatexmkStatus } from "../shared/schemas/compile";
import type { DocumentIndex, DocumentIndexInput } from "../shared/schemas/document";
import type {
  GitBranchInput,
  GitCommitInput,
  GitDiffInput,
  GitDiffResult,
  GitOperationResult,
  GitRemoteInput,
  GitRestoreInput,
  GitRootInput,
  GitStatus,
  GitSyncInput
} from "../shared/schemas/git";
import type {
  KnowledgeIndex,
  KnowledgeIndexInput,
  KnowledgeRetrieveInput,
  KnowledgeRetrieveResult
} from "../shared/schemas/knowledge";
import type { PdfPreviewData, PdfPreviewInput } from "../shared/schemas/pdf";
import type {
  ClearLocalDataInput,
  ClearLocalDataResult,
  ExportLocalDataManifestInput,
  ExportLocalDataManifestResult,
  LocalDataStatus,
  LocalDataStatusInput
} from "../shared/schemas/privacy";
import type {
  CreateProjectEntryInput,
  CreateProjectFromTemplateDialogInput,
  DeleteProjectEntryInput,
  ImportProjectFromGitHubInput,
  ProjectDialogResult,
  ProjectFileContent,
  ProjectTemplateSummary,
  ProjectWorkspace,
  ReadProjectFileInput,
  RenameProjectEntryInput,
  SaveProjectAsTemplateInput,
  SaveProjectFileInput
} from "../shared/schemas/project";
import type {
  OllamaStatus,
  SupervisorApplyEditInput,
  SupervisorApplyEditResult,
  SupervisorReviewInput,
  SupervisorReviewResult
} from "../shared/schemas/supervisor";
import type { AppInfo, HealthCheck, RuntimeSettings } from "../shared/schemas/system";
import type { CollaborationStatus, CollaborationStatusInput } from "../shared/schemas/sync";
import type {
  OfficialTemplateCacheRefreshInput,
  OfficialTemplateCacheRefreshResult,
  OfficialTemplateCacheStatus
} from "../shared/schemas/templateSource";

const latexAiApi = {
  advancedReview: {
    export: (input: AdvancedReviewExportInput): Promise<AdvancedReviewExportResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.advancedReviewExport, input),
    run: (input: AdvancedReviewInput): Promise<AdvancedReviewReport> =>
      ipcRenderer.invoke(IPC_CHANNELS.advancedReviewRun, input)
  },
  authorship: {
    exportReport: (input: AuthorshipReportInput): Promise<AuthorshipReportExportResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.authorshipExportReport, input),
    recordEvent: (input: AuthorshipAuditEventInput): Promise<AuthorshipAuditRecordResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.authorshipRecordEvent, input),
    report: (input: AuthorshipReportInput): Promise<AuthorshipReport> =>
      ipcRenderer.invoke(IPC_CHANNELS.authorshipReport, input)
  },
  compile: {
    checkLatexmk: (): Promise<LatexmkStatus> => ipcRenderer.invoke(IPC_CHANNELS.compileCheckLatexmk),
    project: (input: CompileInput): Promise<CompileResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.compileProject, input)
  },
  documents: {
    reindex: (input: DocumentIndexInput): Promise<DocumentIndex> =>
      ipcRenderer.invoke(IPC_CHANNELS.documentReindex, input)
  },
  git: {
    branch: (input: GitBranchInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitBranch, input),
    commit: (input: GitCommitInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitCommit, input),
    diff: (input: GitDiffInput): Promise<GitDiffResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitDiff, input),
    init: (input: GitRootInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitInit, input),
    pull: (input: GitSyncInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitPull, input),
    push: (input: GitSyncInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitPush, input),
    restore: (input: GitRestoreInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitRestore, input),
    setRemote: (input: GitRemoteInput): Promise<GitOperationResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitSetRemote, input),
    status: (input: GitRootInput): Promise<GitStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.gitStatus, input)
  },
  knowledge: {
    reindex: (input: KnowledgeIndexInput): Promise<KnowledgeIndex> =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeReindex, input),
    retrieve: (input: KnowledgeRetrieveInput): Promise<KnowledgeRetrieveResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeRetrieve, input)
  },
  pdf: {
    readPreview: (input: PdfPreviewInput): Promise<PdfPreviewData> =>
      ipcRenderer.invoke(IPC_CHANNELS.pdfReadPreview, input)
  },
  privacy: {
    clearLocalData: (input: ClearLocalDataInput): Promise<ClearLocalDataResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.privacyClearLocalData, input),
    exportLocalDataManifest: (
      input: ExportLocalDataManifestInput
    ): Promise<ExportLocalDataManifestResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.privacyExportLocalDataManifest, input),
    localDataStatus: (input: LocalDataStatusInput): Promise<LocalDataStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.privacyLocalDataStatus, input)
  },
  projects: {
    createFromDialog: (input: CreateProjectFromTemplateDialogInput): Promise<ProjectDialogResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectCreateFromDialog, input),
    createEntry: (input: CreateProjectEntryInput): Promise<ProjectWorkspace> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectCreateEntry, input),
    deleteEntry: (input: DeleteProjectEntryInput): Promise<ProjectWorkspace> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectDeleteEntry, input),
    importTemplateFromGitHub: (input: ImportProjectFromGitHubInput): Promise<ProjectDialogResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectImportTemplateFromGitHub, input),
    importTemplateZipFromDialog: (): Promise<ProjectDialogResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectImportTemplateZipFromDialog),
    listTemplateCacheStatus: (): Promise<OfficialTemplateCacheStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectListTemplateCacheStatus),
    listTemplates: (): Promise<ProjectTemplateSummary[]> => ipcRenderer.invoke(IPC_CHANNELS.projectListTemplates),
    openFromDialog: (): Promise<ProjectDialogResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectOpenFromDialog),
    readFile: (input: ReadProjectFileInput): Promise<ProjectFileContent> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectReadFile, input),
    refreshTemplateCache: (
      input: OfficialTemplateCacheRefreshInput = {}
    ): Promise<OfficialTemplateCacheRefreshResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectRefreshTemplateCache, input),
    renameEntry: (input: RenameProjectEntryInput): Promise<ProjectWorkspace> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectRenameEntry, input),
    saveAsTemplate: (input: SaveProjectAsTemplateInput): Promise<ProjectTemplateSummary> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectSaveAsTemplate, input),
    saveFile: (input: SaveProjectFileInput): Promise<ProjectFileContent> =>
      ipcRenderer.invoke(IPC_CHANNELS.projectSaveFile, input)
  },
  supervisor: {
    applyEdit: (input: SupervisorApplyEditInput): Promise<SupervisorApplyEditResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.supervisorApplyEdit, input),
    checkOllama: (): Promise<OllamaStatus> => ipcRenderer.invoke(IPC_CHANNELS.supervisorCheckOllama),
    review: (input: SupervisorReviewInput): Promise<SupervisorReviewResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.supervisorReview, input)
  },
  sync: {
    status: (input: CollaborationStatusInput): Promise<CollaborationStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.syncStatus, input)
  },
  system: {
    getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke(IPC_CHANNELS.systemGetAppInfo),
    getRuntimeSettings: (): Promise<RuntimeSettings> =>
      ipcRenderer.invoke(IPC_CHANNELS.systemGetRuntimeSettings),
    healthCheck: (): Promise<HealthCheck> => ipcRenderer.invoke(IPC_CHANNELS.systemHealthCheck),
    saveRuntimeSettings: (input: RuntimeSettings): Promise<RuntimeSettings> =>
      ipcRenderer.invoke(IPC_CHANNELS.systemSaveRuntimeSettings, input)
  }
};

contextBridge.exposeInMainWorld("latexai", latexAiApi);

export type LatexAiApi = typeof latexAiApi;
