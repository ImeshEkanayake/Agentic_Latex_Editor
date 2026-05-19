import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import type {
  CompileInput,
  CompileResult,
  LatexmkStatus
} from "../../shared/schemas/compile";
import type { RuntimeSettings } from "../../shared/schemas/system";
import { ProjectSettingsSchema } from "../../shared/schemas/project";
import { parseLatexLog } from "./compileLogParser";
import { runtimeSettingsService } from "./runtimeSettingsService";

interface ProcessResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

interface RunProcessOptions {
  cwd?: string;
  timeoutMs: number;
}

type ProcessRunner = (
  command: string,
  args: string[],
  options: RunProcessOptions
) => Promise<ProcessResult>;
type RuntimeSettingsReader = () => Promise<RuntimeSettings>;

const INTERNAL_DIR = ".latexai";
const SETTINGS_FILE = "settings.json";
const COMPILE_TIMEOUT_MS = 120_000;
const HEALTH_TIMEOUT_MS = 10_000;
const MAX_PROCESS_OUTPUT_BYTES = 2 * 1024 * 1024;

async function defaultRuntimeSettingsReader(): Promise<RuntimeSettings> {
  return {
    latexmkCommand: "latexmk",
    ollamaBaseUrl: "http://127.0.0.1:11434",
    ollamaModel: "llama3.1:8b",
    agentBackend: "native_ollama",
    agentBridgeCommand: "ollama",
    agentRunTimeoutMs: 60_000
  };
}

function assertSafeRelativePath(filePath: string): void {
  if (filePath.includes("\0")) {
    throw new Error("File path contains invalid characters.");
  }

  if (filePath.startsWith("/") || filePath.startsWith("\\") || filePath.includes("..")) {
    throw new Error("File path must stay inside the project.");
  }
}

function resolveInsideProject(rootPath: string, filePath: string): string {
  assertSafeRelativePath(filePath);

  const root = resolve(rootPath);
  const target = resolve(root, filePath);

  if (target !== root && !target.startsWith(`${root}${sep}`)) {
    throw new Error("Resolved file path escaped the project root.");
  }

  return target;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function appendLimited(current: string, chunk: Buffer): string {
  const next = current + chunk.toString("utf8");

  if (Buffer.byteLength(next, "utf8") <= MAX_PROCESS_OUTPUT_BYTES) {
    return next;
  }

  return next.slice(-MAX_PROCESS_OUTPUT_BYTES);
}

async function defaultRunProcess(
  command: string,
  args: string[],
  options: RunProcessOptions
): Promise<ProcessResult> {
  return new Promise((resolveProcess, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      shell: false,
      windowsHide: true
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, options.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout = appendLimited(stdout, chunk);
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr = appendLimited(stderr, chunk);
    });

    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });

    child.on("close", (exitCode) => {
      clearTimeout(timeout);
      resolveProcess({ exitCode, stdout, stderr, timedOut });
    });
  });
}

async function readEngine(rootPath: string): Promise<"pdflatex" | "xelatex" | "lualatex"> {
  const settingsPath = join(rootPath, INTERNAL_DIR, SETTINGS_FILE);

  if (!(await exists(settingsPath))) {
    return "pdflatex";
  }

  const settings = ProjectSettingsSchema.parse(JSON.parse(await readFile(settingsPath, "utf8")));
  return settings.engine;
}

function latexmkArgs(engine: "pdflatex" | "xelatex" | "lualatex", mainFile: string): string[] {
  const engineFlag = engine === "pdflatex" ? "-pdf" : `-${engine}`;

  return [
    engineFlag,
    "-interaction=nonstopmode",
    "-file-line-error",
    "-synctex=1",
    mainFile
  ];
}

function inferPdfPath(rootPath: string, mainFile: string): string {
  return join(rootPath, mainFile.replace(/\.tex$/i, ".pdf"));
}

function toolMissingResult(input: CompileInput, startedAt: string, command: string, message: string): CompileResult {
  const finishedAt = new Date().toISOString();

  return {
    status: "tool_missing",
    rootPath: resolve(input.rootPath),
    mainFile: input.mainFile,
    pdfPath: null,
    command: [command, "--version"],
    durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt)),
    startedAt,
    finishedAt,
    stdout: "",
    stderr: message,
    log: message,
    diagnostics: [
      {
        id: "latexmk-missing",
        severity: "error",
        category: "compiler",
        filePath: input.mainFile,
        line: null,
        message,
        raw: message
      }
    ]
  };
}

