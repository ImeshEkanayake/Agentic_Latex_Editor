import { describe, expect, it } from "vitest";
import { parseLatexLog } from "./compileLogParser";

describe("parseLatexLog", () => {
  it("parses file-line LaTeX errors", () => {
    const diagnostics = parseLatexLog(
      "main.tex:12: Undefined control sequence.\n<recently read> \\badcommand",
      "main.tex"
    );

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      severity: "error",
      category: "syntax",
      filePath: "main.tex",
      line: 12,
      message: "Undefined control sequence."
    });
  });

  it("parses citation and reference warnings with input lines", () => {
    const diagnostics = parseLatexLog(
      [
        "LaTeX Warning: Citation `missing2026' on page 1 undefined on input line 24.",
        "LaTeX Warning: Reference `fig:missing' on page 2 undefined on input line 40."
      ].join("\n"),
      "main.tex"
    );

    expect(diagnostics).toHaveLength(2);
    expect(diagnostics[0]).toMatchObject({ category: "citation", line: 24 });
    expect(diagnostics[1]).toMatchObject({ category: "reference", line: 40 });
  });

  it("parses bang errors with following TeX line numbers", () => {
    const diagnostics = parseLatexLog("! LaTeX Error: File `missing.sty' not found.\nl.7 \\usepackage", "main.tex");

    expect(diagnostics[0]).toMatchObject({
      severity: "error",
      category: "missing_package",
      line: 7
    });
  });
});
