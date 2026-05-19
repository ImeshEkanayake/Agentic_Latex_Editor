import { Bot, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import type { FormEvent, ReactElement } from "react";
import type { ChatAgentMode, ChatMessage } from "@shared/schemas/chat";
import type { CompileDiagnostic } from "@shared/schemas/compile";
import type { DocumentIndex } from "@shared/schemas/document";
import type { ReviewerProfile, ReviewerProfileId } from "@shared/schemas/reviewerProfile";
import type {
  SupervisorApplyEditResult,
  SupervisorSuggestedEdit
} from "@shared/schemas/supervisor";
import type { AdvancedReviewReport } from "@shared/schemas/advancedReview";
import { AdvancedReviewReportView } from "./AdvancedReviewReportView";
import { SupervisorReviewResultView } from "./SupervisorReviewResultView";

type SuggestedEditUiStatus = Pick<SupervisorApplyEditResult, "status" | "message" | "validation">;

interface AiChatPanelProps {
  activeFilePath: string | null;
  applyingSuggestedEditIds: string[];
  documentIndex: DocumentIndex | null;
  isReviewing: boolean;
  isExportingAdvancedReview: boolean;
  isRunningAdvancedReview: boolean;
  messages: ChatMessage[];
  profileChecklistDraft: string;
  reviewerProfiles: readonly ReviewerProfile[];
  selectedReviewProfileId: ReviewerProfileId;
  onApplySuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onExportAdvancedReview: (report: AdvancedReviewReport) => void;
  onProfileChecklistChange: (checklist: string) => void;
  onRunAdvancedReview: () => void;
  onReviewProfileChange: (profileId: ReviewerProfileId) => void;
  onOpenSuggestedEdit: (edit: SupervisorSuggestedEdit) => void;
  onOpenValidationDiagnostic?: (diagnostic: CompileDiagnostic) => void;
  onSendMessage: (content: string, agentMode: ChatAgentMode) => void;
  suggestedEditStatuses: Record<string, SuggestedEditUiStatus>;
}

const suggestedPrompts = [
  "How should I improve this paragraph?",
  "What would my supervisor question here?",
  "Help me make the claim more precise."
];

const chatModes: Array<{ id: ChatAgentMode; label: string; description: string }> = [
  {
    id: "supervisor",
    label: "Supervisor",
    description: "Reviewer-style paper feedback."
  },
  {
    id: "latex_agent",
    label: "LaTeX Agent",
    description: "Formatting and source tooling."
  },
  {
    id: "compile_fixer",
    label: "Compile Fixer",
    description: "Build diagnostics and minimal fixes."
  },
  {
    id: "evidence_reviewer",
    label: "Evidence Reviewer",
    description: "Claim support against project knowledge."
  }
];

export function AiChatPanel({
  activeFilePath,
  applyingSuggestedEditIds,
  documentIndex,
  isReviewing,
  isExportingAdvancedReview,
  isRunningAdvancedReview,
  messages,
  profileChecklistDraft,
  reviewerProfiles,
  selectedReviewProfileId,
  onApplySuggestedEdit,
  onExportAdvancedReview,
  onProfileChecklistChange,
  onRunAdvancedReview,
  onReviewProfileChange,
  onOpenSuggestedEdit,
  onOpenValidationDiagnostic,
  onSendMessage,
  suggestedEditStatuses
}: AiChatPanelProps): ReactElement {
  const [draftMessage, setDraftMessage] = useState("");
  const [agentMode, setAgentMode] = useState<ChatAgentMode>("supervisor");
  const selectedProfile = reviewerProfiles.find((profile) => profile.id === selectedReviewProfileId) ?? reviewerProfiles[0];

  function submitMessage(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const content = draftMessage.trim();

    if (!content) {
      return;
    }

    onSendMessage(content, agentMode);
    setDraftMessage("");
  }

  const contextLabel = activeFilePath
    ? `${activeFilePath} · ${documentIndex?.diagnostics.length ?? 0} findings`
    : "No active source file";

  return (
    <section className="ai-chat-panel" aria-label="AI revision chat">
      <div className="ai-chat-context">
        <div>
          <span>Supervisor context</span>
          <strong>{contextLabel}</strong>
        </div>
        <Sparkles size={18} />
      </div>

      <div className="review-profile-panel" aria-label="Reviewer profile controls">
        <div className="chat-mode-selector" aria-label="AI agent mode">
          {chatModes.map((mode) => (
            <button
              type="button"
              className={agentMode === mode.id ? "chat-mode-option active" : "chat-mode-option"}
              aria-pressed={agentMode === mode.id}
              disabled={isReviewing}
              key={mode.id}
              title={mode.description}
              onClick={() => {
                setAgentMode(mode.id);
              }}
            >
              <strong>{mode.label}</strong>
              <span>{mode.description}</span>
            </button>
          ))}
        </div>
        <label className="review-profile-field">
          <span>Review profile</span>
          <select
            aria-label="Review profile"
            disabled={isReviewing}
            value={selectedReviewProfileId}
            onChange={(event) => {
              onReviewProfileChange(event.target.value as ReviewerProfileId);
            }}
          >
            {reviewerProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
        </label>
        <label className="review-profile-field">
          <span>Editable checklist</span>
          <textarea
            aria-label="Editable review checklist"
            disabled={isReviewing}
            value={profileChecklistDraft}
            onChange={(event) => {
              onProfileChecklistChange(event.target.value);
            }}
          />
        </label>
        {selectedProfile ? (
          <div className="review-profile-risks" aria-label="Profile rejection risks">
            <span>Reviewer risks</span>
            <p>{selectedProfile.commonRejectionRisks.slice(0, 3).join(" · ")}</p>
          </div>
        ) : null}
        <div className="advanced-review-toolbar">
          <button
            type="button"
            className="secondary-button compact"
            disabled={isReviewing || isRunningAdvancedReview}
            onClick={onRunAdvancedReview}
          >
            {isRunningAdvancedReview ? "Reviewing Paper" : "Full Paper Review"}
          </button>
        </div>
      </div>

      <div className="chat-thread" aria-live="polite">
        {messages.map((message) => (
          <article className={`chat-message ${message.role}`} key={message.id}>
            <div className="chat-avatar" aria-hidden="true">
              {message.role === "assistant" ? <Bot size={15} /> : "You"}
            </div>
            <div className="chat-bubble">
              <p>{message.content}</p>
              {message.review ? (
                <SupervisorReviewResultView
                  applyingSuggestedEditIds={applyingSuggestedEditIds}
                  review={message.review}
                  onApplySuggestedEdit={onApplySuggestedEdit}
                  onOpenSuggestedEdit={onOpenSuggestedEdit}
                  onOpenValidationDiagnostic={onOpenValidationDiagnostic}
                  suggestedEditStatuses={suggestedEditStatuses}
                />
              ) : null}
              {message.advancedReview ? (
                <AdvancedReviewReportView
                  isExporting={isExportingAdvancedReview}
                  report={message.advancedReview}
                  onExport={onExportAdvancedReview}
                />
              ) : null}
              {message.context ? (
                <small>
                  {message.context.activeFilePath ?? "No file"} · {message.context.diagnosticCount} findings
                </small>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <div className="chat-prompts" aria-label="Suggested revision prompts">
        {suggestedPrompts.map((prompt) => (
          <button
            type="button"
            className="prompt-chip"
            key={prompt}
            disabled={isReviewing}
            onClick={() => {
              setDraftMessage(prompt);
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      <form className="chat-composer" onSubmit={submitMessage}>
        <textarea
          aria-label="Message AI revision agent"
          placeholder="Ask how to rewrite, clarify, or defend this text..."
          value={draftMessage}
          disabled={isReviewing}
          onChange={(event) => {
            setDraftMessage(event.target.value);
          }}
        />
        <button
          type="submit"
          className="primary-button"
          aria-label="Send chat message"
          disabled={isReviewing}
        >
          <Send size={16} />
          {isReviewing ? "Reviewing" : "Send"}
        </button>
      </form>
    </section>
  );
}
