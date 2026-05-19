import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { RuntimeSettings } from "../../shared/schemas/system";
import { RuntimeSettingsSchema } from "../../shared/schemas/system";

const SETTINGS_FILE = "runtime-settings.json";

function defaultSettingsDirectory(): string {
  return process.env.SCHOLARTEX_RUNTIME_SETTINGS_DIR ?? join(homedir(), ".scholartex");
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/u, "");
}

export function defaultRuntimeSettings(): RuntimeSettings {
  return RuntimeSettingsSchema.parse({
    latexmkCommand: process.env.SCHOLARTEX_LATEXMK_COMMAND ?? "latexmk",
    ollamaBaseUrl: process.env.SCHOLARTEX_OLLAMA_URL ?? "http://127.0.0.1:11434",
    ollamaModel: process.env.SCHOLARTEX_OLLAMA_MODEL ?? "llama3.1:8b",
    agentBackend: process.env.SCHOLARTEX_AGENT_BACKEND ?? "native_ollama",
    agentBridgeCommand: process.env.SCHOLARTEX_AGENT_BRIDGE_COMMAND ?? "ollama",
    agentRunTimeoutMs: Number(process.env.SCHOLARTEX_AGENT_RUN_TIMEOUT_MS ?? 60_000)
  });
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function writeTextFileAtomically(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${randomUUID()}`;

  try {
    await writeFile(temporaryPath, content, "utf8");
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

function normalizeRuntimeSettings(input: Partial<RuntimeSettings>): RuntimeSettings {
  return RuntimeSettingsSchema.parse({
    latexmkCommand: input.latexmkCommand?.trim() ?? "latexmk",
    ollamaBaseUrl: normalizeBaseUrl(input.ollamaBaseUrl ?? "http://127.0.0.1:11434"),
    ollamaModel: input.ollamaModel?.trim() ?? "llama3.1:8b",
    agentBackend: input.agentBackend,
    agentBridgeCommand: input.agentBridgeCommand?.trim(),
    agentRunTimeoutMs: input.agentRunTimeoutMs
  });
}

export function createRuntimeSettingsService(settingsDirectory = defaultSettingsDirectory()): {
  readRuntimeSettings: () => Promise<RuntimeSettings>;
  saveRuntimeSettings: (settings: RuntimeSettings) => Promise<RuntimeSettings>;
} {
  const settingsPath = join(settingsDirectory, SETTINGS_FILE);

  async function readRuntimeSettings(): Promise<RuntimeSettings> {
    if (!(await exists(settingsPath))) {
      return defaultRuntimeSettings();
    }

    const rawSettings = JSON.parse(await readFile(settingsPath, "utf8")) as RuntimeSettings;
    return normalizeRuntimeSettings(rawSettings);
  }

  async function saveRuntimeSettings(settings: RuntimeSettings): Promise<RuntimeSettings> {
    const normalizedSettings = normalizeRuntimeSettings(settings);
    await writeTextFileAtomically(settingsPath, `${JSON.stringify(normalizedSettings, null, 2)}\n`);
    return normalizedSettings;
  }

  return {
    readRuntimeSettings,
    saveRuntimeSettings
  };
}

export const runtimeSettingsService = createRuntimeSettingsService();
