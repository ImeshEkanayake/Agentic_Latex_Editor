import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import type {
  AcronymDefinition,
  AcronymOccurrence,
  BibliographyEntry,
  CitationOccurrence,
  DocumentDiagnostic,
  DocumentIndex,
  DocumentIndexInput,
  DocumentSection,
  EquationOccurrence,
  FloatOccurrence,
  LabelDefinition,
  ReferenceOccurrence,
  VariableOccurrence
} from "../../shared/schemas/document";

const IGNORED_TREE_NAMES = new Set([
  ".git",
  ".latexai",
  "node_modules",
  "out",
  "dist",
  "build",
  ".DS_Store"
]);
const IGNORED_PATH_PATTERNS = [/^official-templates\/[^/]+\/source(?:\/|$)/u];
const MAX_INDEXED_FILES = 1000;
const MAX_INDEXED_FILE_BYTES = 2 * 1024 * 1024;
const INTERNAL_DIR = ".latexai";
const DOCUMENT_INDEX_DATABASE = "document-index.sqlite";
const DOCUMENT_INDEX_SQL = "document-index.sql";
const SQLITE_TABLE_COUNT = 14;

interface ParsedTexFile {
  filePath: string;
  sections: DocumentSection[];
  citations: CitationOccurrence[];
  labels: LabelDefinition[];
  references: ReferenceOccurrence[];
  acronymDefinitions: AcronymDefinition[];
  acronymOccurrences: AcronymOccurrence[];
  equations: EquationOccurrence[];
  figures: FloatOccurrence[];
  tables: FloatOccurrence[];
  variables: VariableOccurrence[];
  sectionBodies: Map<string, string[]>;
}

interface MutableFloatOccurrence extends FloatOccurrence {
  caption?: string;
  label?: string;
}

interface MutableEquationOccurrence extends EquationOccurrence {
  label?: string;
}

function diagnosticId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function contentHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

function toRelativeProjectPath(rootPath: string, absolutePath: string): string {
  return relative(rootPath, absolutePath).split(sep).join("/");
}

function isIgnoredIndexPath(relativePath: string): boolean {
  return IGNORED_PATH_PATTERNS.some((pattern) => pattern.test(relativePath));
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

function stripLatexComment(line: string): string {
  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === "%" && line[index - 1] !== "\\") {
      return line.slice(0, index);
    }
  }

  return line;
}

function cleanLatexTitle(title: string): string {
  return title.replaceAll(/\\[a-zA-Z]+\*?/g, "").replaceAll(/[{}]/g, "").trim();
}

function sectionLevel(command: DocumentSection["command"]): number {
  const levels: Record<DocumentSection["command"], number> = {
    part: 1,
    chapter: 2,
    section: 3,
    subsection: 4,
    subsubsection: 5,
    paragraph: 6
  };

  return levels[command];
}

function createDiagnostic(input: Omit<DocumentDiagnostic, "id">): DocumentDiagnostic {
  return {
    ...input,
    id: diagnosticId([
      input.category,
      input.filePath,
      String(input.line),
      input.message,
      input.suggestedAction
    ])
  };
}

async function collectIndexableFiles(rootPath: string): Promise<string[]> {
  const files: string[] = [];

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORED_TREE_NAMES.has(entry.name)) {
        continue;
      }

      const absolutePath = join(directory, entry.name);
      const relativePath = toRelativeProjectPath(rootPath, absolutePath);

      if (isIgnoredIndexPath(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        await walk(absolutePath);
      } else if (entry.isFile() && (entry.name.endsWith(".tex") || entry.name.endsWith(".bib"))) {
        files.push(relativePath);

        if (files.length > MAX_INDEXED_FILES) {
          throw new Error(`Project has more than ${MAX_INDEXED_FILES} indexable files.`);
        }
      }
    }
  }

  await walk(rootPath);
  return files.sort((left, right) => left.localeCompare(right));
}

async function readSmallTextFile(rootPath: string, filePath: string): Promise<string> {
  const absolutePath = resolveInsideProject(rootPath, filePath);
  const fileStat = await stat(absolutePath);

  if (!fileStat.isFile()) {
    throw new Error("Index path is not a file.");
  }

  if (fileStat.size > MAX_INDEXED_FILE_BYTES) {
    throw new Error(`File is too large to index: ${filePath}`);
  }

  return readFile(absolutePath, "utf8");
}

