import { app, BrowserWindow, shell } from "electron";
import { join } from "node:path";
import { registerIpcHandlers } from "./ipc/registerIpcHandlers";
import { createCrashReportService } from "./services/crashReportService";
import type { CrashReportService } from "./services/crashReportService";

const isMac = process.platform === "darwin";
let crashReportService: CrashReportService | null = null;

function attachWindowCrashReporting(mainWindow: BrowserWindow): void {
  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    void crashReportService?.report({
      detail: details,
      message: `Renderer process ended: ${details.reason}`,
      severity: details.reason === "clean-exit" ? "warning" : "fatal",
      source: "renderer-process"
    });
  });

  mainWindow.on("unresponsive", () => {
    void crashReportService?.report({
      message: "Main window became unresponsive.",
      severity: "warning",
      source: "renderer-unresponsive"
    });
  });
}

function createMainWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1180,
    minHeight: 760,
    title: "ScholarTeX",
    show: false,
    backgroundColor: "#f7f5f0",
    webPreferences: {
      preload: join(__dirname, "../preload/index.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });
  attachWindowCrashReporting(mainWindow);

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }

  return mainWindow;
}

app.whenReady().then(() => {
  app.setName("ScholarTeX");
  crashReportService = createCrashReportService({
    appVersion: app.getVersion(),
    reportRoot: app.getPath("userData")
  });
  crashReportService.installProcessHandlers();
  registerIpcHandlers();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (!isMac) {
    app.quit();
  }
});
