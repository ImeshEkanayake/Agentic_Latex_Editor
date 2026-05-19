import { Check, Clipboard, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { ReactElement } from "react";
import type { HealthCheck } from "@shared/schemas/system";

interface SetupGuidanceProps {
  ollamaModel: string;
  services: HealthCheck["services"];
}

interface SetupCard {
  id: string;
  title: string;
  detail: string;
  commands: string[];
}

type CopyStatus = "idle" | "copied" | "failed";

export function SetupGuidance({ ollamaModel, services }: SetupGuidanceProps): ReactElement | null {
  const [copyStatusById, setCopyStatusById] = useState<Record<string, CopyStatus>>({});
  const serviceById = new Map(services.map((service) => [service.id, service]));
  const setupCards = [
    serviceById.get("latexmk")?.status !== "ready"
      ? {
          id: "latexmk",
          title: "Set up LaTeX compilation",
          detail: "Install a TeX distribution, then restart the app or recheck the environment.",
          commands: ["brew install --cask basictex", "sudo tlmgr update --self", "sudo tlmgr install latexmk"]
        }
      : null,
    serviceById.get("ollama-api")?.status !== "ready"
      ? {
          id: "ollama-api",
          title: "Start local AI runtime",
          detail: "Ollama must be running before supervisor review can call a local model.",
          commands: ["ollama serve"]
        }
      : null,
    serviceById.get("ollama-model")?.status !== "ready"
      ? {
          id: "ollama-model",
          title: "Install a local model",
          detail: "Pull the configured review model or select another installed model in runtime settings.",
          commands: [`ollama pull ${ollamaModel}`]
        }
      : null
  ].filter((card): card is SetupCard => card !== null);

  if (setupCards.length === 0) {
    return null;
  }

  async function copyCommands(card: SetupCard): Promise<void> {
    if (!navigator.clipboard?.writeText) {
      setCopyStatusById((current) => ({ ...current, [card.id]: "failed" }));
      return;
    }

    try {
      await navigator.clipboard.writeText(card.commands.join("\n"));
      setCopyStatusById((current) => ({ ...current, [card.id]: "copied" }));
    } catch {
      setCopyStatusById((current) => ({ ...current, [card.id]: "failed" }));
    }
  }

  return (
    <div className="setup-card-list" aria-label="Local setup guidance">
      {setupCards.map((card) => {
        const copyStatus = copyStatusById[card.id] ?? "idle";
        const CopyIcon = copyStatus === "copied" ? Check : copyStatus === "failed" ? TriangleAlert : Clipboard;
        const copyLabel = copyStatus === "copied" ? "Copied" : copyStatus === "failed" ? "Copy failed" : "Copy";

        return (
          <article className="setup-card" key={card.id}>
            <div className="setup-card-heading">
              <strong>{card.title}</strong>
              <button
                type="button"
                className="secondary-button compact"
                aria-label={`Copy setup commands for ${card.title}`}
                onClick={() => {
                  void copyCommands(card);
                }}
              >
                <CopyIcon size={13} />
                {copyLabel}
              </button>
            </div>
            <p>{card.detail}</p>
            <div className="setup-command-list">
              {card.commands.map((command) => (
                <code className="setup-command" key={command}>{command}</code>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
