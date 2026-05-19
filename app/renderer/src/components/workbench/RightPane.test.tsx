import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "@shared/schemas/chat";
import {
  DEFAULT_REVIEWER_PROFILE_ID,
  REVIEWER_PROFILE_BY_ID,
  REVIEWER_PROFILES
} from "@shared/schemas/reviewerProfile";
import { RightPane } from "./RightPane";

const messages: ChatMessage[] = [
  {
    id: "assistant-1",
    role: "assistant",
    content: "Ask how to improve this section.",
    createdAt: new Date().toISOString()
  }
];

const reviewMessages: ChatMessage[] = [
  {
    id: "assistant-review",
    role: "assistant",
    content: "I prepared 1 approval-only suggested edit.",
    createdAt: new Date().toISOString(),
    review: {
      status: "success",
      createdAt: new Date().toISOString(),
      model: "llama3.1:8b",
      summary: "Sharper contribution wording is needed.",
      rawResponse: "{}",
      agentTrace: {
        runId: "trace-1",
        runtime: "scholartex-agent-runtime",
        intent: "latex.add_line_numbers",
        skillId: "latex-line-numbering",
        permissionPolicy: "apply_after_approval",
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        summary: "Selected LaTeX line numbering and produced 1 approval-only source edit.",
        steps: [
          {
            label: "Intent routed",
            status: "pass",
            detail: "Matched user request to latex.add_line_numbers."
          },
          {
            label: "Permission policy",
            status: "pass",
            detail: "Source changes require explicit user approval."
          }
        ]
      },
      suggestedEdits: [
        {
          id: "edit-1",
          filePath: "main.tex",
          startLine: 8,
          endLine: 9,
          issueCategory: "evidence",
          title: "Clarify contribution",
          rationale: "The current claim needs a clearer evidence boundary.",
          currentText: "We do better.",
          replacementText: "We improve the measured objective under the stated experimental setting.",
          confidence: "high",
          requiresApproval: true,
          validation: {
            requiresCompile: true,
            mainFile: "main.tex",
            reason: "Structural edits should compile after approval."
          }
        }
      ]
    }
  }
];

const categorizedReviewMessages: ChatMessage[] = [
  {
    id: "assistant-categorized-review",
    role: "assistant",
    content: "I prepared categorized suggested edits.",
    createdAt: new Date().toISOString(),
    review: {
      status: "success",
      createdAt: new Date().toISOString(),
      model: "llama3.1:8b",
      summary: "Writing and evidence issues are separated.",
      rawResponse: "{}",
      suggestedEdits: [
        {
          id: "edit-grammar",
          filePath: "main.tex",
          startLine: 4,
          endLine: 4,
          issueCategory: "grammar",
          title: "Fix agreement",
          rationale: "The sentence has a grammar issue.",
          currentText: "The results is stable.",
          replacementText: "The results are stable.",
          confidence: "high",
          requiresApproval: true
        },
        {
          id: "edit-novelty",
          filePath: "main.tex",
          startLine: 10,
          endLine: 10,
          issueCategory: "novelty",
          title: "Clarify novelty boundary",
          rationale: "The claim needs clearer novelty positioning.",
          currentText: "Our method is novel.",
          replacementText: "Our method is novel relative to the author-provided baseline scope.",
          confidence: "low",
          requiresApproval: true
        },
        {
          id: "edit-evidence",
          filePath: "main.tex",
          startLine: 8,
          endLine: 8,
          issueCategory: "evidence",
          title: "Link claim to table",
          rationale: "The claim needs an evidence reference.",
          currentText: "Our method improves accuracy.",
          replacementText: "Our method improves accuracy in the author-provided evaluation.",
          confidence: "medium",
          requiresApproval: true
        }
      ]
    }
  }
];

const reviewerProfileProps = {
  profileChecklistDraft: REVIEWER_PROFILE_BY_ID[DEFAULT_REVIEWER_PROFILE_ID].checklist.join("\n"),
  reviewerProfiles: REVIEWER_PROFILES,
  selectedReviewProfileId: DEFAULT_REVIEWER_PROFILE_ID,
  isExportingAdvancedReview: false,
  isRunningAdvancedReview: false,
  onExportAdvancedReview: vi.fn(),
  onProfileChecklistChange: vi.fn(),
  onRunAdvancedReview: vi.fn(),
  onReviewProfileChange: vi.fn()
};

