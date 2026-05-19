import { BrowserWindow, dialog, ipcMain } from "electron";
import type { IpcMainInvokeEvent } from "electron";
import type { ZodSchema } from "zod";
import { IPC_CHANNELS } from "../../shared/ipc/channels";
import {
  AdvancedReviewExportInputSchema,
  AdvancedReviewExportResultSchema,
  AdvancedReviewInputSchema,
  AdvancedReviewReportSchema
} from "../../shared/schemas/advancedReview";
import {
  AuthorshipAuditEventInputSchema,
  AuthorshipAuditRecordResultSchema,
  AuthorshipReportExportResultSchema,
  AuthorshipReportInputSchema,
  AuthorshipReportSchema
} from "../../shared/schemas/authorship";
import {
  CompileInputSchema,
  CompileResultSchema,
  LatexmkStatusSchema
} from "../../shared/schemas/compile";
import { DocumentIndexInputSchema, DocumentIndexSchema } from "../../shared/schemas/document";
import {
  GitBranchInputSchema,
  GitCommitInputSchema,
  GitDiffInputSchema,
  GitDiffResultSchema,
  GitOperationResultSchema,
  GitRemoteInputSchema,
  GitRestoreInputSchema,
  GitRootInputSchema,
  GitStatusSchema,
  GitSyncInputSchema
} from "../../shared/schemas/git";
import {
  KnowledgeIndexInputSchema,
  KnowledgeIndexSchema,
  KnowledgeRetrieveInputSchema,
  KnowledgeRetrieveResultSchema
} from "../../shared/schemas/knowledge";
import { PdfPreviewDataSchema, PdfPreviewInputSchema } from "../../shared/schemas/pdf";
import {
  ClearLocalDataInputSchema,
  ClearLocalDataResultSchema,
  ExportLocalDataManifestInputSchema,
  ExportLocalDataManifestResultSchema,
  LocalDataStatusInputSchema,
  LocalDataStatusSchema
} from "../../shared/schemas/privacy";
import type { ImportProjectFromGitHubInput } from "../../shared/schemas/project";
import {
  CreateProjectEntryInputSchema,
  CreateProjectFromTemplateDialogInputSchema,
  DeleteProjectEntryInputSchema,
  ImportProjectFromGitHubInputSchema,
  ProjectDialogResultSchema,
  ProjectFileContentSchema,
  ProjectWorkspaceSchema,
  ProjectTemplateSummarySchema,
  ProjectTemplateListSchema,
  ReadProjectFileInputSchema,
  RenameProjectEntryInputSchema,
  SaveProjectAsTemplateInputSchema,
  SaveProjectFileInputSchema
} from "../../shared/schemas/project";
import {
  OllamaStatusSchema,
  SupervisorApplyEditInputSchema,
  SupervisorApplyEditResultSchema,
  SupervisorReviewInputSchema,
  SupervisorReviewResultSchema
} from "../../shared/schemas/supervisor";
import { AppInfoSchema, HealthCheckSchema, RuntimeSettingsSchema } from "../../shared/schemas/system";
import { CollaborationStatusInputSchema, CollaborationStatusSchema } from "../../shared/schemas/sync";
import {
  OfficialTemplateCacheRefreshInputSchema,
  OfficialTemplateCacheRefreshResultSchema,
  OfficialTemplateCacheStatusSchema
} from "../../shared/schemas/templateSource";
import {
  createProjectEntry,
  createUniqueProjectFromTemplateZip,
  createUniqueProjectFromTemplate,
  deleteProjectEntry,
  importProjectFromGitHubTemplate,
  listProjectTemplates,
  openProject,
  readProjectFile,
  renameProjectEntry,
  saveProjectAsUserTemplate,
  saveProjectFile
} from "../services/projectService";
import { compileService } from "../services/compileService";
import { exportAuthorshipReport, generateAuthorshipReport, recordAuthorshipAuditEvent } from "../services/authorshipAuditService";
import { exportAdvancedReviewReport, runAdvancedReview } from "../services/advancedReviewService";
import { reindexDocument } from "../services/documentParserService";
import {
  checkoutGitBranch,
  commitGitChanges,
  getGitDiff,
  getGitStatus,
  initializeGitRepository,
  pullGitRemote,
  pushGitRemote,
  restoreGitVersion,
  setGitRemote
} from "../services/gitService";
import { reindexKnowledge, retrieveKnowledge } from "../services/knowledgeService";
import { readPdfForPreview } from "../services/pdfPreviewService";
import { clearLocalData, exportLocalDataManifest, getLocalDataStatus } from "../services/privacyService";
import { runtimeSettingsService } from "../services/runtimeSettingsService";
import { supervisorService } from "../services/supervisorService";
import { getCollaborationStatus } from "../services/syncService";
import { getAppInfo, getHealthCheck } from "../services/systemService";
import {
  listOfficialTemplateCacheStatus,
  refreshOfficialTemplateCache
} from "../services/templateSourceService";