function compilerFailureDiagnostic(mainFile: string, message: string): CompileResult["diagnostics"][number] {
  return {
    id: createHashForDiagnostic(["compiler-failure", mainFile, message]),
    severity: "error",
    category: "compiler",
    filePath: mainFile,
    line: null,
    message,
    raw: message
  };
}

function createHashForDiagnostic(parts: string[]): string {
  let hash = 0;
  const joined = parts.join("|");

  for (let index = 0; index < joined.length; index += 1) {
    hash = (hash * 31 + joined.charCodeAt(index)) >>> 0;
  }

  return `compiler-${hash.toString(16)}`;
}

export function createCompileService(
  runProcess: ProcessRunner = defaultRunProcess,
  readRuntimeSettings: RuntimeSettingsReader = defaultRuntimeSettingsReader
): {
  checkLatexmkAvailability: (commandOverride?: string) => Promise<LatexmkStatus>;
  compileProject: (input: CompileInput) => Promise<CompileResult>;
} {
  async function checkLatexmkAvailability(commandOverride?: string): Promise<LatexmkStatus> {
    const latexmkCommand = commandOverride ?? (await readRuntimeSettings()).latexmkCommand;

    try {
      const result = await runProcess(latexmkCommand, ["-version"], { timeoutMs: HEALTH_TIMEOUT_MS });
      const output = `${result.stdout}\n${result.stderr}`.trim();

      if (result.exitCode === 0 && !result.timedOut) {
        return {
          available: true,
          version: output.split(/\r?\n/)[0] ?? output,
          message: null
        };
      }

      return {
        available: false,
        version: null,
        message: result.timedOut ? "latexmk health check timed out." : output || "latexmk is unavailable."
      };
    } catch (error) {
      return {
        available: false,
        version: null,
        message: error instanceof Error ? error.message : "latexmk is unavailable."
      };
    }
  }

  async function compileProject(input: CompileInput): Promise<CompileResult> {
    const startedAt = new Date().toISOString();
    const rootPath = resolve(input.rootPath);
    const mainFilePath = resolveInsideProject(rootPath, input.mainFile);
    const mainFileStat = await stat(mainFilePath);
    const runtimeSettings = await readRuntimeSettings();
    const latexmkCommand = runtimeSettings.latexmkCommand;

    if (!mainFileStat.isFile()) {
      throw new Error("Main file is not a file.");
    }

    const availability = await checkLatexmkAvailability(latexmkCommand);
    if (!availability.available) {
      return toolMissingResult(input, startedAt, latexmkCommand, availability.message ?? "latexmk is unavailable.");
    }

    const engine = await readEngine(rootPath);
    const args = latexmkArgs(engine, input.mainFile);
    let result: ProcessResult;
    try {
      result = await runProcess(latexmkCommand, args, {
        cwd: rootPath,
        timeoutMs: COMPILE_TIMEOUT_MS
      });
    } catch (error) {
      result = {
        exitCode: 1,
        stdout: "",
        stderr: error instanceof Error ? error.message : "latexmk failed to start.",
        timedOut: false
      };
    }
    const finishedAt = new Date().toISOString();
    const log = `${result.stdout}\n${result.stderr}`.trim();
    const pdfPath = inferPdfPath(rootPath, input.mainFile);
    const hasPdf = await exists(pdfPath);
    const diagnostics = parseLatexLog(log, input.mainFile);
    const status = result.exitCode === 0 && !result.timedOut && hasPdf ? "success" : "failed";
    const normalizedDiagnostics =
      result.timedOut && diagnostics.length === 0
        ? [
            {
              id: "latexmk-timeout",
              severity: "error",
              category: "compiler",
              filePath: input.mainFile,
              line: null,
              message: "latexmk timed out.",
              raw: "latexmk timed out."
            } satisfies CompileResult["diagnostics"][number]
          ]
        : status === "failed" && diagnostics.length === 0
        ? [compilerFailureDiagnostic(input.mainFile, log || "latexmk failed without diagnostic output.")]
        : diagnostics;

    return {
      status,
      rootPath,
      mainFile: input.mainFile,
      pdfPath: hasPdf ? pdfPath : null,
      command: [latexmkCommand, ...args],
      durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt)),
      startedAt,
      finishedAt,
      stdout: result.stdout,
      stderr: result.stderr,
      log: result.timedOut ? `${log}\nlatexmk timed out after ${COMPILE_TIMEOUT_MS}ms.` : log,
      diagnostics: normalizedDiagnostics
    };
  }

  return {
    checkLatexmkAvailability,
    compileProject
  };
}

export const compileService = createCompileService(defaultRunProcess, runtimeSettingsService.readRuntimeSettings);
