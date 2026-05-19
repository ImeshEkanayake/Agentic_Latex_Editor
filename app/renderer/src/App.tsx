import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import type { AdvancedReviewReport } from "@shared/schemas/advancedReview";
import type { ChatAgentMode, ChatMessage } from "@shared/schemas/chat";
import type { CompileDiagnostic, CompileResult } from "@shared/schemas/compile";
import type { DocumentDiagnostic, DocumentIndex, DocumentSection } from "@shared/schemas/document";
import type { GitDiffResult, GitOperationResult, GitStatus } from "@shared/schemas/git";
import type { KnowledgeChunk, KnowledgeIndex } from "@shared/schemas/knowledge";
import type { PdfPreviewData } from "@shared/schemas/pdf";
import type { ClearableLocalDataArtifactKind, LocalDataStatus } from "@shared/schemas/privacy";
import type { FileTreeNode, ProjectTemplateId, ProjectTemplateSummary, ProjectWorkspace } from "@shared/schemas/project";
import type { ReviewerProfile, ReviewerProfileId } from "@shared/schemas/reviewerProfile";
import {
  DEFAULT_REVIEWER_PROFILE_ID,
  REVIEWER_PROFILE_BY_ID,
  REVIEWER_PROFILES,
  reviewerProfileById
} from "@shared/schemas/reviewerProfile";
import type {
  SupervisorApplyEditResult,
  SupervisorReviewResult,
  SupervisorSuggestedEdit
} from "@shared/schemas/supervisor";
import type { AppInfo, HealthCheck, RuntimeSettings } from "@shared/schemas/system";
import type { CollaborationStatus } from "@shared/schemas/sync";
import type { OfficialTemplateCacheEntry } from "@shared/schemas/templateSource";
import { Workbench } from "./components/Workbench";
import type { SaveConflict } from "./components/workbench/BottomPanel";
import type { EditorLineMarker } from "./components/workbench/EditorPane";

type RightPaneMode = "pdf" | "chat";

type SuggestedEditUiStatus = Pick<SupervisorApplyEditResult, "status" | "message" | "validation">;

interface SystemState {
  appInfo: AppInfo | null;
  healthCheck: HealthCheck | null;
  runtimeSettings: RuntimeSettings | null;
  error: string | null;
}

const initialSystemState: SystemState = {
  appInfo: null,
  healthCheck: null,
  runtimeSettings: null,
  error: null
};

function settledErrorMessage(result: PromiseSettledResult<unknown>): string | null {
  if (result.status === "fulfilled") {
    return null;
  }

  return result.reason instanceof Error ? result.reason.message : "A desktop service request failed.";
}

async function loadDesktopSystemState(): Promise<SystemState> {
  if (!window.latexai) {
    return {
      appInfo: null,
      healthCheck: null,
      runtimeSettings: null,
      error: "Desktop bridge is unavailable."
    };
  }

  const [appInfoResult, healthCheckResult, runtimeSettingsResult] = await Promise.allSettled([
    window.latexai.system.getAppInfo(),
    window.latexai.system.healthCheck(),
    window.latexai.system.getRuntimeSettings()
  ]);
  const errors = [appInfoResult, healthCheckResult, runtimeSettingsResult]
    .map(settledErrorMessage)
    .filter((message): message is string => message !== null);

  return {
    appInfo: appInfoResult.status === "fulfilled" ? appInfoResult.value : null,
    healthCheck: healthCheckResult.status === "fulfilled" ? healthCheckResult.value : null,
    runtimeSettings: runtimeSettingsResult.status === "fulfilled" ? runtimeSettingsResult.value : null,
    error: errors.length > 0 ? errors.join(" ") : null
  };
}

