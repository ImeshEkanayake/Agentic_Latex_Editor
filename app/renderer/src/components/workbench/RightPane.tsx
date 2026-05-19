import { Bot, FileText } from "lucide-react";
import type { ReactElement } from "react";
import type { ChatAgentMode, ChatMessage } from "@shared/schemas/chat";
import type { CompileDiagnostic, CompileResult } from "@shared/schemas/compile";
import type { DocumentIndex } from "@shared/schemas/document";
import type { AdvancedReviewReport } from "@shared/schemas/advancedReview";
import type { PdfPreviewData } from "@shared/schemas/pdf";
import type { ReviewerProfile, ReviewerProfileId } from "@shared/schemas/reviewerProfile";
import type { SupervisorApplyEditResult, SupervisorSuggestedEdit } from "@shared/schemas/supervisor";
import { AiChatPanel } from "./AiChatPanel";
import { PdfPreview } from "./PdfPreview";

export type RightPaneMode = "pdf" | "chat";

interface RightPaneProps {
  activeFilePath: string | null;
  applyingSuggestedEditIds: string[];
  chatMessages: ChatMessage[];
  compileResult: CompileResult | null;
  documentIndex: DocumentIndex | null;
  isPdfLoading: boolean;
  isExportingAdvancedReview: boolean;
  isRunningAdvancedReview: boolean;
  isReviewingChat: boolean;
  mode: RightPaneMode;
  profileChecklistDraft: string;
  reviewerProfiles: readonly ReviewerProfile[];
  selectedReviewProfileId: ReviewerProfileId;
  onApplySuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onExportAdvancedReview: (report: AdvancedReviewReport) => void;
  onModeChange: (mode: RightPaneMode) => void;
  onOpenSuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onOpenValidationDiagnostic?: (diagnostic: CompileDiagnostic) => void;
  onProfileChecklistChange: (checklist: string) => void;
  onRunAdvancedReview: () => void;
  onReviewProfileChange: (profileId: ReviewerProfileId) => void;
  onSendChatMessage: (content: string, agentMode: ChatAgentMode) => void;
  pdfError: string | null;
  pdfPreview: PdfPreviewData | null;
  suggestedEditStatuses: Record<string, Pick<SupervisorApplyEditResult, "status" | "message" | "validation">>;
}

export function RightPane({
  activeFilePath,
  applyingSuggestedEditIds,
  chatMessages,
  compileResult,
  documentIndex,
  isPdfLoading,
  isExportingAdvancedReview,
  isRunningAdvancedReview,
  isReviewingChat,
  mode,
  profileChecklistDraft,
  reviewerProfiles,
  selectedReviewProfileId,
  onApplySuggestedEdit,
  onExportAdvancedReview,
  onModeChange,
  onOpenSuggestedEdit,
  onOpenValidationDiagnostic,
  onProfileChecklistChange,
  onRunAdvancedReview,
  onReviewProfileChange,
  onSendChatMessage,
  pdfError,
  pdfPreview,
  suggestedEditStatuses
}: RightPaneProps): ReactElement {
  return (
    <section className="right-pane" aria-label="PDF preview and AI chat">
      <div className="right-pane-switcher" role="tablist" aria-label="Visualizer mode">
        <button
          type="button"
          className={mode === "pdf" ? "right-pane-tab active" : "right-pane-tab"}
          role="tab"
          aria-selected={mode === "pdf"}
          onClick={() => {
            onModeChange("pdf");
          }}
        >
          <FileText size={16} />
          PDF
        </button>
        <button
          type="button"
          className={mode === "chat" ? "right-pane-tab active" : "right-pane-tab"}
          role="tab"
          aria-selected={mode === "chat"}
          onClick={() => {
            onModeChange("chat");
          }}
        >
          <Bot size={16} />
          AI Chat
        </button>
      </div>

      {mode === "pdf" ? (
        <PdfPreview
          compileResult={compileResult}
          isLoading={isPdfLoading}
          pdfError={pdfError}
          pdfPreview={pdfPreview}
        />
      ) : (
        <AiChatPanel
          activeFilePath={activeFilePath}
          applyingSuggestedEditIds={applyingSuggestedEditIds}
          documentIndex={documentIndex}
          isExportingAdvancedReview={isExportingAdvancedReview}
          isRunningAdvancedReview={isRunningAdvancedReview}
          isReviewing={isReviewingChat}
          messages={chatMessages}
          profileChecklistDraft={profileChecklistDraft}
          reviewerProfiles={reviewerProfiles}
          selectedReviewProfileId={selectedReviewProfileId}
          onApplySuggestedEdit={onApplySuggestedEdit}
          onExportAdvancedReview={onExportAdvancedReview}
          onOpenSuggestedEdit={onOpenSuggestedEdit}
          onOpenValidationDiagnostic={onOpenValidationDiagnostic}
          onProfileChecklistChange={onProfileChecklistChange}
          onRunAdvancedReview={onRunAdvancedReview}
          onReviewProfileChange={onReviewProfileChange}
          onSendMessage={onSendChatMessage}
          suggestedEditStatuses={suggestedEditStatuses}
        />
      )}
    </section>
  );
}