type OpenDialogOptions = Parameters<typeof dialog.showOpenDialog>[0];

function registerValidatedHandler<TResult>(
  channel: string,
  schema: ZodSchema<TResult>,
  handler: () => Promise<TResult> | TResult
): void {
  ipcMain.handle(channel, async () => {
    const result = await handler();
    return schema.parse(result);
  });
}

function registerValidatedInputHandler<TInput, TResult>(
  channel: string,
  inputSchema: ZodSchema<TInput>,
  outputSchema: ZodSchema<TResult>,
  handler: (input: TInput) => Promise<TResult> | TResult
): void {
  ipcMain.handle(channel, async (_event, rawInput: unknown) => {
    const input = inputSchema.parse(rawInput);
    const result = await handler(input);
    return outputSchema.parse(result);
  });
}

async function createProjectFromDialog(event: IpcMainInvokeEvent, rawInput: unknown): Promise<unknown> {
  const input = CreateProjectFromTemplateDialogInputSchema.parse(rawInput);
  const window = BrowserWindow.fromWebContents(event.sender) ?? undefined;
  const options: OpenDialogOptions = {
    title: "Choose where to create the ScholarTeX project",
    buttonLabel: "Create Project Here",
    properties: ["openDirectory", "createDirectory"]
  };
  const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);

  if (result.canceled || result.filePaths.length === 0) {
    return { cancelled: true, project: null };
  }

  return {
    cancelled: false,
    project: await createUniqueProjectFromTemplate(result.filePaths[0], input.templateId)
  };
}

async function openProjectFromDialog(event: IpcMainInvokeEvent): Promise<unknown> {
  const window = BrowserWindow.fromWebContents(event.sender) ?? undefined;
  const options: OpenDialogOptions = {
    title: "Open a LaTeX project folder",
    buttonLabel: "Open Project",
    properties: ["openDirectory"]
  };
  const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);

  if (result.canceled || result.filePaths.length === 0) {
    return { cancelled: true, project: null };
  }

  return {
    cancelled: false,
    project: await openProject(result.filePaths[0])
  };
}

async function importTemplateZipFromDialog(event: IpcMainInvokeEvent): Promise<unknown> {
  const window = BrowserWindow.fromWebContents(event.sender) ?? undefined;
  const archiveOptions: OpenDialogOptions = {
    title: "Choose a LaTeX template ZIP",
    buttonLabel: "Import Template",
    filters: [{ name: "ZIP archives", extensions: ["zip"] }],
    properties: ["openFile"]
  };
  const archiveResult = window
    ? await dialog.showOpenDialog(window, archiveOptions)
    : await dialog.showOpenDialog(archiveOptions);

  if (archiveResult.canceled || archiveResult.filePaths.length === 0) {
    return { cancelled: true, project: null };
  }

  const destinationOptions: OpenDialogOptions = {
    title: "Choose where to create the imported ScholarTeX project",
    buttonLabel: "Create Imported Project Here",
    properties: ["openDirectory", "createDirectory"]
  };
  const destinationResult = window
    ? await dialog.showOpenDialog(window, destinationOptions)
    : await dialog.showOpenDialog(destinationOptions);

  if (destinationResult.canceled || destinationResult.filePaths.length === 0) {
    return { cancelled: true, project: null };
  }

  return {
    cancelled: false,
    project: await createUniqueProjectFromTemplateZip(destinationResult.filePaths[0], archiveResult.filePaths[0])
  };
}

