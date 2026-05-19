import { createHash } from "node:crypto";
import type { CompileDiagnostic } from "../../shared/schemas/compile";

function diagnosticId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function normalizeFilePath(filePath: string, fallbackFilePath: string): string {
  const normalized = filePath.trim().replaceAll("\\", "/").replace(/^\.\//, "");
  return normalized || fallbackFilePath;
}

function categoryForMessage(message: string): CompileDiagnostic["category"] {
  const lower = message.toLowerCase();

  if (lower.includes("citation")) {
    return "citation";
  }

  if (lower.includes("reference") || lower.includes("undefined refs")) {
    return "reference";
  }

  if (lower.includes("file") && lower.includes("not found")) {
    if (lower.includes(".sty") || lower.includes("package")) {
      return "missing_package";
    }

    return "missing_file";
  }

  if (lower.includes("overfull") || lower.includes("underfull")) {
    return "layout";
  }

  if (lower.includes("undefined control sequence") || lower.includes("latex error")) {
    return "syntax";
  }

  return "unknown";
}

function createDiagnostic(input: {
  severity: CompileDiagnostic["severity"];
  category?: CompileDiagnostic["category"];
  filePath: string;
  line: number | null;
  message: string;
  raw: string;
}): CompileDiagnostic {
  const category = input.category ?? categoryForMessage(input.message);

  return {
    id: diagnosticId([
      input.severity,
      category,
      input.filePath,
      String(input.line),
      input.message,
      input.raw
    ]),
    severity: input.severity,
    category,
    filePath: input.filePath,
    line: input.line,
    message: input.message,
    raw: input.raw
  };
}

function parsePositiveInt(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function parseLatexLog(log: string, fallbackFilePath: string): CompileDiagnostic[] {
  const diagnostics: CompileDiagnostic[] = [];
  const lines = log.split(/\r?\n/);
  let currentFilePath = fallbackFilePath;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const trimmedLine = line.trim();

    if (!trimmedLine) {
      continue;
    }

    const fileLineError = trimmedLine.match(/^(.+?\.tex):(\d+):\s*(.+)$/);
    if (fileLineError) {
      currentFilePath = normalizeFilePath(fileLineError[1] ?? fallbackFilePath, fallbackFilePath);
      diagnostics.push(
        createDiagnostic({
          severity: "error",
          filePath: currentFilePath,
          line: parsePositiveInt(fileLineError[2]),
          message: fileLineError[3] ?? "LaTeX error",
          raw: trimmedLine
        })
      );
      continue;
    }

    const includedFile = trimmedLine.match(/^\((\.?\/?[^()\s]+\.tex)$/);
    if (includedFile) {
      currentFilePath = normalizeFilePath(includedFile[1] ?? fallbackFilePath, fallbackFilePath);
      continue;
    }

    if (trimmedLine.startsWith("!")) {
      const nextLine = lines[index + 1]?.trim() ?? "";
      const lineNumber = parsePositiveInt(nextLine.match(/^l\.(\d+)/)?.[1]);
      const message = trimmedLine.replace(/^!\s*/, "");

      diagnostics.push(
        createDiagnostic({
          severity: "error",
          filePath: currentFilePath,
          line: lineNumber,
          message,
          raw: lineNumber ? `${trimmedLine}\n${nextLine}` : trimmedLine
        })
      );
      continue;
    }

    const warningWithInputLine = trimmedLine.match(
      /^(?:(?:LaTeX|Package [^ ]+) Warning:)\s*(.+?)\s+on input line\s+(\d+)\.?$/
    );
    if (warningWithInputLine) {
      const message = warningWithInputLine[1] ?? "LaTeX warning";

      diagnostics.push(
        createDiagnostic({
          severity: "warning",
          filePath: currentFilePath,
          line: parsePositiveInt(warningWithInputLine[2]),
          message,
          raw: trimmedLine
        })
      );
      continue;
    }

    const warning = trimmedLine.match(/^(?:(?:LaTeX|Package [^ ]+) Warning:)\s*(.+)$/);
    if (warning) {
      diagnostics.push(
        createDiagnostic({
          severity: "warning",
          filePath: currentFilePath,
          line: null,
          message: warning[1] ?? "LaTeX warning",
          raw: trimmedLine
        })
      );
      continue;
    }

    const boxWarning = trimmedLine.match(/^((?:Over|Under)full \\[hv]box .+? at lines? (\d+)(?:--\d+)?)/);
    if (boxWarning) {
      diagnostics.push(
        createDiagnostic({
          severity: "warning",
          category: "layout",
          filePath: currentFilePath,
          line: parsePositiveInt(boxWarning[2]),
          message: boxWarning[1] ?? "Layout warning",
          raw: trimmedLine
        })
      );
    }
  }

  return diagnostics;
}
