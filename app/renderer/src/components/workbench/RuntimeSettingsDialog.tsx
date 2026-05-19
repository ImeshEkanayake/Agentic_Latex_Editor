import { X } from "lucide-react";
import { useState } from "react";
import type { FormEvent, ReactElement } from "react";
import type { RuntimeSettings } from "@shared/schemas/system";

interface RuntimeSettingsDialogProps {
  error: string | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (settings: RuntimeSettings) => void;
  settings: RuntimeSettings | null;
}

const fallbackSettings: RuntimeSettings = {
  latexmkCommand: "latexmk",
  ollamaBaseUrl: "http://127.0.0.1:11434",
  ollamaModel: "llama3.1:8b",
  agentBackend: "native_ollama",
  agentBridgeCommand: "ollama",
  agentRunTimeoutMs: 60_000
};

export function RuntimeSettingsDialog({
  error,
  isSaving,
  onClose,
  onSave,
  settings
}: RuntimeSettingsDialogProps): ReactElement {
  const [formState, setFormState] = useState<RuntimeSettings>(settings ?? fallbackSettings);

  function updateField(field: keyof RuntimeSettings, value: string): void {
    setFormState((current) => ({
      ...current,
      [field]: value
    }));
  }

  function submitSettings(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSave({
      latexmkCommand: formState.latexmkCommand.trim(),
      ollamaBaseUrl: formState.ollamaBaseUrl.trim(),
      ollamaModel: formState.ollamaModel.trim(),
      agentBackend: formState.agentBackend,
      agentBridgeCommand: formState.agentBridgeCommand.trim(),
      agentRunTimeoutMs: formState.agentRunTimeoutMs
    });
  }

  return (
    <div className="settings-overlay" role="presentation">
      <section
        aria-labelledby="runtime-settings-title"
        aria-modal="true"
        className="settings-dialog"
        role="dialog"
      >
        <div className="settings-dialog-heading">
          <div>
            <h2 id="runtime-settings-title">Runtime Settings</h2>
            <span>Compiler and local AI</span>
          </div>
          <button
            type="button"
            className="icon-button compact"
            aria-label="Close settings"
            disabled={isSaving}
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <form className="settings-form" onSubmit={submitSettings}>
          <label className="settings-field">
            <span>latexmk command</span>
            <input
              required
              maxLength={500}
              value={formState.latexmkCommand}
              onChange={(event) => {
                updateField("latexmkCommand", event.target.value);
              }}
            />
          </label>

          <label className="settings-field">
            <span>Ollama URL</span>
            <input
              required
              maxLength={500}
              type="url"
              value={formState.ollamaBaseUrl}
              onChange={(event) => {
                updateField("ollamaBaseUrl", event.target.value);
              }}
            />
          </label>

          <label className="settings-field">
            <span>Ollama model</span>
            <input
              required
              maxLength={120}
              value={formState.ollamaModel}
              onChange={(event) => {
                updateField("ollamaModel", event.target.value);
              }}
            />
          </label>

          <label className="settings-field">
            <span>Agent backend</span>
            <select
              value={formState.agentBackend}
              onChange={(event) => {
                updateField("agentBackend", event.target.value);
              }}
            >
              <option value="native_ollama">Native Ollama</option>
              <option value="claude_code">Claude Code via Ollama</option>
            </select>
          </label>

          <label className="settings-field">
            <span>Agent bridge command</span>
            <input
              required
              maxLength={500}
              value={formState.agentBridgeCommand}
              onChange={(event) => {
                updateField("agentBridgeCommand", event.target.value);
              }}
            />
          </label>

          <label className="settings-field">
            <span>Agent timeout</span>
            <input
              required
              max={300000}
              min={5000}
              step={1000}
              type="number"
              value={formState.agentRunTimeoutMs}
              onChange={(event) => {
                setFormState((current) => ({
                  ...current,
                  agentRunTimeoutMs: Number(event.target.value)
                }));
              }}
            />
          </label>

          {error ? (
            <div className="settings-error" role="alert">
              {error}
            </div>
          ) : null}

          <div className="settings-actions">
            <button type="button" className="secondary-button" disabled={isSaving} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={isSaving}>
              {isSaving ? "Saving" : "Save Settings"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
