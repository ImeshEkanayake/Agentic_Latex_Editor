import { app } from "electron";
import type { LatexmkStatus } from "../../shared/schemas/compile";
import type { OllamaStatus } from "../../shared/schemas/supervisor";
import type { AppInfo, HealthCheck, ServiceHealth } from "../../shared/schemas/system";
import { compileService } from "./compileService";
import { runtimeSettingsService } from "./runtimeSettingsService";
import { supervisorService } from "./supervisorService";

export function getAppInfo(): AppInfo {
  return {
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
  };
}

function latexmkHealth(status: LatexmkStatus, command: string): ServiceHealth {
  if (status.available) {
    return {
      id: "latexmk",
      label: "LaTeX compiler",
      status: "ready",
      detail: status.version ? `${status.version} via ${command}.` : `latexmk is available via ${command}.`
    };
  }

  return {
    id: "latexmk",
    label: "LaTeX compiler",
    status: "missing",
    detail: status.message ?? `Install MacTeX, TeX Live, or MiKTeX, or set a valid latexmk command. Tried ${command}.`
  };
}

function ollamaApiHealth(status: OllamaStatus): ServiceHealth {
  if (status.available) {
    return {
      id: "ollama-api",
      label: "Ollama API",
      status: "ready",
      detail: status.version ? `Ollama ${status.version} at ${status.baseUrl}` : `Ollama is reachable at ${status.baseUrl}.`
    };
  }

  return {
    id: "ollama-api",
    label: "Ollama API",
    status: "missing",
    detail: status.message ?? `Start Ollama at ${status.baseUrl}.`
  };
}

function ollamaModelHealth(status: OllamaStatus): ServiceHealth {
  if (!status.available) {
    return {
      id: "ollama-model",
      label: "Local AI model",
      status: "missing",
      detail: "Start Ollama before checking installed local models."
    };
  }

  if (status.selectedModel) {
    return {
      id: "ollama-model",
      label: "Local AI model",
      status: "ready",
      detail: `${status.selectedModel} selected from ${status.models.length} installed model${status.models.length === 1 ? "" : "s"}.`
    };
  }

  return {
    id: "ollama-model",
    label: "Local AI model",
    status: "degraded",
    detail: status.message ?? "Install a local model such as llama3.1:8b."
  };
}

export async function getHealthCheck(): Promise<HealthCheck> {
  const [runtimeSettings, latexmkStatus, ollamaStatus] = await Promise.all([
    runtimeSettingsService.readRuntimeSettings(),
    compileService.checkLatexmkAvailability(),
    supervisorService.checkOllama()
  ]);

  return {
    checkedAt: new Date().toISOString(),
    services: [
      {
        id: "electron-main",
        label: "Electron main process",
        status: "ready"
      },
      {
        id: "typed-ipc",
        label: "Typed IPC bridge",
        status: "ready"
      },
      {
        id: "latex-workbench",
        label: "Workbench shell",
        status: "ready",
        detail: "Project, compiler, knowledge, and supervisor review services are wired."
      },
      latexmkHealth(latexmkStatus, runtimeSettings.latexmkCommand),
      ollamaApiHealth(ollamaStatus),
      ollamaModelHealth(ollamaStatus)
    ]
  };
}
