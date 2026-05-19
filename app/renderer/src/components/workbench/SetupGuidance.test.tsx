import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HealthCheck } from "@shared/schemas/system";
import { SetupGuidance } from "./SetupGuidance";

const readyServices: HealthCheck["services"] = [
  {
    id: "latexmk",
    label: "LaTeX compiler",
    status: "ready"
  },
  {
    id: "ollama-api",
    label: "Ollama API",
    status: "ready"
  },
  {
    id: "ollama-model",
    label: "Local AI model",
    status: "ready"
  }
];

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: undefined
  });
});

describe("SetupGuidance", () => {
  it("does not render setup cards when all local services are ready", () => {
    const { container } = render(<SetupGuidance ollamaModel="llama3.1:8b" services={readyServices} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("copies the command group for a missing dependency", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });

    render(
      <SetupGuidance
        ollamaModel="llama3.1:8b"
        services={[
          {
            id: "latexmk",
            label: "LaTeX compiler",
            status: "missing"
          },
          ...readyServices.filter((service) => service.id !== "latexmk")
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy setup commands for Set up LaTeX compilation" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        "brew install --cask basictex\nsudo tlmgr update --self\nsudo tlmgr install latexmk"
      );
    });
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("shows a failure state when clipboard access is unavailable", async () => {
    render(
      <SetupGuidance
        ollamaModel="llama3.1:8b"
        services={[
          {
            id: "ollama-api",
            label: "Ollama API",
            status: "missing"
          },
          ...readyServices.filter((service) => service.id !== "ollama-api")
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy setup commands for Start local AI runtime" }));

    expect(await screen.findByText("Copy failed")).toBeInTheDocument();
  });

  it("uses the configured model in model setup commands", () => {
    render(
      <SetupGuidance
        ollamaModel="mistral:7b"
        services={[
          {
            id: "ollama-model",
            label: "Local AI model",
            status: "degraded"
          }
        ]}
      />
    );

    expect(screen.getByText("ollama pull mistral:7b")).toBeInTheDocument();
  });
});