function parseKeys(rawKeys: string): string[] {
  return rawKeys
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
}

function extractCitations(line: string, filePath: string, lineNumber: number): CitationOccurrence[] {
  const citations: CitationOccurrence[] = [];
  const citationPattern =
    /\\(cite|citep|citet|citealp|citeauthor|citeyear|parencite|textcite|autocite)\*?(?:\[[^\]]*]){0,2}\{([^}]*)}/g;

  for (const match of line.matchAll(citationPattern)) {
    const command = match[1] ?? "cite";
    const keys = parseKeys(match[2] ?? "");

    for (const key of keys) {
      citations.push({ key, command, filePath, line: lineNumber });
    }
  }

  return citations;
}

function extractReferences(line: string, filePath: string, lineNumber: number): ReferenceOccurrence[] {
  const references: ReferenceOccurrence[] = [];
  const referencePattern = /\\(ref|eqref|autoref|cref|Cref|pageref)\*?\{([^}]*)}/g;

  for (const match of line.matchAll(referencePattern)) {
    const command = match[1] ?? "ref";
    const keys = parseKeys(match[2] ?? "");

    for (const key of keys) {
      references.push({ key, command, filePath, line: lineNumber });
    }
  }

  return references;
}

function extractLabels(line: string, filePath: string, lineNumber: number): LabelDefinition[] {
  const labels: LabelDefinition[] = [];
  const labelPattern = /\\label\{([^}]*)}/g;

  for (const match of line.matchAll(labelPattern)) {
    const key = (match[1] ?? "").trim();
    if (key) {
      labels.push({ key, filePath, line: lineNumber });
    }
  }

  return labels;
}

function extractAcronymDefinitions(
  line: string,
  filePath: string,
  lineNumber: number
): AcronymDefinition[] {
  const definitions: AcronymDefinition[] = [];
  const newAcronymPattern = /\\newacronym\{([^}]*)}\{([^}]*)}\{([^}]*)}/g;
  const acroPattern = /\\acro\{([^}]*)}\{([^}]*)}/g;

  for (const match of line.matchAll(newAcronymPattern)) {
    const key = (match[1] ?? "").trim();
    const short = (match[2] ?? "").trim();
    const long = (match[3] ?? "").trim();

    if (key && short && long) {
      definitions.push({ key, short, long, filePath, line: lineNumber });
    }
  }

  for (const match of line.matchAll(acroPattern)) {
    const short = (match[1] ?? "").trim();
    const long = (match[2] ?? "").trim();

    if (short && long) {
      definitions.push({ key: short, short, long, filePath, line: lineNumber });
    }
  }

  return definitions;
}

function lineForAcronymScan(line: string): string {
  return line
    .replaceAll(/\\[a-zA-Z]+\*?(?:\[[^\]]*]){0,2}(?:\{[^}]*})?/g, " ")
    .replaceAll(/[^A-Za-z0-9-]/g, " ");
}

function extractAcronymOccurrences(
  line: string,
  filePath: string,
  lineNumber: number
): AcronymOccurrence[] {
  const occurrences: AcronymOccurrence[] = [];
  const seen = new Set<string>();
  const acronymPattern = /\b[A-Z][A-Z0-9-]{1,}\b/g;

  for (const match of lineForAcronymScan(line).matchAll(acronymPattern)) {
    const short = match[0];
    if (!seen.has(short)) {
      seen.add(short);
      occurrences.push({ short, filePath, line: lineNumber });
    }
  }

  return occurrences;
}

function extractCaption(line: string): string | null {
  const match = line.match(/\\caption(?:\[[^\]]*\])?\{([^}]*)\}/u);
  const caption = cleanLatexTitle(match?.[1] ?? "");
  return caption || null;
}

