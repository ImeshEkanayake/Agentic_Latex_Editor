import { describe, expect, it } from "vitest";
import { AppInfoSchema, HealthCheckSchema, RuntimeSettingsSchema } from "./system";

describe("system schemas", () => {
  it("validates app metadata from the desktop process", () => {
    const result = AppInfoSchema.safeParse({
      name: "ScholarTeX",
      version: "0.1.0",
      platform: "darwin",
      arch: "arm64",
      electron: "39.0.0",
      node: "25.0.0",
      chrome: "140.0.0"
    });

    expect(result.success).toBe(true);
  });

  it("rejects malformed health status values", () => {
    const result = HealthCheckSchema.safeParse({
      checkedAt: new Date().toISOString(),
      services: [
        {
          id: "typed-ipc",
          label: "Typed IPC bridge",
          status: "maybe"
        }
      ]
    });

    expect(result.success).toBe(false);
  });

  it("validates runtime settings and rejects multiline or shell-shaped commands", () => {
    expect(
      RuntimeSettingsSchema.safeParse({
        latexmkCommand: "/Library/TeX/texbin/latexmk",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "llama3.1:8b",
        agentBackend: "claude_code",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 60_000
      }).success
    ).toBe(true);

    expect(
      RuntimeSettingsSchema.safeParse({
        latexmkCommand: "latexmk\nrm -rf /",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "llama3.1:8b",
        agentBackend: "native_ollama",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 60_000
      }).success
    ).toBe(false);

    expect(
      RuntimeSettingsSchema.safeParse({
        latexmkCommand: "latexmk -shell-escape",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "llama3.1:8b",
        agentBackend: "native_ollama",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 60_000
      }).success
    ).toBe(false);

    expect(
      RuntimeSettingsSchema.safeParse({
        latexmkCommand: "latexmk",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "llama3.1:8b",
        agentBackend: "claude_code",
        agentBridgeCommand: "ollama;rm",
        agentRunTimeoutMs: 60_000
      }).success
    ).toBe(false);
  });
});
