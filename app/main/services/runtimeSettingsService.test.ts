import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRuntimeSettingsService } from "./runtimeSettingsService";

function restoreEnvironmentVariable(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

describe("runtimeSettingsService", () => {
  let temporaryRoot: string;
  let originalLatexmkCommand: string | undefined;
  let originalAgentBackend: string | undefined;
  let originalAgentBridgeCommand: string | undefined;
  let originalAgentRunTimeoutMs: string | undefined;
  let originalOllamaModel: string | undefined;
  let originalOllamaUrl: string | undefined;

  beforeEach(async () => {
    originalLatexmkCommand = process.env.SCHOLARTEX_LATEXMK_COMMAND;
    originalAgentBackend = process.env.SCHOLARTEX_AGENT_BACKEND;
    originalAgentBridgeCommand = process.env.SCHOLARTEX_AGENT_BRIDGE_COMMAND;
    originalAgentRunTimeoutMs = process.env.SCHOLARTEX_AGENT_RUN_TIMEOUT_MS;
    originalOllamaModel = process.env.SCHOLARTEX_OLLAMA_MODEL;
    originalOllamaUrl = process.env.SCHOLARTEX_OLLAMA_URL;
    delete process.env.SCHOLARTEX_LATEXMK_COMMAND;
    delete process.env.SCHOLARTEX_AGENT_BACKEND;
    delete process.env.SCHOLARTEX_AGENT_BRIDGE_COMMAND;
    delete process.env.SCHOLARTEX_AGENT_RUN_TIMEOUT_MS;
    delete process.env.SCHOLARTEX_OLLAMA_MODEL;
    delete process.env.SCHOLARTEX_OLLAMA_URL;
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-runtime-settings-"));
  });

  afterEach(async () => {
    restoreEnvironmentVariable("SCHOLARTEX_LATEXMK_COMMAND", originalLatexmkCommand);
    restoreEnvironmentVariable("SCHOLARTEX_AGENT_BACKEND", originalAgentBackend);
    restoreEnvironmentVariable("SCHOLARTEX_AGENT_BRIDGE_COMMAND", originalAgentBridgeCommand);
    restoreEnvironmentVariable("SCHOLARTEX_AGENT_RUN_TIMEOUT_MS", originalAgentRunTimeoutMs);
    restoreEnvironmentVariable("SCHOLARTEX_OLLAMA_MODEL", originalOllamaModel);
    restoreEnvironmentVariable("SCHOLARTEX_OLLAMA_URL", originalOllamaUrl);
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("returns production defaults when no runtime settings file exists", async () => {
    const service = createRuntimeSettingsService(temporaryRoot);

    await expect(service.readRuntimeSettings()).resolves.toEqual({
      latexmkCommand: "latexmk",
      ollamaBaseUrl: "http://127.0.0.1:11434",
      ollamaModel: "llama3.1:8b",
      agentBackend: "native_ollama",
      agentBridgeCommand: "ollama",
      agentRunTimeoutMs: 60_000
    });
  });

  it("normalizes and atomically persists runtime settings", async () => {
    const service = createRuntimeSettingsService(temporaryRoot);

    const savedSettings = await service.saveRuntimeSettings({
      latexmkCommand: " /Library/TeX/texbin/latexmk ",
      ollamaBaseUrl: "http://localhost:11434/",
      ollamaModel: " mistral:7b ",
      agentBackend: "claude_code",
      agentBridgeCommand: " ollama ",
      agentRunTimeoutMs: 30_000
    });

    expect(savedSettings).toEqual({
      latexmkCommand: "/Library/TeX/texbin/latexmk",
      ollamaBaseUrl: "http://localhost:11434",
      ollamaModel: "mistral:7b",
      agentBackend: "claude_code",
      agentBridgeCommand: "ollama",
      agentRunTimeoutMs: 30_000
    });
    await expect(service.readRuntimeSettings()).resolves.toEqual(savedSettings);
    await expect(readFile(join(temporaryRoot, "runtime-settings.json"), "utf8")).resolves.toContain(
      "/Library/TeX/texbin/latexmk"
    );
  });

  it("backfills new agent settings when reading older settings files", async () => {
    await writeFile(
      join(temporaryRoot, "runtime-settings.json"),
      JSON.stringify({
        latexmkCommand: "latexmk",
        ollamaBaseUrl: "http://localhost:11434/",
        ollamaModel: "llama3.1:8b"
      }),
      "utf8"
    );
    const service = createRuntimeSettingsService(temporaryRoot);

    await expect(service.readRuntimeSettings()).resolves.toEqual({
      latexmkCommand: "latexmk",
      ollamaBaseUrl: "http://localhost:11434",
      ollamaModel: "llama3.1:8b",
      agentBackend: "native_ollama",
      agentBridgeCommand: "ollama",
      agentRunTimeoutMs: 60_000
    });
  });
});