function extractMathSegments(line: string): string[] {
  const segments: string[] = [];
  const patterns = [/\$\$([^$]+)\$\$/gu, /\$([^$]+)\$/gu, /\\\((.*?)\\\)/gu, /\\\[(.*?)\\\]/gu];

  for (const pattern of patterns) {
    for (const match of line.matchAll(pattern)) {
      const segment = (match[1] ?? "").trim();
      if (segment) {
        segments.push(segment);
      }
    }
  }

  return segments;
}

function extractVariables(line: string, filePath: string, lineNumber: number, inEquation: boolean): VariableOccurrence[] {
  const variables: VariableOccurrence[] = [];
  const seen = new Set<string>();
  const segments = inEquation ? [line, ...extractMathSegments(line)] : extractMathSegments(line);
  const ignoredCommands = new Set(["begin", "end", "label", "ref", "cite", "text", "mathrm", "mathbf", "mathit"]);

  for (const segment of segments) {
    const withoutCommands = segment.replace(/\\([A-Za-z]+)/gu, (match, command: string) => {
      if (ignoredCommands.has(command)) {
        return " ";
      }

      return ` ${match} `;
    });
    const variablePattern = /\\[A-Za-z]+|(?<![A-Za-z])[A-Za-z](?![A-Za-z])/gu;

    for (const match of withoutCommands.matchAll(variablePattern)) {
      const name = match[0];
      if (!seen.has(name)) {
        seen.add(name);
        variables.push({
          name,
          context: segment.replace(/\s+/gu, " ").trim().slice(0, 160),
          filePath,
          line: lineNumber
        });
      }
    }
  }

  return variables;
}

function parseTexFile(filePath: string, content: string): ParsedTexFile {
  const sections: DocumentSection[] = [];
  const citations: CitationOccurrence[] = [];
  const labels: LabelDefinition[] = [];
  const references: ReferenceOccurrence[] = [];
  const acronymDefinitions: AcronymDefinition[] = [];
  const acronymOccurrences: AcronymOccurrence[] = [];
  const equations: MutableEquationOccurrence[] = [];
  const figures: MutableFloatOccurrence[] = [];
  const tables: MutableFloatOccurrence[] = [];
  const variables: VariableOccurrence[] = [];
  const sectionBodies = new Map<string, string[]>();
  let currentSectionId: string | null = null;
  let currentEquation: MutableEquationOccurrence | null = null;
  let currentFloat: MutableFloatOccurrence | null = null;

  const lines = content.split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const line = stripLatexComment(rawLine);
    const labelsOnLine = extractLabels(line, filePath, lineNumber);
    const sectionPattern =
      /\\(part|chapter|section|subsection|subsubsection|paragraph)\*?(?:\[[^\]]*])?\{([^}]*)}/g;
    const sectionMatches = Array.from(line.matchAll(sectionPattern));
    const equationBegin = line.match(/\\begin\{(equation|align|alignat|gather|multline|flalign)\*?\}/u);
    const floatBegin = line.match(/\\begin\{(figure|table)\*?\}/u);

    if (equationBegin) {
      currentEquation = {
        id: `${filePath}:${lineNumber}:equation:${equationBegin[1]}`,
        environment: equationBegin[1] ?? "equation",
        filePath,
        line: lineNumber
      };
      equations.push(currentEquation);
    }

    if (floatBegin) {
      currentFloat = {
        id: `${filePath}:${lineNumber}:${floatBegin[1]}`,
        kind: (floatBegin[1] ?? "figure") as FloatOccurrence["kind"],
        filePath,
        line: lineNumber
      };

      if (currentFloat.kind === "figure") {
        figures.push(currentFloat);
      } else {
        tables.push(currentFloat);
      }
    }

    for (const match of sectionMatches) {
      const command = match[1] as DocumentSection["command"];
      const title = cleanLatexTitle(match[2] ?? "");

      if (title) {
        const section: DocumentSection = {
          id: `${filePath}:${lineNumber}:${command}:${title}`,
          command,
          level: sectionLevel(command),
          title,
          filePath,
          line: lineNumber
        };
        sections.push(section);
        sectionBodies.set(section.id, []);
        currentSectionId = section.id;
      }
    }

    citations.push(...extractCitations(line, filePath, lineNumber));
    labels.push(...labelsOnLine);
    references.push(...extractReferences(line, filePath, lineNumber));
    acronymDefinitions.push(...extractAcronymDefinitions(line, filePath, lineNumber));
    acronymOccurrences.push(...extractAcronymOccurrences(line, filePath, lineNumber));
    variables.push(...extractVariables(line, filePath, lineNumber, Boolean(currentEquation)));

    const firstLabel = labelsOnLine[0]?.key;
    if (firstLabel && currentEquation && !currentEquation.label) {
      currentEquation.label = firstLabel;
    }

    if (currentFloat) {
      const caption = extractCaption(line);
      if (caption && !currentFloat.caption) {
        currentFloat.caption = caption;
      }

      if (firstLabel && !currentFloat.label) {
        currentFloat.label = firstLabel;
      }
    }

    if (currentSectionId && sectionMatches.length === 0) {
      sectionBodies.get(currentSectionId)?.push(line);
    }

    if (currentEquation && /\\end\{(?:equation|align|alignat|gather|multline|flalign)\*?\}/u.test(line)) {
      currentEquation = null;
    }

    if (currentFloat && /\\end\{(?:figure|table)\*?\}/u.test(line)) {
      currentFloat = null;
    }
  });

  for (const section of sections) {
    const body = sectionBodies.get(section.id) ?? [];
    section.contentHash = contentHash([section.title, ...body].join("\n"));
  }

  return {
    filePath,
    sections,
    citations,
    labels,
    references,
    acronymDefinitions,
    acronymOccurrences,
    equations,
    figures,
    tables,
    variables,
    sectionBodies
  };
}