describe("RightPane", () => {
  it("switches from PDF mode to AI chat mode", () => {
    const onModeChange = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={messages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="pdf"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={onModeChange}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: "AI Chat" }));

    expect(onModeChange).toHaveBeenCalledWith("chat");
  });

  it("sends an AI chat message from chat mode", () => {
    const onSendChatMessage = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={messages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={onSendChatMessage}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.change(screen.getByRole("textbox", { name: "Message AI revision agent" }), {
      target: { value: "How should I rewrite this claim?" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send chat message" }));

    expect(onSendChatMessage).toHaveBeenCalledWith("How should I rewrite this claim?", "supervisor");
  });

  it("sends a chat message with the selected agent mode", () => {
    const onSendChatMessage = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={messages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={onSendChatMessage}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Evidence Reviewer/u }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message AI revision agent" }), {
      target: { value: "Check whether this claim has evidence" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send chat message" }));

    expect(onSendChatMessage).toHaveBeenCalledWith("Check whether this claim has evidence", "evidence_reviewer");
  });

  it("renders supervisor suggestions as approval-only source actions", () => {
    const onOpenSuggestedEdit = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={reviewMessages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={onOpenSuggestedEdit}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    expect(screen.getByText(/approval required/u)).toBeInTheDocument();
    expect(screen.getByText(/evidence · high confidence/u)).toBeInTheDocument();
    expect(screen.getByText(/Why did the agent do this\? · latex.add_line_numbers · apply after approval/u)).toBeInTheDocument();
    expect(screen.getByText("Intent routed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open suggested edit Clarify contribution" }));

    expect(onOpenSuggestedEdit).toHaveBeenCalledWith(reviewMessages[0].review?.suggestedEdits[0]);
  });

  it("applies a supervisor suggestion through an explicit approval action", () => {
    const onApplySuggestedEdit = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={reviewMessages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={onApplySuggestedEdit}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Apply suggested edit Clarify contribution" }));

    expect(onApplySuggestedEdit).toHaveBeenCalledWith(reviewMessages[0].review?.suggestedEdits[0]);
  });

  it("filters supervisor suggestions by issue category", () => {
    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={categorizedReviewMessages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    expect(screen.getAllByRole("button", { name: "All (3)" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "grammar (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "evidence (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "novelty (1)" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "grammar (1)" }));

    expect(screen.getByText("Fix agreement")).toBeInTheDocument();
    expect(screen.queryByText("Link claim to table")).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "All (3)" })[0]);

    expect(screen.getByText("Link claim to table")).toBeInTheDocument();
  });

  it("filters supervisor suggestions by confidence and combines active filters", () => {
    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={categorizedReviewMessages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    expect(screen.getByRole("button", { name: "high (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "medium (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "low (1)" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "medium (1)" }));

    expect(screen.queryByText("Fix agreement")).not.toBeInTheDocument();
    expect(screen.getByText("Link claim to table")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "grammar (1)" }));

    expect(screen.getByText("No suggested edits match the active filters.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "high (1)" }));

    expect(screen.getByText("Fix agreement")).toBeInTheDocument();
    expect(screen.queryByText("Link claim to table")).not.toBeInTheDocument();
  });

  it("applies only visible high-confidence safe fixes in a batch", () => {
    const onApplySuggestedEdit = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={categorizedReviewMessages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={onApplySuggestedEdit}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Apply all safe fixes (1)" }));

    expect(onApplySuggestedEdit).toHaveBeenCalledTimes(1);
    expect(onApplySuggestedEdit).toHaveBeenCalledWith(categorizedReviewMessages[0].review?.suggestedEdits[0]);

    fireEvent.click(screen.getByRole("button", { name: "evidence (1)" }));

    expect(screen.getByRole("button", { name: "Apply all safe fixes (0)" })).toBeDisabled();
  });

  it("shows compile validation requirements and opens validation diagnostics", () => {
    const onOpenValidationDiagnostic = vi.fn();
    const diagnostic = {
      id: "validation-1",
      severity: "error" as const,
      category: "missing_file" as const,
      filePath: "main.tex",
      line: 12,
      message: "File `figures/author-provided-figure' not found.",
      raw: "! LaTeX Error: File `figures/author-provided-figure' not found."
    };

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={reviewMessages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onOpenValidationDiagnostic={onOpenValidationDiagnostic}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{
          "edit-1": {
            status: "applied",
            message: "Applied suggestion 'Clarify contribution'. Compile validation passed for main.tex.",
            validation: {
              status: "failed",
              message: "Edit applied, but compile validation failed with 1 diagnostic.",
              diagnosticCount: 1,
              diagnostics: [diagnostic]
            }
          }
        }}
      />
    );

    expect(screen.getByText(/Compile validation required after approval/u)).toBeInTheDocument();
    expect(screen.getByText(/Compile validation failed/u)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /\[error\] main.tex:12/u }));

    expect(onOpenValidationDiagnostic).toHaveBeenCalledWith(diagnostic);
  });

  it("changes the active reviewer profile and edits the checklist", () => {
    const onReviewProfileChange = vi.fn();
    const onProfileChecklistChange = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={messages}
        compileResult={null}
        documentIndex={null}
        isExportingAdvancedReview={false}
        isPdfLoading={false}
        isRunningAdvancedReview={false}
        isReviewingChat={false}
        mode="chat"
        profileChecklistDraft="Check novelty"
        reviewerProfiles={REVIEWER_PROFILES}
        selectedReviewProfileId={DEFAULT_REVIEWER_PROFILE_ID}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onExportAdvancedReview={vi.fn()}
        onRunAdvancedReview={vi.fn()}
        onProfileChecklistChange={onProfileChecklistChange}
        onReviewProfileChange={onReviewProfileChange}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Review profile" }), {
      target: { value: "cikm-sigir-kdd" }
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Editable review checklist" }), {
      target: { value: "Check venue scope" }
    });

    expect(onReviewProfileChange).toHaveBeenCalledWith("cikm-sigir-kdd");
    expect(onProfileChecklistChange).toHaveBeenCalledWith("Check venue scope");
  });

  it("runs a full paper review from the chat controls", () => {
    const onRunAdvancedReview = vi.fn();

    render(
      <RightPane
        activeFilePath="main.tex"
        applyingSuggestedEditIds={[]}
        chatMessages={messages}
        compileResult={null}
        documentIndex={null}
        isPdfLoading={false}
        isReviewingChat={false}
        mode="chat"
        {...reviewerProfileProps}
        onRunAdvancedReview={onRunAdvancedReview}
        onApplySuggestedEdit={vi.fn()}
        onModeChange={vi.fn()}
        onOpenSuggestedEdit={vi.fn()}
        onSendChatMessage={vi.fn()}
        pdfError={null}
        pdfPreview={null}
        suggestedEditStatuses={{}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Full Paper Review" }));

    expect(onRunAdvancedReview).toHaveBeenCalledTimes(1);
  });
});
