import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RuntimeSettingsDialog } from "./RuntimeSettingsDialog";

describe("RuntimeSettingsDialog", () => {
  it("submits trimmed runtime settings", () => {
    const onSave = vi.fn();

    render(
      <RuntimeSettingsDialog
        error={null}
        isSaving={false}
        onClose={vi.fn()}
        onSave={onSave}
        settings={{
          latexmkCommand: "latexmk",
          ollamaBaseUrl: "http://127.0.0.1:11434",
          ollamaModel: "llama3.1:8b",
          agentBackend: "native_ollama",
          agentBridgeCommand: "ollama",
          agentRunTimeoutMs: 60_000
        }}
      />
    );

    fireEvent.change(screen.getByLabelText("latexmk command"), {
      target: { value: " /Library/TeX/texbin/latexmk " }
    });
    fireEvent.change(screen.getByLabelText("Ollama URL"), {
      target: { value: "http://localhost:11434" }
    });
    fireEvent.change(screen.getByLabelText("Ollama model"), {
      target: { value: " mistral:7b " }
    });
    fireEvent.change(screen.getByLabelText("Agent backend"), {
      target: { value: "claude_code" }
    });
    fireEvent.change(screen.getByLabelText("Agent bridge command"), {
      target: { value: " ollama " }
    });
    fireEvent.change(screen.getByLabelText("Agent timeout"), {
      target: { value: "30000" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Settings" }));

    expect(onSave).toHaveBeenCalledWith({
      latexmkCommand: "/Library/TeX/texbin/latexmk",
      ollamaBaseUrl: "http://localhost:11434",
      ollamaModel: "mistral:7b",
      agentBackend: "claude_code",
      agentBridgeCommand: "ollama",
      agentRunTimeoutMs: 30_000
    });
  });

  it("shows save errors and disables dismissal while saving", () => {
    render(
      <RuntimeSettingsDialog
        error="Invalid Ollama URL."
        isSaving={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
        settings={null}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid Ollama URL.");
    expect(screen.getByRole("button", { name: "Close settings" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();
  });
});
