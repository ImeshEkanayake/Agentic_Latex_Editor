import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProjectFromTemplate } from "./projectService";
import { createCompileService } from "./compileService";

interface ProcessCall {
  command: string;
  args: string[];
  cwd?: string;
}

describe("compileService", () => {
  let temporaryRoot: string;

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(join(tmpdir(), "scholartex-compile-"));
  });

  afterEach(async () => {
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("checks latexmk availability through an injectable process runner", async () => {
    const service = createCompileService(async () => ({
      exitCode: 0,
      stdout: "Latexmk, John Collins, 4.87\n",
      stderr: "",
      timedOut: false
    }));

    await expect(service.checkLatexmkAvailability()).resolves.toEqual({
      available: true,
      version: "Latexmk, John Collins, 4.87",
      message: null
    });
  });

  it("uses the saved latexmk command for health checks and compilation", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "CustomCompiler"
    });
    const calls: ProcessCall[] = [];
    const service = createCompileService(
      async (command, args, options) => {
        calls.push({ command, args, cwd: options.cwd });

        if (args.includes("-version")) {
          return {
            exitCode: 0,
            stdout: "Latexmk, custom path\n",
            stderr: "",
            timedOut: false
          };
        }

        await writeFile(join(options.cwd ?? "", "main.pdf"), "%PDF-1.4\n", "utf8");

        return {
          exitCode: 0,
          stdout: "Latexmk: custom compile\n",
          stderr: "",
          timedOut: false
        };
      },
      async () => ({
        latexmkCommand: "/Library/TeX/texbin/latexmk",
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "llama3.1:8b",
        agentBackend: "native_ollama",
        agentBridgeCommand: "ollama",
        agentRunTimeoutMs: 60_000
      })
    );

    await expect(service.checkLatexmkAvailability()).resolves.toMatchObject({
      available: true,
      version: "Latexmk, custom path"
    });

    const result = await service.compileProject({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(result.status).toBe("success");
    expect(result.command[0]).toBe("/Library/TeX/texbin/latexmk");
    expect(calls.every((call) => call.command === "/Library/TeX/texbin/latexmk")).toBe(true);
  });

  it("compiles a project and returns the produced PDF path", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "Compilable"
    });
    const calls: ProcessCall[] = [];
    const service = createCompileService(async (command, args, options) => {
      calls.push({ command, args, cwd: options.cwd });

      if (args.includes("-version")) {
        return {
          exitCode: 0,
          stdout: "Latexmk, John Collins, 4.87\n",
          stderr: "",
          timedOut: false
        };
      }

      await writeFile(join(options.cwd ?? "", "main.pdf"), "%PDF-1.4\n", "utf8");

      return {
        exitCode: 0,
        stdout: "Latexmk: All targets are up-to-date\n",
        stderr: "",
        timedOut: false
      };
    });

    const result = await service.compileProject({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(result.status).toBe("success");
    expect(result.pdfPath).toBe(join(project.rootPath, "main.pdf"));
    expect(calls.some((call) => call.args.includes("-file-line-error"))).toBe(true);
  });

  it("returns tool_missing instead of throwing when latexmk is unavailable", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "MissingTool"
    });
    const service = createCompileService(async () => {
      throw new Error("spawn latexmk ENOENT");
    });

    const result = await service.compileProject({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(result.status).toBe("tool_missing");
    expect(result.diagnostics[0]).toMatchObject({
      category: "compiler",
      severity: "error"
    });
  });

  it("rejects compile main-file paths that escape the project before spawning latexmk", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "UnsafeCompilePath"
    });
    const runProcess = async () => {
      throw new Error("latexmk should not be spawned for unsafe paths.");
    };
    const service = createCompileService(runProcess);

    await expect(
      service.compileProject({
        rootPath: project.rootPath,
        mainFile: "../outside.tex"
      })
    ).rejects.toThrow("inside the project");
  });

  it("returns a structured failed result when the compile run errors", async () => {
    const project = await createProjectFromTemplate({
      parentDirectory: temporaryRoot,
      projectName: "ProcessError"
    });
    const service = createCompileService(async (_command, args) => {
      if (args.includes("-version")) {
        return {
          exitCode: 0,
          stdout: "Latexmk, John Collins, 4.87\n",
          stderr: "",
          timedOut: false
        };
      }

      throw new Error("permission denied");
    });

    const result = await service.compileProject({
      rootPath: project.rootPath,
      mainFile: project.mainFile
    });

    expect(result.status).toBe("failed");
    expect(result.diagnostics[0]).toMatchObject({
      category: "compiler",
      message: "permission denied"
    });
  });
});