function parseBibFile(filePath: string, content: string): BibliographyEntry[] {
  const entries: BibliographyEntry[] = [];
  const lines = content.split(/\r?\n/);

  lines.forEach((line, index) => {
    const entry = line.match(/^\s*@([A-Za-z]+)\s*\{\s*([^,\s]+)\s*,?/);

    if (entry) {
      entries.push({
        entryType: entry[1] ?? "unknown",
        key: entry[2] ?? "",
        filePath,
        line: index + 1
      });
    }
  });

  return entries.filter((entry) => entry.key);
}

function hasSectionContent(lines: string[]): boolean {
  return lines.some((line) => {
    const stripped = line
      .replaceAll(/\\(label|cite|citep|citet|ref|eqref|autoref|cref|Cref)\*?(?:\[[^\]]*]){0,2}\{[^}]*}/g, "")
      .replaceAll(/\\[a-zA-Z]+\*?/g, "")
      .replaceAll(/[{}]/g, "")
      .trim();

    return stripped.length > 20;
  });
}

function buildDiagnostics(input: {
  citations: CitationOccurrence[];
  bibliographyEntries: BibliographyEntry[];
  labels: LabelDefinition[];
  references: ReferenceOccurrence[];
  sections: DocumentSection[];
  sectionBodies: Map<string, string[]>;
  acronymDefinitions: AcronymDefinition[];
  acronymOccurrences: AcronymOccurrence[];
}): DocumentDiagnostic[] {
  const diagnostics: DocumentDiagnostic[] = [];
  const bibliographyKeys = new Set(input.bibliographyEntries.map((entry) => entry.key));
  const labelGroups = new Map<string, LabelDefinition[]>();
  const labelKeys = new Set(input.labels.map((label) => label.key));
  const firstAcronymDefinition = new Map<string, AcronymDefinition>();

  for (const label of input.labels) {
    const labels = labelGroups.get(label.key) ?? [];
    labels.push(label);
    labelGroups.set(label.key, labels);
  }

  for (const definition of input.acronymDefinitions) {
    const existing = firstAcronymDefinition.get(definition.short);
    if (!existing || definition.line < existing.line || definition.filePath < existing.filePath) {
      firstAcronymDefinition.set(definition.short, definition);
    }
  }

  for (const citation of input.citations) {
    if (!bibliographyKeys.has(citation.key)) {
      diagnostics.push(
        createDiagnostic({
          severity: "medium",
          category: "citation_reference",
          filePath: citation.filePath,
          line: citation.line,
          message: `Citation key '${citation.key}' is not present in the bibliography.`,
          suggestedAction: "Add the bibliography entry or correct the citation key."
        })
      );
    }
  }

  for (const reference of input.references) {
    if (!labelKeys.has(reference.key)) {
      diagnostics.push(
        createDiagnostic({
          severity: "medium",
          category: "citation_reference",
          filePath: reference.filePath,
          line: reference.line,
          message: `Reference '${reference.key}' has no matching label.`,
          suggestedAction: "Add a matching \\label or correct the reference key."
        })
      );
    }
  }

  for (const [key, labels] of labelGroups) {
    if (labels.length > 1) {
      for (const label of labels) {
        diagnostics.push(
          createDiagnostic({
            severity: "high",
            category: "duplicate_label",
            filePath: label.filePath,
            line: label.line,
            message: `Label '${key}' is defined more than once.`,
            suggestedAction: "Rename duplicate labels so each reference target is unique."
          })
        );
      }
    }
  }

  for (const section of input.sections) {
    const body = input.sectionBodies.get(section.id) ?? [];

    if (!hasSectionContent(body)) {
      diagnostics.push(
        createDiagnostic({
          severity: "low",
          category: "section_structure",
          filePath: section.filePath,
          line: section.line,
          message: `Section '${section.title}' has little or no explanatory content.`,
          suggestedAction: "Add the purpose, evidence, or argument for this section."
        })
      );
    }
  }

  for (const occurrence of input.acronymOccurrences) {
    const definition = firstAcronymDefinition.get(occurrence.short);

    if (!definition) {
      continue;
    }

    const usedBeforeDefinition =
      occurrence.filePath < definition.filePath ||
      (occurrence.filePath === definition.filePath && occurrence.line < definition.line);

    if (usedBeforeDefinition) {
      diagnostics.push(
        createDiagnostic({
          severity: "medium",
          category: "missing_definition",
          filePath: occurrence.filePath,
          line: occurrence.line,
          message: `Acronym '${occurrence.short}' is used before it is defined.`,
          suggestedAction: `Define '${occurrence.short}' before first use or move the definition earlier.`
        })
      );
    }
  }

  return diagnostics;
}