async function importTemplateFromGitHub(
  event: IpcMainInvokeEvent,
  input: ImportProjectFromGitHubInput
): Promise<unknown> {
  const window = BrowserWindow.fromWebContents(event.sender) ?? undefined;
  const destinationOptions: OpenDialogOptions = {
    title: "Choose where to create the GitHub template project",
    buttonLabel: "Create GitHub Project Here",
    properties: ["openDirectory", "createDirectory"]
  };
  const destinationResult = window
    ? await dialog.showOpenDialog(window, destinationOptions)
    : await dialog.showOpenDialog(destinationOptions);

  if (destinationResult.canceled || destinationResult.filePaths.length === 0) {
    return { cancelled: true, project: null };
  }

  return {
    cancelled: false,
    project: await importProjectFromGitHubTemplate(destinationResult.filePaths[0], input)
  };
}

export function registerIpcHandlers(): void {
  registerValidatedInputHandler(
    IPC_CHANNELS.advancedReviewExport,
    AdvancedReviewExportInputSchema,
    AdvancedReviewExportResultSchema,
    exportAdvancedReviewReport
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.advancedReviewRun,
    AdvancedReviewInputSchema,
    AdvancedReviewReportSchema,
    runAdvancedReview
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.authorshipExportReport,
    AuthorshipReportInputSchema,
    AuthorshipReportExportResultSchema,
    exportAuthorshipReport
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.authorshipRecordEvent,
    AuthorshipAuditEventInputSchema,
    AuthorshipAuditRecordResultSchema,
    recordAuthorshipAuditEvent
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.authorshipReport,
    AuthorshipReportInputSchema,
    AuthorshipReportSchema,
    generateAuthorshipReport
  );
  registerValidatedHandler(
    IPC_CHANNELS.compileCheckLatexmk,
    LatexmkStatusSchema,
    compileService.checkLatexmkAvailability
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.compileProject,
    CompileInputSchema,
    CompileResultSchema,
    compileService.compileProject
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.documentReindex,
    DocumentIndexInputSchema,
    DocumentIndexSchema,
    reindexDocument
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitBranch,
    GitBranchInputSchema,
    GitOperationResultSchema,
    checkoutGitBranch
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitCommit,
    GitCommitInputSchema,
    GitOperationResultSchema,
    commitGitChanges
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitDiff,
    GitDiffInputSchema,
    GitDiffResultSchema,
    getGitDiff
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitInit,
    GitRootInputSchema,
    GitOperationResultSchema,
    initializeGitRepository
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitPull,
    GitSyncInputSchema,
    GitOperationResultSchema,
    pullGitRemote
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitPush,
    GitSyncInputSchema,
    GitOperationResultSchema,
    pushGitRemote
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitRestore,
    GitRestoreInputSchema,
    GitOperationResultSchema,
    restoreGitVersion
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitSetRemote,
    GitRemoteInputSchema,
    GitOperationResultSchema,
    setGitRemote
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.gitStatus,
    GitRootInputSchema,
    GitStatusSchema,
    getGitStatus
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.knowledgeReindex,
    KnowledgeIndexInputSchema,
    KnowledgeIndexSchema,
    reindexKnowledge
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.knowledgeRetrieve,
    KnowledgeRetrieveInputSchema,
    KnowledgeRetrieveResultSchema,
    retrieveKnowledge
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.pdfReadPreview,
    PdfPreviewInputSchema,
    PdfPreviewDataSchema,
    readPdfForPreview
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.privacyClearLocalData,
    ClearLocalDataInputSchema,
    ClearLocalDataResultSchema,
    clearLocalData
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.privacyExportLocalDataManifest,
    ExportLocalDataManifestInputSchema,
    ExportLocalDataManifestResultSchema,
    exportLocalDataManifest
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.privacyLocalDataStatus,
    LocalDataStatusInputSchema,
    LocalDataStatusSchema,
    getLocalDataStatus
  );
  ipcMain.handle(IPC_CHANNELS.projectCreateFromDialog, async (event, rawInput: unknown) => {
    const result = await createProjectFromDialog(event, rawInput);
    return ProjectDialogResultSchema.parse(result);
  });
  registerValidatedInputHandler(
    IPC_CHANNELS.projectCreateEntry,
    CreateProjectEntryInputSchema,
    ProjectWorkspaceSchema,
    createProjectEntry
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.projectDeleteEntry,
    DeleteProjectEntryInputSchema,
    ProjectWorkspaceSchema,
    deleteProjectEntry
  );
  ipcMain.handle(IPC_CHANNELS.projectImportTemplateFromGitHub, async (event, rawInput: unknown) => {
    const input = ImportProjectFromGitHubInputSchema.parse(rawInput);
    const result = await importTemplateFromGitHub(event, input);
    return ProjectDialogResultSchema.parse(result);
  });
  ipcMain.handle(IPC_CHANNELS.projectImportTemplateZipFromDialog, async (event) => {
    const result = await importTemplateZipFromDialog(event);
    return ProjectDialogResultSchema.parse(result);
  });
  registerValidatedHandler(
    IPC_CHANNELS.projectListTemplateCacheStatus,
    OfficialTemplateCacheStatusSchema,
    listOfficialTemplateCacheStatus
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.projectRefreshTemplateCache,
    OfficialTemplateCacheRefreshInputSchema,
    OfficialTemplateCacheRefreshResultSchema,
    refreshOfficialTemplateCache
  );
  registerValidatedHandler(IPC_CHANNELS.projectListTemplates, ProjectTemplateListSchema, listProjectTemplates);
  ipcMain.handle(IPC_CHANNELS.projectOpenFromDialog, async (event) => {
    const result = await openProjectFromDialog(event);
    return ProjectDialogResultSchema.parse(result);
  });
  registerValidatedInputHandler(
    IPC_CHANNELS.projectReadFile,
    ReadProjectFileInputSchema,
    ProjectFileContentSchema,
    readProjectFile
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.projectRenameEntry,
    RenameProjectEntryInputSchema,
    ProjectWorkspaceSchema,
    renameProjectEntry
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.projectSaveAsTemplate,
    SaveProjectAsTemplateInputSchema,
    ProjectTemplateSummarySchema,
    saveProjectAsUserTemplate
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.projectSaveFile,
    SaveProjectFileInputSchema,
    ProjectFileContentSchema,
    saveProjectFile
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.supervisorApplyEdit,
    SupervisorApplyEditInputSchema,
    SupervisorApplyEditResultSchema,
    supervisorService.applySuggestedEdit
  );
  registerValidatedHandler(
    IPC_CHANNELS.supervisorCheckOllama,
    OllamaStatusSchema,
    supervisorService.checkOllama
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.supervisorReview,
    SupervisorReviewInputSchema,
    SupervisorReviewResultSchema,
    supervisorService.reviewProject
  );
  registerValidatedInputHandler(
    IPC_CHANNELS.syncStatus,
    CollaborationStatusInputSchema,
    CollaborationStatusSchema,
    getCollaborationStatus
  );
  registerValidatedHandler(IPC_CHANNELS.systemGetAppInfo, AppInfoSchema, getAppInfo);
  registerValidatedHandler(
    IPC_CHANNELS.systemGetRuntimeSettings,
    RuntimeSettingsSchema,
    runtimeSettingsService.readRuntimeSettings
  );
  registerValidatedHandler(IPC_CHANNELS.systemHealthCheck, HealthCheckSchema, getHealthCheck);
  registerValidatedInputHandler(
    IPC_CHANNELS.systemSaveRuntimeSettings,
    RuntimeSettingsSchema,
    RuntimeSettingsSchema,
    runtimeSettingsService.saveRuntimeSettings
  );
}