export function App(): ReactElement {
  const [systemState, setSystemState] = useState<SystemState>(initialSystemState);
  const [isRefreshingSystem, setIsRefreshingSystem] = useState(false);
  const [isRuntimeSettingsOpen, setIsRuntimeSettingsOpen] = useState(false);
  const [isSavingRuntimeSettings, setIsSavingRuntimeSettings] = useState(false);
  const [runtimeSettingsError, setRuntimeSettingsError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<ProjectTemplateSummary[]>([]);
  const [templateCacheEntries, setTemplateCacheEntries] = useState<OfficialTemplateCacheEntry[]>([]);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [templateCacheNotice, setTemplateCacheNotice] = useState<string | null>(null);
  const [isCachingTemplates, setIsCachingTemplates] = useState(false);
  const [isImportingGitHubTemplate, setIsImportingGitHubTemplate] = useState(false);
  const [isImportingTemplate, setIsImportingTemplate] = useState(false);
  const [isRefreshingTemplateCache, setIsRefreshingTemplateCache] = useState(false);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [project, setProject] = useState<ProjectWorkspace | null>(null);
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState("");
  const [lastSavedContent, setLastSavedContent] = useState("");
  const [lastSavedContentHash, setLastSavedContentHash] = useState<string | null>(null);
  const [projectError, setProjectError] = useState<string | null>(null);
  const [projectNotice, setProjectNotice] = useState<string | null>(null);
  const [saveConflict, setSaveConflict] = useState<SaveConflict | null>(null);
  const [isProjectBusy, setIsProjectBusy] = useState(false);
  const [compileResult, setCompileResult] = useState<CompileResult | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewData | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isPdfLoading, setIsPdfLoading] = useState(false);
  const [lineJumpRequest, setLineJumpRequest] = useState<{
    filePath: string;
    line: number;
    requestedAt: number;
  } | null>(null);
  const [documentIndex, setDocumentIndex] = useState<DocumentIndex | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [isIndexingDocument, setIsIndexingDocument] = useState(false);
  const [knowledgeIndex, setKnowledgeIndex] = useState<KnowledgeIndex | null>(null);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [isIndexingKnowledge, setIsIndexingKnowledge] = useState(false);
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);
  const [gitDiff, setGitDiff] = useState<GitDiffResult | null>(null);
  const [gitError, setGitError] = useState<string | null>(null);
  const [gitNotice, setGitNotice] = useState<string | null>(null);
  const [isGitBusy, setIsGitBusy] = useState(false);
  const [isGitPanelOpen, setIsGitPanelOpen] = useState(false);
  const [collaborationStatus, setCollaborationStatus] = useState<CollaborationStatus | null>(null);
  const [collaborationError, setCollaborationError] = useState<string | null>(null);
  const [isCollaborationPanelOpen, setIsCollaborationPanelOpen] = useState(false);
  const [isRefreshingCollaboration, setIsRefreshingCollaboration] = useState(false);
  const [collaborationClientId] = useState(() => `renderer-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const [localDataStatus, setLocalDataStatus] = useState<LocalDataStatus | null>(null);
  const [localDataError, setLocalDataError] = useState<string | null>(null);
  const [localDataNotice, setLocalDataNotice] = useState<string | null>(null);
  const [isPrivacyPanelOpen, setIsPrivacyPanelOpen] = useState(false);
  const [isRefreshingLocalData, setIsRefreshingLocalData] = useState(false);
  const [rightPaneMode, setRightPaneMode] = useState<RightPaneMode>("pdf");
  const [isReviewingChat, setIsReviewingChat] = useState(false);
  const [isRunningAdvancedReview, setIsRunningAdvancedReview] = useState(false);
  const [isExportingAdvancedReview, setIsExportingAdvancedReview] = useState(false);
  const [selectedReviewProfileId, setSelectedReviewProfileId] =
    useState<ReviewerProfileId>(DEFAULT_REVIEWER_PROFILE_ID);
  const [profileChecklistDraft, setProfileChecklistDraft] = useState(
    REVIEWER_PROFILE_BY_ID[DEFAULT_REVIEWER_PROFILE_ID].checklist.join("\n")
  );
  const [applyingSuggestedEditIds, setApplyingSuggestedEditIds] = useState<string[]>([]);
  const [suggestedEditStatuses, setSuggestedEditStatuses] = useState<Record<string, SuggestedEditUiStatus>>({});
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Open a project and ask how to improve a section. I will use the active file, outline, and deterministic findings as context for revision planning.",
      createdAt: new Date().toISOString()
    }
  ]);
  const pendingPasteTextLengthRef = useRef(0);

  useEffect(() => {
    let isMounted = true;

    async function loadSystemState(): Promise<void> {
      const nextSystemState = await loadDesktopSystemState();

      if (isMounted) {
        setSystemState(nextSystemState);
      }
    }

    void loadSystemState();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadTemplates(): Promise<void> {
      if (!window.latexai) {
        return;
      }

      try {
        const [templatesResult, cacheStatusResult] = await Promise.allSettled([
          window.latexai.projects.listTemplates(),
          window.latexai.projects.listTemplateCacheStatus()
        ]);

        if (templatesResult.status === "rejected") {
          throw templatesResult.reason;
        }

        if (isMounted) {
          setTemplates(templatesResult.value);
          setTemplateCacheEntries(cacheStatusResult.status === "fulfilled" ? cacheStatusResult.value.entries : []);
          setTemplateError(
            cacheStatusResult.status === "rejected"
              ? "Templates loaded, but offline cache status is unavailable."
              : null
          );
        }
      } catch (error) {
        if (isMounted) {
          setTemplateError(error instanceof Error ? error.message : "Unable to load project templates.");
        }
      }
    }

    void loadTemplates();

    return () => {
      isMounted = false;
    };
  }, []);

  const readyServiceCount =
    systemState.healthCheck?.services.filter((service) => service.status === "ready").length ?? 0;

  const isDirty = fileContent !== lastSavedContent;

  useEffect(() => {
    const profile = reviewerProfileById(project?.settings.reviewProfile);
    setSelectedReviewProfileId(profile.id);
    setProfileChecklistDraft(profile.checklist.join("\n"));
  }, [project?.id, project?.settings.reviewProfile]);

  async function refreshSystemState(): Promise<void> {
    setIsRefreshingSystem(true);

    try {
      setSystemState(await loadDesktopSystemState());
    } finally {
      setIsRefreshingSystem(false);
    }
  }

  async function refreshTemplateCacheStatus(): Promise<void> {
    if (!window.latexai) {
      setTemplateError("Desktop bridge is unavailable.");
      return;
    }

    setIsRefreshingTemplateCache(true);
    setTemplateError(null);
    setTemplateCacheNotice(null);

    try {
      const cacheStatus = await window.latexai.projects.listTemplateCacheStatus();
      setTemplateCacheEntries(cacheStatus.entries);
    } catch (error) {
      setTemplateError(error instanceof Error ? error.message : "Unable to refresh template cache status.");
    } finally {
      setIsRefreshingTemplateCache(false);
    }
  }

  async function reloadProjectTemplates(): Promise<void> {
    if (!window.latexai) {
      setTemplateError("Desktop bridge is unavailable.");
      return;
    }

    try {
      const nextTemplates = await window.latexai.projects.listTemplates();
      setTemplates(nextTemplates);
    } catch (error) {
      setTemplateError(error instanceof Error ? error.message : "Unable to reload project templates.");
    }
  }

  async function cacheOfficialTemplates(): Promise<void> {
    if (!window.latexai) {
      setTemplateError("Desktop bridge is unavailable.");
      return;
    }

    setIsCachingTemplates(true);
    setTemplateError(null);
    setTemplateCacheNotice(null);

    try {
      const result = await window.latexai.projects.refreshTemplateCache({});
      setTemplateCacheEntries(result.cacheStatus.entries);
      setTemplateCacheNotice(
        `Template cache updated: ${result.cachedCount} cached, ${result.skippedCount} skipped, ${result.failedCount} failed.`
      );

      if (result.failedCount > 0) {
        setTemplateError(`Template cache completed with ${result.failedCount} failed source(s).`);
      }
    } catch (error) {
      setTemplateError(error instanceof Error ? error.message : "Unable to download official template cache.");
    } finally {
      setIsCachingTemplates(false);
    }
  }

  async function saveRuntimeSettings(settings: RuntimeSettings): Promise<void> {
    if (!window.latexai) {
      setRuntimeSettingsError("Desktop bridge is unavailable.");
      return;
    }

    setIsSavingRuntimeSettings(true);
    setRuntimeSettingsError(null);

    try {
      const savedSettings = await window.latexai.system.saveRuntimeSettings(settings);
      setSystemState((currentState) => ({
        ...currentState,
        runtimeSettings: savedSettings
      }));
      setIsRuntimeSettingsOpen(false);
      await refreshSystemState();
    } catch (error) {
      setRuntimeSettingsError(error instanceof Error ? error.message : "Unable to save runtime settings.");
    } finally {
      setIsSavingRuntimeSettings(false);
    }
  }

  function findInitialFile(workspace: ProjectWorkspace): string | null {
    const flatFiles: FileTreeNode[] = [];

    function visit(nodes: FileTreeNode[]): void {
      for (const node of nodes) {
        if (node.kind === "file") {
          flatFiles.push(node);
        }

        if (node.children) {
          visit(node.children);
        }
      }
    }

    visit(workspace.fileTree);
    return flatFiles.find((file) => file.path === workspace.mainFile)?.path ?? flatFiles[0]?.path ?? null;
  }

  const refreshCollaborationStatus = useCallback(
    async (workspaceOverride?: ProjectWorkspace): Promise<CollaborationStatus | null> => {
      const workspace = workspaceOverride ?? project;
      if (!window.latexai || !workspace) {
        setCollaborationError("Open a project before checking sync status.");
        return null;
      }

      setIsRefreshingCollaboration(true);
      setCollaborationError(null);

      try {
        const status = await window.latexai.sync.status({
          rootPath: workspace.rootPath,
          clientId: collaborationClientId,
          knownFilePaths: flattenProjectFilePaths(workspace.fileTree),
          ...(activeFilePath ? { activeFilePath } : {}),
          ...(lastSavedContentHash ? { expectedActiveFileHash: lastSavedContentHash } : {})
        });
        setCollaborationStatus(status);

        const activeFileChange = status.externalChanges.find((change) => change.kind === "active_file_modified");
        if (activeFileChange) {
          const message = isDirty
            ? `${activeFileChange.message} Save is blocked until you reload, overwrite, or preserve a recovery snapshot.`
            : `${activeFileChange.message} Reopen the file before editing.`;
          setProjectNotice(null);
          setProjectError(message);
        }

        return status;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to read sync status.";
        setCollaborationError(message);
        return null;
      } finally {
        setIsRefreshingCollaboration(false);
      }
    },
    [activeFilePath, collaborationClientId, isDirty, lastSavedContentHash, project]
  );

  useEffect(() => {
    if (!project) {
      setCollaborationStatus(null);
      setCollaborationError(null);
      return undefined;
    }

    void refreshCollaborationStatus(project);
    const interval = window.setInterval(() => {
      void refreshCollaborationStatus(project);
    }, 8000);

    return () => {
      window.clearInterval(interval);
    };
  }, [project, refreshCollaborationStatus]);

  const refreshLocalDataStatus = useCallback(
    async (workspaceOverride?: ProjectWorkspace): Promise<LocalDataStatus | null> => {
      const workspace = workspaceOverride ?? project;
      if (!window.latexai || !workspace) {
        setLocalDataError("Open a project before checking local data.");
        return null;
      }

      setIsRefreshingLocalData(true);
      setLocalDataError(null);

      try {
        const status = await window.latexai.privacy.localDataStatus({
          rootPath: workspace.rootPath
        });
        setLocalDataStatus(status);
        return status;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to inspect local project data.";
        setLocalDataError(message);
        return null;
      } finally {
        setIsRefreshingLocalData(false);
      }
    },
    [project]
  );

  async function loadFile(workspace: ProjectWorkspace, filePath: string): Promise<void> {
    if (!window.latexai) {
      setProjectError("Desktop bridge is unavailable.");
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);

    try {
      const loadedFile = await window.latexai.projects.readFile({
        rootPath: workspace.rootPath,
        filePath
      });

      setActiveFilePath(loadedFile.filePath);
      setFileContent(loadedFile.content);
      setLastSavedContent(loadedFile.content);
      setLastSavedContentHash(loadedFile.contentHash);
      setSaveConflict(null);
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to read file.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function loadPdfPreview(rootPath: string, pdfPath: string): Promise<void> {
    if (!window.latexai) {
      setPdfError("Desktop bridge is unavailable.");
      return;
    }

    setIsPdfLoading(true);
    setPdfError(null);

    try {
      const preview = await window.latexai.pdf.readPreview({ rootPath, pdfPath });
      setPdfPreview(preview);
    } catch (error) {
      setPdfPreview(null);
      setPdfError(error instanceof Error ? error.message : "Unable to load PDF preview.");
    } finally {
      setIsPdfLoading(false);
    }
  }

  async function reindexProject(workspace: ProjectWorkspace): Promise<void> {
    if (!window.latexai) {
      setDocumentError("Desktop bridge is unavailable.");
      return;
    }

    setIsIndexingDocument(true);
    setDocumentError(null);

    try {
      const index = await window.latexai.documents.reindex({
        rootPath: workspace.rootPath,
        mainFile: workspace.mainFile
      });
      setDocumentIndex(index);
    } catch (error) {
      setDocumentIndex(null);
      setDocumentError(error instanceof Error ? error.message : "Unable to index document.");
    } finally {
      setIsIndexingDocument(false);
    }
  }

  async function reindexKnowledge(workspace: ProjectWorkspace): Promise<void> {
    if (!window.latexai) {
      setKnowledgeError("Desktop bridge is unavailable.");
      return;
    }

    setIsIndexingKnowledge(true);
    setKnowledgeError(null);

    try {
      const index = await window.latexai.knowledge.reindex({
        rootPath: workspace.rootPath
      });
      setKnowledgeIndex(index);
    } catch (error) {
      setKnowledgeIndex(null);
      setKnowledgeError(error instanceof Error ? error.message : "Unable to index project knowledge.");
    } finally {
      setIsIndexingKnowledge(false);
    }
  }

  async function activateProject(workspace: ProjectWorkspace): Promise<void> {
    setProject(workspace);
    setProjectNotice(null);
    setCompileResult(null);
    setCompileError(null);
    setPdfPreview(null);
    setPdfError(null);
    setDocumentIndex(null);
    setDocumentError(null);
    setKnowledgeIndex(null);
    setKnowledgeError(null);
    setGitStatus(null);
    setGitDiff(null);
    setGitError(null);
    setGitNotice(null);
    setCollaborationStatus(null);
    setCollaborationError(null);
    setIsCollaborationPanelOpen(false);
    setIsRefreshingCollaboration(false);
    setLocalDataStatus(null);
    setLocalDataError(null);
    setLocalDataNotice(null);
    setIsPrivacyPanelOpen(false);
    setIsRefreshingLocalData(false);
    setIsRunningAdvancedReview(false);
    setIsExportingAdvancedReview(false);
    const firstFile = findInitialFile(workspace);

    if (firstFile) {
      await loadFile(workspace, firstFile);
    } else {
      setActiveFilePath(null);
      setFileContent("");
      setLastSavedContent("");
      setLastSavedContentHash(null);
    }

    await Promise.all([reindexProject(workspace), reindexKnowledge(workspace)]);
  }

  function openTemplateDialog(): void {
    if (isDirty && !window.confirm("You have unsaved changes. Create another project and discard them?")) {
      return;
    }

    setTemplateError(null);
    setTemplateCacheNotice(null);
    setIsTemplateDialogOpen(true);
    void refreshTemplateCacheStatus();
  }

  async function createProject(templateId: ProjectTemplateId): Promise<void> {
    if (!window.latexai) {
      setProjectError("Desktop bridge is unavailable.");
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);
    setTemplateError(null);
    setSaveConflict(null);

    try {
      const result = await window.latexai.projects.createFromDialog({ templateId });

      if (!result.cancelled && result.project) {
        setIsTemplateDialogOpen(false);
        await activateProject(result.project);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create project.";
      setProjectError(message);
      setTemplateError(message);
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function importTemplateZip(): Promise<void> {
    if (!window.latexai) {
      setTemplateError("Desktop bridge is unavailable.");
      return;
    }

    setIsImportingTemplate(true);
    setIsProjectBusy(true);
    setProjectError(null);
    setTemplateError(null);
    setTemplateCacheNotice(null);
    setSaveConflict(null);

    try {
      const result = await window.latexai.projects.importTemplateZipFromDialog();

      if (!result.cancelled && result.project) {
        setIsTemplateDialogOpen(false);
        await activateProject(result.project);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to import template ZIP.";
      setProjectError(message);
      setTemplateError(message);
    } finally {
      setIsImportingTemplate(false);
      setIsProjectBusy(false);
    }
  }

  async function importTemplateFromGitHub(): Promise<void> {
    if (!window.latexai) {
      setTemplateError("Desktop bridge is unavailable.");
      return;
    }

    const githubUrl = window.prompt("Paste a public GitHub repository URL for the LaTeX template.");
    if (githubUrl === null) {
      return;
    }

    const trimmedUrl = githubUrl.trim();
    if (!trimmedUrl) {
      setTemplateError("GitHub repository URL is required.");
      return;
    }

    setIsImportingGitHubTemplate(true);
    setIsProjectBusy(true);
    setProjectError(null);
    setTemplateError(null);
    setTemplateCacheNotice(null);
    setSaveConflict(null);

    try {
      const result = await window.latexai.projects.importTemplateFromGitHub({ url: trimmedUrl });

      if (!result.cancelled && result.project) {
        setIsTemplateDialogOpen(false);
        await activateProject(result.project);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to import GitHub template.";
      setProjectError(message);
      setTemplateError(message);
    } finally {
      setIsImportingGitHubTemplate(false);
      setIsProjectBusy(false);
    }
  }

  async function saveProjectAsTemplate(): Promise<void> {
    if (!window.latexai || !project) {
      setProjectError("Open a project before saving it as a template.");
      return;
    }

    if (isDirty) {
      const saved = await saveActiveFile();
      if (!saved) {
        return;
      }
    }

    const templateName = window.prompt("Template name", project.name);
    if (templateName === null) {
      return;
    }

    const trimmedName = templateName.trim();
    if (!trimmedName) {
      setProjectError("Template name is required.");
      return;
    }

    const templateDescription = window.prompt("Template description", `Reusable template from ${project.name}.`);
    if (templateDescription === null) {
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);
    setProjectNotice(null);

    try {
      const savedTemplate = await window.latexai.projects.saveAsTemplate({
        rootPath: project.rootPath,
        name: trimmedName,
        description: templateDescription.trim() || undefined
      });
      await reloadProjectTemplates();
      setProjectNotice(`Saved "${savedTemplate.name}" as a reusable template.`);
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to save project as a template.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function openProject(): Promise<void> {
    if (!window.latexai) {
      setProjectError("Desktop bridge is unavailable.");
      return;
    }

    if (isDirty && !window.confirm("You have unsaved changes. Open another project and discard them?")) {
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);

    try {
      const result = await window.latexai.projects.openFromDialog();

      if (!result.cancelled && result.project) {
        await activateProject(result.project);
      }
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to open project.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function selectFile(filePath: string): Promise<void> {
    if (!project) {
      return;
    }

    if (isDirty && !window.confirm("You have unsaved changes. Switch files and discard them?")) {
      return;
    }

    await loadFile(project, filePath);
  }

  async function saveBeforeProjectTreeMutation(): Promise<boolean> {
    if (!isDirty) {
      return true;
    }

    return saveActiveFile();
  }

  async function createProjectEntry(kind: "file" | "directory"): Promise<void> {
    if (!window.latexai || !project) {
      setProjectError("Open or create a project before changing files.");
      return;
    }

    const requestedPath = window.prompt(
      kind === "file" ? "New file path" : "New folder path",
      kind === "file" ? "sections/new_section.tex" : "figures"
    );
    const entryPath = requestedPath?.trim();
    if (!entryPath) {
      return;
    }

    if (!(await saveBeforeProjectTreeMutation())) {
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);

    try {
      const updatedProject = await window.latexai.projects.createEntry({
        rootPath: project.rootPath,
        path: entryPath,
        kind
      });
      setProject(updatedProject);

      if (kind === "file") {
        await loadFile(updatedProject, entryPath);
      }

      await Promise.all([reindexProject(updatedProject), reindexKnowledge(updatedProject)]);
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to create project entry.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function renameProjectEntry(filePath: string): Promise<void> {
    if (!window.latexai || !project) {
      setProjectError("Open or create a project before changing files.");
      return;
    }

    const requestedPath = window.prompt("Rename or move project entry", filePath);
    const nextPath = requestedPath?.trim();
    if (!nextPath || nextPath === filePath) {
      return;
    }

    if (!(await saveBeforeProjectTreeMutation())) {
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);

    try {
      const updatedProject = await window.latexai.projects.renameEntry({
        rootPath: project.rootPath,
        fromPath: filePath,
        toPath: nextPath
      });
      setProject(updatedProject);

      if (activeFilePath === filePath || activeFilePath?.startsWith(`${filePath}/`)) {
        const nextActivePath = activeFilePath === filePath ? nextPath : `${nextPath}${activeFilePath.slice(filePath.length)}`;
        await loadFile(updatedProject, nextActivePath);
      }

      await Promise.all([reindexProject(updatedProject), reindexKnowledge(updatedProject)]);
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to rename project entry.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function deleteProjectEntry(filePath: string): Promise<void> {
    if (!window.latexai || !project) {
      setProjectError("Open or create a project before changing files.");
      return;
    }

    if (!window.confirm(`Delete ${filePath}? This cannot be undone.`)) {
      return;
    }

    if (!(await saveBeforeProjectTreeMutation())) {
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);

    try {
      const updatedProject = await window.latexai.projects.deleteEntry({
        rootPath: project.rootPath,
        path: filePath
      });
      setProject(updatedProject);

      if (activeFilePath === filePath || activeFilePath?.startsWith(`${filePath}/`)) {
        setActiveFilePath(null);
        setFileContent("");
        setLastSavedContent("");
        setLastSavedContentHash(null);
        setSaveConflict(null);
      }

      await Promise.all([reindexProject(updatedProject), reindexKnowledge(updatedProject)]);
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to delete project entry.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  function notePastedText(textLength: number): void {
    pendingPasteTextLengthRef.current = textLength;
  }

  function handleFileContentChange(nextContent: string): void {
    const insertedTextLength = Math.max(0, nextContent.length - fileContent.length);
    const removedTextLength = Math.max(0, fileContent.length - nextContent.length);
    const pendingPasteLength = pendingPasteTextLengthRef.current;
    pendingPasteTextLengthRef.current = 0;
    setFileContent(nextContent);

    if (!project || !activeFilePath || !window.latexai || (insertedTextLength === 0 && removedTextLength === 0)) {
      return;
    }

    const eventType =
      pendingPasteLength > 0
        ? "paste"
        : insertedTextLength >= 120
          ? "bulk_insert"
          : insertedTextLength > 0
            ? "typing"
            : "deletion";

    void recordAuthorshipEvent(eventType, insertedTextLength, removedTextLength, nextContent);
  }

  async function recordAuthorshipEvent(
    eventType: "typing" | "paste" | "bulk_insert" | "deletion" | "ai_suggestion_applied" | "file_save",
    insertedTextLength: number,
    removedTextLength: number,
    content: string,
    filePath = activeFilePath
  ): Promise<void> {
    if (!window.latexai || !project || !filePath) {
      return;
    }

    try {
      await window.latexai.authorship.recordEvent({
        rootPath: project.rootPath,
        filePath,
        eventType,
        insertedTextLength,
        removedTextLength,
        contentHash: localContentHash(content)
      });
    } catch {
      // Authorship auditing is best-effort and must never block manuscript editing.
    }
  }

  async function saveActiveFile(): Promise<boolean> {
    if (!window.latexai || !project || !activeFilePath) {
      return false;
    }

    setIsProjectBusy(true);
    setProjectError(null);
    setSaveConflict(null);

    try {
      const savedFile = await window.latexai.projects.saveFile({
        rootPath: project.rootPath,
        filePath: activeFilePath,
        content: fileContent,
        expectedContentHash: lastSavedContentHash ?? undefined
      });

      setFileContent(savedFile.content);
      setLastSavedContent(savedFile.content);
      setLastSavedContentHash(savedFile.contentHash);
      void recordAuthorshipEvent("file_save", 0, 0, savedFile.content);
      await Promise.all([reindexProject(project), reindexKnowledge(project)]);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save file.";
      setProjectError(message);
      if (message.includes("File changed on disk")) {
        await loadSaveConflict(message);
      }
      return false;
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function loadSaveConflict(message: string): Promise<void> {
    if (!window.latexai || !project || !activeFilePath) {
      return;
    }

    try {
      const diskFile = await window.latexai.projects.readFile({
        rootPath: project.rootPath,
        filePath: activeFilePath
      });

      setSaveConflict({
        diskContent: diskFile.content,
        editorContent: fileContent,
        filePath: activeFilePath,
        message
      });
    } catch {
      setSaveConflict(null);
    }
  }

  async function reloadConflictFromDisk(): Promise<void> {
    if (!saveConflict || !project) {
      return;
    }

    await loadFile(project, saveConflict.filePath);
    setProjectError(null);
    setSaveConflict(null);
    await Promise.all([reindexProject(project), reindexKnowledge(project)]);
  }

  function keepEditingAfterConflict(): void {
    setProjectError(null);
    setSaveConflict(null);
  }

  async function overwriteConflictWithEditor(): Promise<void> {
    if (!window.latexai || !project || !activeFilePath) {
      return;
    }

    setIsProjectBusy(true);
    setProjectError(null);

    try {
      const savedFile = await window.latexai.projects.saveFile({
        rootPath: project.rootPath,
        filePath: activeFilePath,
        content: fileContent
      });

      setFileContent(savedFile.content);
      setLastSavedContent(savedFile.content);
      setLastSavedContentHash(savedFile.contentHash);
      setSaveConflict(null);
      await Promise.all([reindexProject(project), reindexKnowledge(project)]);
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to overwrite file.");
    } finally {
      setIsProjectBusy(false);
    }
  }

  async function refreshDocumentIndex(): Promise<void> {
    if (!project) {
      setDocumentError("Open or create a project before indexing.");
      setKnowledgeError("Open or create a project before indexing.");
      return;
    }

    if (isDirty) {
      const saved = await saveActiveFile();
      if (!saved) {
        setDocumentError("Could not save the active file before indexing.");
      }
      return;
    }

    await Promise.all([reindexProject(project), reindexKnowledge(project)]);
  }

  async function compileProject(): Promise<void> {
    if (!window.latexai || !project) {
      setCompileError("Open or create a project before compiling.");
      return;
    }

    setCompileError(null);
    setIsCompiling(true);

    try {
      if (isDirty) {
        const saved = await saveActiveFile();
        if (!saved) {
          setCompileError("Could not save the active file before compiling.");
          return;
        }
      }

      const result = await window.latexai.compile.project({
        rootPath: project.rootPath,
        mainFile: project.mainFile
      });

      setCompileResult(result);
      setPdfPreview(null);
      setPdfError(null);
      if (result.status === "tool_missing") {
        setCompileError("latexmk is not available. Install a LaTeX distribution and try again.");
      } else if (result.status === "failed") {
        setCompileError("Compilation failed. Review the diagnostics and logs.");
      } else if (result.pdfPath) {
        await loadPdfPreview(project.rootPath, result.pdfPath);
      }
    } catch (error) {
      setCompileError(error instanceof Error ? error.message : "Unable to compile project.");
    } finally {
      setIsCompiling(false);
    }
  }

  async function openDiagnostic(diagnostic: CompileDiagnostic): Promise<void> {
    if (!project) {
      return;
    }

    if (isDirty && !window.confirm("You have unsaved changes. Open diagnostic source and discard them?")) {
      return;
    }

    await loadFile(project, diagnostic.filePath);

    if (diagnostic.line) {
      setLineJumpRequest({
        filePath: diagnostic.filePath,
        line: diagnostic.line,
        requestedAt: Date.now()
      });
    }
  }

  async function openDocumentDiagnostic(diagnostic: DocumentDiagnostic): Promise<void> {
    await openSourceLocation(diagnostic.filePath, diagnostic.line);
  }

  async function openSection(section: DocumentSection): Promise<void> {
    await openSourceLocation(section.filePath, section.line);
  }

  async function openKnowledgeChunk(chunk: KnowledgeChunk): Promise<void> {
    await openSourceLocation(chunk.filePath, chunk.startLine);
  }

  async function openSourceLocation(filePath: string, line: number): Promise<void> {
    if (!project) {
      return;
    }

    if (isDirty && !window.confirm("You have unsaved changes. Open source location and discard them?")) {
      return;
    }

    await loadFile(project, filePath);
    setLineJumpRequest({
      filePath,
      line,
      requestedAt: Date.now()
    });
  }

  async function refreshGitStatus(): Promise<GitStatus | null> {
    if (!window.latexai || !project) {
      setGitError("Open a project before using Git.");
      return null;
    }

    setIsGitBusy(true);
    setGitError(null);

    try {
      const status = await window.latexai.git.status({ rootPath: project.rootPath });
      setGitStatus(status);
      return status;
    } catch (error) {
      setGitError(error instanceof Error ? error.message : "Unable to read Git status.");
      return null;
    } finally {
      setIsGitBusy(false);
    }
  }

  function applyGitOperationResult(result: GitOperationResult): void {
    if (result.gitStatus) {
      setGitStatus(result.gitStatus);
    }

    if (result.status === "success") {
      setGitError(null);
      setGitNotice(result.message);
      return;
    }

    setGitNotice(null);
    setGitError(result.message);
  }

  function latestAiReviewSnapshot(): string {
    const latestReview = [...chatMessages].reverse().find((message) => message.review)?.review;

    return JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        activeFilePath,
        review: latestReview
          ? {
              status: latestReview.status,
              model: latestReview.model,
              profile: latestReview.reviewProfile?.name ?? null,
              summary: latestReview.summary,
              suggestedEditCount: latestReview.suggestedEdits.length
            }
          : null
      },
      null,
      2
    );
  }

  async function runGitOperation(operation: () => Promise<GitOperationResult>): Promise<void> {
    if (!project) {
      setGitError("Open a project before using Git.");
      return;
    }

    setIsGitBusy(true);
    setGitError(null);
    setGitNotice(null);

    try {
      applyGitOperationResult(await operation());
    } catch (error) {
      setGitError(error instanceof Error ? error.message : "Git operation failed.");
    } finally {
      setIsGitBusy(false);
    }
  }

  async function openGitPanel(): Promise<void> {
    setIsGitPanelOpen(true);
    setGitNotice(null);
    await refreshGitStatus();
  }

  async function initializeGit(): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before initializing Git.");
      return;
    }

    await runGitOperation(() => window.latexai!.git.init({ rootPath: project.rootPath }));
  }

  async function commitGit(message: string): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before committing.");
      return;
    }

    if (isDirty) {
      const saved = await saveActiveFile();
      if (!saved) {
        setGitError("Could not save the active file before committing.");
        return;
      }
    }

    await runGitOperation(() =>
      window.latexai!.git.commit({
        rootPath: project.rootPath,
        message,
        aiReviewSnapshot: latestAiReviewSnapshot()
      })
    );
    setGitDiff(null);
  }

  async function selectGitDiff(filePath: string | null): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before viewing diffs.");
      return;
    }

    setIsGitBusy(true);
    setGitError(null);

    try {
      setGitDiff(
        await window.latexai.git.diff({
          rootPath: project.rootPath,
          ...(filePath ? { filePath } : {})
        })
      );
    } catch (error) {
      setGitError(error instanceof Error ? error.message : "Unable to load Git diff.");
    } finally {
      setIsGitBusy(false);
    }
  }

  async function setGitRemote(url: string): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before connecting a remote.");
      return;
    }

    await runGitOperation(() =>
      window.latexai!.git.setRemote({
        rootPath: project.rootPath,
        name: "origin",
        url
      })
    );
  }

  async function changeGitBranch(branchName: string, create: boolean): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before changing branches.");
      return;
    }

    await runGitOperation(() =>
      window.latexai!.git.branch({
        rootPath: project.rootPath,
        branchName,
        create
      })
    );
  }

  async function pullGit(): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before pulling.");
      return;
    }

    await runGitOperation(() => window.latexai!.git.pull({ rootPath: project.rootPath, remote: "origin" }));
  }

  async function pushGit(): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before pushing.");
      return;
    }

    await runGitOperation(() => window.latexai!.git.push({ rootPath: project.rootPath, remote: "origin" }));
  }

  async function restoreGitVersion(commitHash: string, filePath: string | null): Promise<void> {
    if (!window.latexai || !project) {
      setGitError("Open a project before restoring a version.");
      return;
    }

    if (!window.confirm(`Restore ${filePath ?? "the project"} from ${commitHash.slice(0, 10)}?`)) {
      return;
    }

    await runGitOperation(() =>
      window.latexai!.git.restore({
        rootPath: project.rootPath,
        commitHash,
        ...(filePath ? { filePath } : {})
      })
    );

    if (filePath) {
      await loadFile(project, filePath);
    }

    await Promise.all([reindexProject(project), reindexKnowledge(project)]);
  }

  async function applySuggestedEdit(edit: SupervisorSuggestedEdit): Promise<void> {
    if (!window.latexai || !project) {
      setSuggestedEditStatuses((statuses) => ({
        ...statuses,
        [edit.id]: {
          status: "failed",
          message: "Open a project before applying a suggested edit."
        }
      }));
      return;
    }

    if (isDirty) {
      const saved = await saveActiveFile();
      if (!saved) {
        setSuggestedEditStatuses((statuses) => ({
          ...statuses,
          [edit.id]: {
            status: "failed",
            message: "Could not save the current file before applying the suggested edit."
          }
        }));
        return;
      }
    }

    setApplyingSuggestedEditIds((ids) => [...ids.filter((id) => id !== edit.id), edit.id]);
    setSuggestedEditStatuses((statuses) => {
      const nextStatuses = { ...statuses };
      delete nextStatuses[edit.id];
      return nextStatuses;
    });

    try {
      const result = await window.latexai.supervisor.applyEdit({
        rootPath: project.rootPath,
        edit
      });

      setSuggestedEditStatuses((statuses) => ({
        ...statuses,
        [edit.id]: {
          status: result.status,
          message: result.message,
          validation: result.validation
        }
      }));

      if (result.status === "applied" && result.content !== null) {
        void recordAuthorshipEvent(
          "ai_suggestion_applied",
          Math.max(0, edit.replacementText.length - edit.currentText.length),
          Math.max(0, edit.currentText.length - edit.replacementText.length),
          result.content,
          result.filePath
        );
        await loadFile(project, result.filePath);

        setLineJumpRequest({
          filePath: result.filePath,
          line: edit.startLine,
          requestedAt: Date.now()
        });
        await Promise.all([reindexProject(project), reindexKnowledge(project)]);
      }
    } catch (error) {
      setSuggestedEditStatuses((statuses) => ({
        ...statuses,
        [edit.id]: {
          status: "failed",
          message: error instanceof Error ? error.message : "Unable to apply suggested edit."
        }
      }));
    } finally {
      setApplyingSuggestedEditIds((ids) => ids.filter((id) => id !== edit.id));
    }
  }

  function selectReviewProfile(profileId: ReviewerProfileId): void {
    const profile = REVIEWER_PROFILE_BY_ID[profileId];
    setSelectedReviewProfileId(profile.id);
    setProfileChecklistDraft(profile.checklist.join("\n"));
  }

  function currentReviewerProfile(): ReviewerProfile {
    const baseProfile = REVIEWER_PROFILE_BY_ID[selectedReviewProfileId];
    const checklist = profileChecklistDraft
      .split(/\r?\n/u)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 24);

    return {
      ...baseProfile,
      checklist: checklist.length > 0 ? checklist : baseProfile.checklist
    };
  }

  async function sendChatMessage(content: string, agentMode: ChatAgentMode): Promise<void> {
    const trimmedContent = content.trim();
    if (!trimmedContent || isReviewingChat) {
      return;
    }

    const createdAt = new Date().toISOString();
    const messageId = Date.now();
    const context = {
      activeFilePath,
      sectionTitle: nearestSectionTitle(documentIndex, activeFilePath),
      diagnosticCount: documentIndex?.diagnostics.length ?? 0,
      agentMode
    };
    const agentPrompt = promptForAgentMode(trimmedContent, agentMode);
    const reviewProfile = currentReviewerProfile();
    const userMessage: ChatMessage = {
      id: `user-${messageId}`,
      role: "user",
      content: trimmedContent,
      createdAt,
      context
    };

    setChatMessages((messages) => [...messages, userMessage]);
    setRightPaneMode("chat");

    if (!window.latexai || !project || !activeFilePath) {
      setChatMessages((messages) => [
        ...messages,
        {
          id: `assistant-${messageId}`,
          role: "assistant",
          content: buildLocalAssistantReply({
            activeFilePath,
            documentIndex,
            agentMode,
            reviewProfile,
            userPrompt: trimmedContent
          }),
          createdAt: new Date().toISOString(),
          context
        }
      ]);
      return;
    }

    setIsReviewingChat(true);

    try {
      const review = await window.latexai.supervisor.review({
        rootPath: project.rootPath,
        activeFilePath,
        userPrompt: agentPrompt,
        draftContent: fileContent,
        documentIndex: documentIndex ?? null,
        reviewProfile
      });
      const assistantMessage: ChatMessage = {
        id: `assistant-${messageId}`,
        role: "assistant",
        content: buildSupervisorReply(review),
        createdAt: new Date().toISOString(),
        context,
        review
      };

      setChatMessages((messages) => [...messages, assistantMessage]);
    } catch (error) {
      setChatMessages((messages) => [
        ...messages,
        {
          id: `assistant-${messageId}`,
          role: "assistant",
          content:
            error instanceof Error
              ? `Supervisor review failed: ${error.message}`
              : "Supervisor review failed before it could return a structured response.",
          createdAt: new Date().toISOString(),
          context
        }
      ]);
    } finally {
      setIsReviewingChat(false);
    }
  }

  async function runFullPaperReview(): Promise<void> {
    if (isRunningAdvancedReview) {
      return;
    }

    const messageId = Date.now();
    const context = {
      activeFilePath,
      sectionTitle: nearestSectionTitle(documentIndex, activeFilePath),
      diagnosticCount: documentIndex?.diagnostics.length ?? 0
    };

    setRightPaneMode("chat");

    if (!window.latexai || !project || !documentIndex) {
      setChatMessages((messages) => [
        ...messages,
        {
          id: `assistant-advanced-missing-${messageId}`,
          role: "assistant",
          content: "Open and index a project before running the full paper review.",
          createdAt: new Date().toISOString(),
          context
        }
      ]);
      return;
    }

    setIsRunningAdvancedReview(true);

    try {
      const report = await window.latexai.advancedReview.run({
        rootPath: project.rootPath,
        mainFile: project.mainFile,
        documentIndex,
        reviewProfile: currentReviewerProfile()
      });
      setChatMessages((messages) => [
        ...messages,
        {
          id: `assistant-advanced-${messageId}`,
          role: "assistant",
          content: report.summary,
          createdAt: new Date().toISOString(),
          context,
          advancedReview: report
        }
      ]);
    } catch (error) {
      setChatMessages((messages) => [
        ...messages,
        {
          id: `assistant-advanced-failed-${messageId}`,
          role: "assistant",
          content:
            error instanceof Error
              ? `Full paper review failed: ${error.message}`
              : "Full paper review failed before it could return a structured report.",
          createdAt: new Date().toISOString(),
          context
        }
      ]);
    } finally {
      setIsRunningAdvancedReview(false);
    }
  }

  async function exportAdvancedReview(report: AdvancedReviewReport): Promise<void> {
    if (!window.latexai || !project) {
      setProjectError("Open a project before exporting the review report.");
      return;
    }

    setIsExportingAdvancedReview(true);
    setProjectError(null);
    setProjectNotice(null);

    try {
      const result = await window.latexai.advancedReview.export({
        rootPath: project.rootPath,
        report
      });

      if (result.status === "exported") {
        setProjectNotice(result.message);
      } else {
        setProjectError(result.message);
      }
    } catch (error) {
      setProjectError(error instanceof Error ? error.message : "Unable to export advanced review report.");
    } finally {
      setIsExportingAdvancedReview(false);
    }
  }

  async function exportLocalDataManifest(): Promise<void> {
    if (!window.latexai || !project) {
      setLocalDataError("Open a project before exporting local data.");
      return;
    }

    setIsRefreshingLocalData(true);
    setLocalDataError(null);
    setLocalDataNotice(null);

    try {
      const result = await window.latexai.privacy.exportLocalDataManifest({
        rootPath: project.rootPath
      });

      if (result.status === "exported") {
        setLocalDataNotice(result.message);
        await refreshLocalDataStatus(project);
      } else {
        setLocalDataError(result.message);
      }
    } catch (error) {
      setLocalDataError(error instanceof Error ? error.message : "Unable to export local data manifest.");
    } finally {
      setIsRefreshingLocalData(false);
    }
  }

  async function exportAuthorshipReport(): Promise<void> {
    if (!window.latexai || !project) {
      setLocalDataError("Open a project before generating an authorship report.");
      return;
    }

    setIsRefreshingLocalData(true);
    setLocalDataError(null);
    setLocalDataNotice(null);

    try {
      const result = await window.latexai.authorship.exportReport({
        rootPath: project.rootPath
      });

      if (result.status === "exported" && result.report) {
        const externalInsertedCharacters =
          result.report.pastedCharacters + result.report.bulkInsertedCharacters + result.report.aiInsertedCharacters;

        setLocalDataNotice(
          `${result.message} ${result.report.statement} Audit events: ${result.report.auditEventCount}; typed characters: ${result.report.typedCharacters}; external/AI inserted characters: ${externalInsertedCharacters}.`
        );
        await refreshLocalDataStatus(project);
      } else {
        setLocalDataError(result.message);
      }
    } catch (error) {
      setLocalDataError(error instanceof Error ? error.message : "Unable to generate authorship report.");
    } finally {
      setIsRefreshingLocalData(false);
    }
  }

  async function clearLocalData(kinds: ClearableLocalDataArtifactKind[]): Promise<void> {
    if (!window.latexai || !project) {
      setLocalDataError("Open a project before clearing local data.");
      return;
    }

    if (!window.confirm(`Clear ${kinds.join(", ")} local data for this project?`)) {
      return;
    }

    setIsRefreshingLocalData(true);
    setLocalDataError(null);
    setLocalDataNotice(null);

    try {
      const result = await window.latexai.privacy.clearLocalData({
        rootPath: project.rootPath,
        kinds
      });

      setLocalDataStatus(result.updatedStatus);
      if (result.status === "cleared") {
        setLocalDataNotice(result.message);
      } else {
        setLocalDataError(result.message);
      }
    } catch (error) {
      setLocalDataError(error instanceof Error ? error.message : "Unable to clear local data.");
    } finally {
      setIsRefreshingLocalData(false);
    }
  }

  const lineMarkers = buildLineMarkers({
    activeFilePath,
    chatMessages,
    compileDiagnostics: compileResult?.diagnostics ?? [],
    documentDiagnostics: documentIndex?.diagnostics ?? [],
    suggestedEditStatuses
  });

  return (
    <Workbench
      appInfo={systemState.appInfo}
      activeFilePath={activeFilePath}
      applyingSuggestedEditIds={applyingSuggestedEditIds}
      chatMessages={chatMessages}
      compileError={compileError}
      compileResult={compileResult}
      documentError={documentError}
      documentIndex={documentIndex}
      gitDiff={gitDiff}
	      gitError={gitError}
	      gitNotice={gitNotice}
	      gitStatus={gitStatus}
	      collaborationError={collaborationError}
	      collaborationStatus={collaborationStatus}
	      localDataError={localDataError}
	      localDataNotice={localDataNotice}
	      localDataStatus={localDataStatus}
	      healthCheck={systemState.healthCheck}
      runtimeSettings={systemState.runtimeSettings}
      bridgeError={systemState.error}
      fileContent={fileContent}
      isCompiling={isCompiling}
      isDirty={isDirty}
      isIndexingDocument={isIndexingDocument}
      isIndexingKnowledge={isIndexingKnowledge}
      isExportingAdvancedReview={isExportingAdvancedReview}
      isRunningAdvancedReview={isRunningAdvancedReview}
      isPdfLoading={isPdfLoading}
      isProjectBusy={isProjectBusy}
      isCachingTemplates={isCachingTemplates}
      isImportingGitHubTemplate={isImportingGitHubTemplate}
      isImportingTemplate={isImportingTemplate}
	      isGitBusy={isGitBusy}
	      isGitPanelOpen={isGitPanelOpen}
	      isCollaborationPanelOpen={isCollaborationPanelOpen}
	      isPrivacyPanelOpen={isPrivacyPanelOpen}
	      isRefreshingCollaboration={isRefreshingCollaboration}
	      isRefreshingLocalData={isRefreshingLocalData}
	      isRefreshingTemplateCache={isRefreshingTemplateCache}
      isRefreshingSystem={isRefreshingSystem}
      isRuntimeSettingsOpen={isRuntimeSettingsOpen}
      isReviewingChat={isReviewingChat}
      isSavingRuntimeSettings={isSavingRuntimeSettings}
      isTemplateDialogOpen={isTemplateDialogOpen}
      knowledgeError={knowledgeError}
      knowledgeIndex={knowledgeIndex}
      lineJumpRequest={lineJumpRequest}
      lineMarkers={lineMarkers}
      profileChecklistDraft={profileChecklistDraft}
      reviewerProfiles={REVIEWER_PROFILES}
      selectedReviewProfileId={selectedReviewProfileId}
      onApplySuggestedEdit={(edit) => void applySuggestedEdit(edit)}
      onExportAdvancedReview={(report) => void exportAdvancedReview(report)}
      onCloseRuntimeSettings={() => {
        setRuntimeSettingsError(null);
        setIsRuntimeSettingsOpen(false);
      }}
      onCloseTemplateDialog={() => {
        setTemplateError(null);
        setTemplateCacheNotice(null);
        setIsTemplateDialogOpen(false);
      }}
      onCompileProject={() => void compileProject()}
      onCacheTemplates={() => void cacheOfficialTemplates()}
      onCreateProject={openTemplateDialog}
      onCreateProjectDirectory={() => void createProjectEntry("directory")}
      onCreateProjectFile={() => void createProjectEntry("file")}
      onCreateProjectFromTemplate={(templateId) => void createProject(templateId)}
      onDeleteProjectEntry={(filePath) => void deleteProjectEntry(filePath)}
      onFileContentChange={handleFileContentChange}
      onFilePasteText={notePastedText}
      onGitBranch={(branchName, create) => void changeGitBranch(branchName, create)}
      onGitCommit={(message) => void commitGit(message)}
      onGitInitialize={() => void initializeGit()}
      onGitPull={() => void pullGit()}
      onGitPush={() => void pushGit()}
      onGitRefresh={() => void refreshGitStatus()}
      onGitRestore={(commitHash, filePath) => void restoreGitVersion(commitHash, filePath)}
      onGitSelectDiff={(filePath) => void selectGitDiff(filePath)}
      onGitSetRemote={(url) => void setGitRemote(url)}
	      onOpenChat={() => {
	        setRightPaneMode("chat");
	      }}
	      onOpenCollaborationPanel={() => {
	        setIsCollaborationPanelOpen(true);
	        void refreshCollaborationStatus();
	      }}
	      onOpenGitPanel={() => void openGitPanel()}
      onOpenDiagnostic={(diagnostic) => void openDiagnostic(diagnostic)}
      onOpenDocumentDiagnostic={(diagnostic) => void openDocumentDiagnostic(diagnostic)}
      onOpenKnowledgeChunk={(chunk) => void openKnowledgeChunk(chunk)}
	      onOpenProject={() => void openProject()}
	      onOpenPrivacyPanel={() => {
	        setIsPrivacyPanelOpen(true);
	        setLocalDataNotice(null);
	        void refreshLocalDataStatus();
	      }}
	      onImportTemplateFromGitHub={() => void importTemplateFromGitHub()}
      onImportTemplateZip={() => void importTemplateZip()}
      onOpenRuntimeSettings={() => {
        setRuntimeSettingsError(null);
        setIsRuntimeSettingsOpen(true);
      }}
	      onCloseGitPanel={() => {
	        setGitError(null);
	        setGitNotice(null);
	        setIsGitPanelOpen(false);
	      }}
	      onCloseCollaborationPanel={() => {
	        setCollaborationError(null);
	        setIsCollaborationPanelOpen(false);
	      }}
	      onClosePrivacyPanel={() => {
	        setLocalDataError(null);
	        setLocalDataNotice(null);
	        setIsPrivacyPanelOpen(false);
	      }}
      onOpenSection={(section) => void openSection(section)}
      onOpenSuggestedEdit={(edit) => void openSourceLocation(edit.filePath, edit.startLine)}
      onProfileChecklistChange={setProfileChecklistDraft}
      onRenameProjectEntry={(filePath) => void renameProjectEntry(filePath)}
	      onRefreshDocumentIndex={() => void refreshDocumentIndex()}
	      onRefreshCollaborationStatus={() => void refreshCollaborationStatus()}
	      onRefreshLocalDataStatus={() => void refreshLocalDataStatus()}
	      onRefreshSystem={() => void refreshSystemState()}
      onRefreshTemplateCache={() => void refreshTemplateCacheStatus()}
	      onRightPaneModeChange={setRightPaneMode}
	      onRunAdvancedReview={() => void runFullPaperReview()}
	      onClearLocalData={(kinds) => void clearLocalData(kinds)}
	      onExportAuthorshipReport={() => void exportAuthorshipReport()}
	      onExportLocalDataManifest={() => void exportLocalDataManifest()}
	      onReviewProfileChange={selectReviewProfile}
      onSaveFile={() => void saveActiveFile()}
      onSaveProjectAsTemplate={() => void saveProjectAsTemplate()}
      onSaveRuntimeSettings={(settings) => void saveRuntimeSettings(settings)}
      onSelectFile={(filePath) => void selectFile(filePath)}
      onSendChatMessage={(message, agentMode) => void sendChatMessage(message, agentMode)}
      pdfError={pdfError}
      pdfPreview={pdfPreview}
      project={project}
      projectError={projectError}
      projectNotice={projectNotice}
      readyServiceCount={readyServiceCount}
      rightPaneMode={rightPaneMode}
      runtimeSettingsError={runtimeSettingsError}
      saveConflict={saveConflict}
      suggestedEditStatuses={suggestedEditStatuses}
      templateCacheEntries={templateCacheEntries}
      templateCacheNotice={templateCacheNotice}
      templateError={templateError}
      templates={templates}
      onKeepEditingConflict={keepEditingAfterConflict}
      onOverwriteConflict={() => void overwriteConflictWithEditor()}
      onReloadConflict={() => void reloadConflictFromDisk()}
    />
  );
}

function nearestSectionTitle(
  documentIndex: DocumentIndex | null,
  activeFilePath: string | null
): string | null {
  if (!documentIndex || !activeFilePath) {
    return null;
  }

  return documentIndex.sections.find((section) => section.filePath === activeFilePath)?.title ?? null;
}

function flattenProjectFilePaths(nodes: FileTreeNode[]): string[] {
  const files: string[] = [];

  function visit(treeNodes: FileTreeNode[]): void {
    for (const node of treeNodes) {
      if (node.kind === "file") {
        files.push(node.path);
      }

      if (node.children) {
        visit(node.children);
      }
    }
  }

  visit(nodes);
  return files;
}

function buildLocalAssistantReply(input: {
  activeFilePath: string | null;
  agentMode: ChatAgentMode;
  documentIndex: DocumentIndex | null;
  reviewProfile: ReviewerProfile;
  userPrompt: string;
}): string {
  const activeFileText = input.activeFilePath ? ` in ${input.activeFilePath}` : "";
  const modeText = labelForAgentMode(input.agentMode);
  const diagnostics = input.documentIndex?.diagnostics.slice(0, 3) ?? [];
  const diagnosticSummary =
    diagnostics.length > 0
      ? diagnostics.map((diagnostic) => `- ${diagnostic.message}`).join("\n")
      : "- No deterministic findings are currently open.";

  return [
    `I can help plan edits${activeFileText} in ${modeText} mode using the ${input.reviewProfile.name} profile.`,
    "",
    "Before changing text, I would check:",
    diagnosticSummary,
    "",
    `Profile checklist: ${input.reviewProfile.checklist.slice(0, 3).join(" · ")}`,
    "",
    `For your request, "${input.userPrompt}", I would first identify the exact claim or paragraph, then suggest a minimal rewrite that preserves the LaTeX structure. When the agent backend is connected, this same chat will be able to propose source-linked patches for approval.`
  ].join("\n");
}

function labelForAgentMode(agentMode: ChatAgentMode): string {
  const labels: Record<ChatAgentMode, string> = {
    supervisor: "Supervisor",
    latex_agent: "LaTeX Agent",
    compile_fixer: "Compile Fixer",
    evidence_reviewer: "Evidence Reviewer"
  };

  return labels[agentMode];
}

function promptForAgentMode(content: string, agentMode: ChatAgentMode): string {
  if (agentMode === "latex_agent") {
    return `LaTeX Agent mode: treat this as a LaTeX formatting, source tooling, or document-structure request when applicable. Preserve author-written prose and use approval-only edits. User request: ${content}`;
  }

  if (agentMode === "compile_fixer") {
    return `Compile Fixer mode: focus on build diagnostics, LaTeX syntax, missing packages, missing files, citations, and minimal compile-safe repairs. Do not generate manuscript ideas. User request: ${content}`;
  }

  if (agentMode === "evidence_reviewer") {
    return `Evidence Reviewer mode: check claims against indexed project evidence, experiment logs, tables, citations, and local knowledge. Do not invent results; identify missing evidence. User request: ${content}`;
  }

  return content;
}

function buildSupervisorReply(review: SupervisorReviewResult): string {
  if (review.status === "success") {
    const editCount = review.suggestedEdits.length;
    const editSummary =
      editCount === 0
        ? "I did not create a source edit proposal for this message."
        : `I prepared ${editCount} approval-only suggested edit${editCount === 1 ? "" : "s"}.`;

    return [review.summary, "", editSummary].join("\n");
  }

  if (review.status === "tool_missing") {
    return [
      review.summary,
      "",
      "The chat is still usable for planning, but source-linked AI suggestions need a running local Ollama model."
    ].join("\n");
  }

  if (review.status === "invalid_response") {
    return [
      "The local model responded, but not in the validated supervisor-review format.",
      "",
      review.summary
    ].join("\n");
  }

  return review.summary;
}

function buildLineMarkers(input: {
  activeFilePath: string | null;
  chatMessages: ChatMessage[];
  compileDiagnostics: CompileDiagnostic[];
  documentDiagnostics: DocumentDiagnostic[];
  suggestedEditStatuses: Record<string, SuggestedEditUiStatus>;
}): EditorLineMarker[] {
  if (!input.activeFilePath) {
    return [];
  }

  const compileMarkers: EditorLineMarker[] = input.compileDiagnostics
    .filter((diagnostic) => diagnostic.filePath === input.activeFilePath && diagnostic.line)
    .map((diagnostic) => ({
      id: `compile-${diagnostic.id}`,
      line: diagnostic.line ?? 1,
      severity: diagnostic.severity,
      category: diagnostic.category,
      message: diagnostic.message
    }));

  const documentMarkers: EditorLineMarker[] = input.documentDiagnostics
    .filter((diagnostic) => diagnostic.filePath === input.activeFilePath)
    .map((diagnostic) => ({
      id: `document-${diagnostic.id}`,
      line: diagnostic.line,
      severity: diagnostic.severity,
      category: diagnostic.category,
      message: diagnostic.message
    }));

  const suggestionMarkers = latestPendingSupervisorSuggestions(input.chatMessages, input.suggestedEditStatuses)
    .filter((edit) => edit.filePath === input.activeFilePath)
    .map((edit) => ({
      id: `suggestion-${edit.id}`,
      line: edit.startLine,
      severity: edit.confidence,
      category: `suggestion_${edit.issueCategory}`,
      message: `${edit.title} (${edit.confidence} confidence)`
    }));

  return [...compileMarkers, ...documentMarkers, ...suggestionMarkers];
}

function latestPendingSupervisorSuggestions(
  chatMessages: ChatMessage[],
  suggestedEditStatuses: Record<string, SuggestedEditUiStatus>
): SupervisorSuggestedEdit[] {
  const latestReview = [...chatMessages].reverse().find((message) => message.review)?.review;

  if (!latestReview) {
    return [];
  }

  return latestReview.suggestedEdits.filter((edit) => suggestedEditStatuses[edit.id]?.status !== "applied");
}

function localContentHash(content: string): string {
  let hash = 5381;
  for (let index = 0; index < content.length; index += 1) {
    hash = (hash * 33) ^ content.charCodeAt(index);
  }

  return `local-${(hash >>> 0).toString(16)}`;
}