function sqlString(value: string | undefined): string {
  return value === undefined ? "NULL" : `'${value.replaceAll("'", "''")}'`;
}

function sqlNumber(value: number): string {
  return String(value);
}

function insertRow(table: string, values: Record<string, string | number | undefined>): string {
  const columns = Object.keys(values);
  const sqlValues = columns.map((column) => {
    const value = values[column];
    return typeof value === "number" ? sqlNumber(value) : sqlString(value);
  });

  return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${sqlValues.join(", ")});`;
}

function createDocumentIndexSql(index: DocumentIndex): string {
  const statements: string[] = [
    "PRAGMA journal_mode = WAL;",
    "PRAGMA foreign_keys = ON;",
    "CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS files (file_path TEXT PRIMARY KEY);",
    "CREATE TABLE IF NOT EXISTS sections (id TEXT PRIMARY KEY, file_path TEXT NOT NULL, line INTEGER NOT NULL, level INTEGER NOT NULL, command TEXT NOT NULL, title TEXT NOT NULL, content_hash TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS citations (file_path TEXT NOT NULL, line INTEGER NOT NULL, command TEXT NOT NULL, key TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS bibliography_entries (file_path TEXT NOT NULL, line INTEGER NOT NULL, entry_type TEXT NOT NULL, key TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS labels (file_path TEXT NOT NULL, line INTEGER NOT NULL, key TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS references_used (file_path TEXT NOT NULL, line INTEGER NOT NULL, command TEXT NOT NULL, key TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS acronym_definitions (file_path TEXT NOT NULL, line INTEGER NOT NULL, key TEXT NOT NULL, short TEXT NOT NULL, long TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS acronym_occurrences (file_path TEXT NOT NULL, line INTEGER NOT NULL, short TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS equations (id TEXT PRIMARY KEY, file_path TEXT NOT NULL, line INTEGER NOT NULL, environment TEXT NOT NULL, label TEXT);",
    "CREATE TABLE IF NOT EXISTS figures (id TEXT PRIMARY KEY, file_path TEXT NOT NULL, line INTEGER NOT NULL, caption TEXT, label TEXT);",
    "CREATE TABLE IF NOT EXISTS tables_indexed (id TEXT PRIMARY KEY, file_path TEXT NOT NULL, line INTEGER NOT NULL, caption TEXT, label TEXT);",
    "CREATE TABLE IF NOT EXISTS variables (file_path TEXT NOT NULL, line INTEGER NOT NULL, name TEXT NOT NULL, context TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS diagnostics (id TEXT PRIMARY KEY, file_path TEXT NOT NULL, line INTEGER NOT NULL, severity TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL, suggested_action TEXT NOT NULL);",
    "DELETE FROM metadata;",
    "DELETE FROM files;",
    "DELETE FROM sections;",
    "DELETE FROM citations;",
    "DELETE FROM bibliography_entries;",
    "DELETE FROM labels;",
    "DELETE FROM references_used;",
    "DELETE FROM acronym_definitions;",
    "DELETE FROM acronym_occurrences;",
    "DELETE FROM equations;",
    "DELETE FROM figures;",
    "DELETE FROM tables_indexed;",
    "DELETE FROM variables;",
    "DELETE FROM diagnostics;",
    insertRow("metadata", { key: "root_path", value: index.rootPath }),
    insertRow("metadata", { key: "main_file", value: index.mainFile }),
    insertRow("metadata", { key: "indexed_at", value: index.indexedAt })
  ];

  for (const filePath of index.files) {
    statements.push(insertRow("files", { file_path: filePath }));
  }

  for (const section of index.sections) {
    statements.push(insertRow("sections", {
      id: section.id,
      file_path: section.filePath,
      line: section.line,
      level: section.level,
      command: section.command,
      title: section.title,
      content_hash: section.contentHash ?? ""
    }));
  }

  for (const citation of index.citations) {
    statements.push(insertRow("citations", {
      file_path: citation.filePath,
      line: citation.line,
      command: citation.command,
      key: citation.key
    }));
  }

  for (const entry of index.bibliographyEntries) {
    statements.push(insertRow("bibliography_entries", {
      file_path: entry.filePath,
      line: entry.line,
      entry_type: entry.entryType,
      key: entry.key
    }));
  }

  for (const label of index.labels) {
    statements.push(insertRow("labels", { file_path: label.filePath, line: label.line, key: label.key }));
  }

  for (const reference of index.references) {
    statements.push(insertRow("references_used", {
      file_path: reference.filePath,
      line: reference.line,
      command: reference.command,
      key: reference.key
    }));
  }

  for (const definition of index.acronymDefinitions) {
    statements.push(insertRow("acronym_definitions", {
      file_path: definition.filePath,
      line: definition.line,
      key: definition.key,
      short: definition.short,
      long: definition.long
    }));
  }

  for (const occurrence of index.acronymOccurrences) {
    statements.push(insertRow("acronym_occurrences", {
      file_path: occurrence.filePath,
      line: occurrence.line,
      short: occurrence.short
    }));
  }

  for (const equation of index.equations ?? []) {
    statements.push(insertRow("equations", {
      id: equation.id,
      file_path: equation.filePath,
      line: equation.line,
      environment: equation.environment,
      label: equation.label
    }));
  }

  for (const figure of index.figures ?? []) {
    statements.push(insertRow("figures", {
      id: figure.id,
      file_path: figure.filePath,
      line: figure.line,
      caption: figure.caption,
      label: figure.label
    }));
  }

  for (const table of index.tables ?? []) {
    statements.push(insertRow("tables_indexed", {
      id: table.id,
      file_path: table.filePath,
      line: table.line,
      caption: table.caption,
      label: table.label
    }));
  }

  for (const variable of index.variables ?? []) {
    statements.push(insertRow("variables", {
      file_path: variable.filePath,
      line: variable.line,
      name: variable.name,
      context: variable.context
    }));
  }

  for (const diagnostic of index.diagnostics) {
    statements.push(insertRow("diagnostics", {
      id: diagnostic.id,
      file_path: diagnostic.filePath,
      line: diagnostic.line,
      severity: diagnostic.severity,
      category: diagnostic.category,
      message: diagnostic.message,
      suggested_action: diagnostic.suggestedAction
    }));
  }

  return `${statements.join("\n")}\n`;
}

async function persistDocumentIndex(rootPath: string, index: DocumentIndex): Promise<NonNullable<DocumentIndex["metadataDatabase"]>> {
  const internalRoot = resolveInsideProject(rootPath, INTERNAL_DIR);
  const databasePath = resolveInsideProject(rootPath, `${INTERNAL_DIR}/${DOCUMENT_INDEX_DATABASE}`);
  const sqlPath = resolveInsideProject(rootPath, `${INTERNAL_DIR}/${DOCUMENT_INDEX_SQL}`);
  const sqliteCommand = process.env.SCHOLARTEX_SQLITE3_COMMAND ?? "sqlite3";
  await mkdir(internalRoot, { recursive: true });
  await rm(databasePath, { force: true });
  await writeFile(sqlPath, createDocumentIndexSql(index), "utf8");
  await runSqliteScript(sqliteCommand, databasePath, createDocumentIndexSql(index));

  return {
    kind: "sqlite",
    path: databasePath,
    tableCount: SQLITE_TABLE_COUNT,
    persistedAt: new Date().toISOString()
  };
}

async function runSqliteScript(sqliteCommand: string, databasePath: string, sql: string): Promise<void> {
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(sqliteCommand, [databasePath], {
      stdio: ["pipe", "pipe", "pipe"]
    });
    const stderr: Buffer[] = [];

    child.stderr.on("data", (chunk: Buffer) => {
      stderr.push(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        reject(new Error(`sqlite3 failed to persist document index: ${Buffer.concat(stderr).toString("utf8").trim()}`));
      }
    });
    child.stdin.end(sql);
  });
}

export async function reindexDocument(input: DocumentIndexInput): Promise<DocumentIndex> {
  const rootPath = resolve(input.rootPath);
  resolveInsideProject(rootPath, input.mainFile);

  const files = await collectIndexableFiles(rootPath);
  const parsedTexFiles: ParsedTexFile[] = [];
  const bibliographyEntries: BibliographyEntry[] = [];

  for (const filePath of files) {
    const content = await readSmallTextFile(rootPath, filePath);

    if (filePath.endsWith(".tex")) {
      parsedTexFiles.push(parseTexFile(filePath, content));
    } else if (filePath.endsWith(".bib")) {
      bibliographyEntries.push(...parseBibFile(filePath, content));
    }
  }

  const sections = parsedTexFiles.flatMap((file) => file.sections);
  const citations = parsedTexFiles.flatMap((file) => file.citations);
  const labels = parsedTexFiles.flatMap((file) => file.labels);
  const references = parsedTexFiles.flatMap((file) => file.references);
  const acronymDefinitions = parsedTexFiles.flatMap((file) => file.acronymDefinitions);
  const acronymOccurrences = parsedTexFiles.flatMap((file) => file.acronymOccurrences);
  const equations = parsedTexFiles.flatMap((file) => file.equations);
  const figures = parsedTexFiles.flatMap((file) => file.figures);
  const tables = parsedTexFiles.flatMap((file) => file.tables);
  const variables = parsedTexFiles.flatMap((file) => file.variables);
  const sectionBodies = new Map<string, string[]>();

  for (const parsedFile of parsedTexFiles) {
    for (const [sectionId, body] of parsedFile.sectionBodies) {
      sectionBodies.set(sectionId, body);
    }
  }

  const index: DocumentIndex = {
    rootPath,
    mainFile: input.mainFile,
    indexedAt: new Date().toISOString(),
    files,
    sections,
    citations,
    bibliographyEntries,
    labels,
    references,
    acronymDefinitions,
    acronymOccurrences,
    equations,
    figures,
    tables,
    variables,
    diagnostics: buildDiagnostics({
      citations,
      bibliographyEntries,
      labels,
      references,
      sections,
      sectionBodies,
      acronymDefinitions,
      acronymOccurrences
    })
  };
  index.metadataDatabase = await persistDocumentIndex(rootPath, index);

  return index;
}
