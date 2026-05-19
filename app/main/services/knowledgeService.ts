import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import type {
  KnowledgeChunk,
  KnowledgeFile,
  KnowledgeFileKind,
  KnowledgeIndex,
  KnowledgeIndexInput,
  KnowledgeIndexWarning,
  KnowledgeRetrieveInput,
  KnowledgeRetrieveResult
} from "../../shared/schemas/knowledge";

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
const MAX_KNOWLEDGE_FILES = 600;
const MAX_KNOWLEDGE_FILE_BYTES = 1 * 1024 * 1024;
const MAX_KNOWLEDGE_CHUNKS = 2_000;
const MAX_CHUNK_CHARS = 1_800;
const MAX_CHUNK_LINES = 48;
const QUERY_TOKEN_LIMIT = 80;
const SUPPORTED_EXTENSIONS = new Map<string, KnowledgeFileKind>([
  [".md", "markdown"],
  [".markdown", "markdown"],
  [".txt", "text"],
  [".tex", "text"],
  [".bib", "text"],
  [".log", "text"],
  [".pdf", "pdf"],
  [".csv", "csv"],
  [".tsv", "csv"],
  [".json", "json"],
  [".jsonl", "json"],
  [".py", "code"],
  [".js", "code"],
  [".jsx", "code"],
  [".ts", "code"],
  [".tsx", "code"],
  [".java", "code"],
  [".c", "code"],
  [".cpp", "code"],
  [".h", "code"],
  [".hpp", "code"],
  [".go", "code"],
  [".rs", "code"],
  [".r", "code"],
  [".jl", "code"],
  [".m", "code"],
  [".sh", "code"],
  [".yml", "code"],
  [".yaml", "code"]
]);

interface RawKnowledgeFile {
  filePath: string;
  kind: KnowledgeFileKind;
  byteSize: number;
  content: string;
  warnings: KnowledgeIndexWarning[];
}

function toRelativeProjectPath(rootPath: string, absolutePath: string): string {
  return relative(rootPath, absolutePath).split(sep).join("/");
}

function isIgnoredKnowledgePath(relativePath: string): boolean {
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

function chunkId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function kindForPath(filePath: string): KnowledgeFileKind | null {
  if (/^readme(?:\.[a-z0-9]+)?$/iu.test(basename(filePath))) {
    return "markdown";
  }

  return SUPPORTED_EXTENSIONS.get(extname(filePath).toLowerCase()) ?? null;
}

async function collectKnowledgeFilePaths(rootPath: string): Promise<Array<{
  filePath: string;
  kind: KnowledgeFileKind;
}>> {
  const files: Array<{ filePath: string; kind: KnowledgeFileKind }> = [];

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORED_TREE_NAMES.has(entry.name)) {
        continue;
      }

      const absolutePath = join(directory, entry.name);
      const relativePath = toRelativeProjectPath(rootPath, absolutePath);

      if (isIgnoredKnowledgePath(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        await walk(absolutePath);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const kind = kindForPath(relativePath);

      if (!kind) {
        continue;
      }

      files.push({ filePath: relativePath, kind });

      if (files.length > MAX_KNOWLEDGE_FILES) {
        throw new Error(`Project has more than ${MAX_KNOWLEDGE_FILES} knowledge files.`);
      }
    }
  }

  await walk(rootPath);
  return files.sort((left, right) => left.filePath.localeCompare(right.filePath));
}

function normalizeLineEndings(content: string): string {
  return content.replaceAll(/\r\n?/g, "\n");
}

function titleFromContent(filePath: string, kind: KnowledgeFileKind, content: string): string {
  if (kind === "markdown") {
    const heading = content.split("\n").find((line) => /^#{1,3}\s+\S/u.test(line));
    if (heading) {
      return heading.replace(/^#{1,3}\s+/u, "").trim();
    }
  }

  const firstUsefulLine = content
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  return firstUsefulLine?.slice(0, 80) ?? filePath.split("/").at(-1) ?? filePath;
}

function normalizeCsv(content: string): string {
  const lines = content.split("\n").filter((line) => line.trim());
  const [header, ...rows] = lines;

  if (!header) {
    return content;
  }

  return [
    `Columns: ${header}`,
    ...rows.slice(0, 200).map((row, index) => `Row ${index + 1}: ${row}`)
  ].join("\n");
}

function normalizeJson(filePath: string, content: string): {
  content: string;
  warnings: KnowledgeIndexWarning[];
} {
  if (filePath.endsWith(".jsonl")) {
    const lines = content.split("\n").filter((line) => line.trim());
    const normalizedLines: string[] = [];
    const warnings: KnowledgeIndexWarning[] = [];

    lines.slice(0, 300).forEach((line, index) => {
      try {
        normalizedLines.push(`Record ${index + 1}: ${JSON.stringify(JSON.parse(line))}`);
      } catch {
        warnings.push({
          filePath,
          message: `JSONL record ${index + 1} could not be parsed and was indexed as raw text.`
        });
        normalizedLines.push(`Record ${index + 1}: ${line}`);
      }
    });

    return { content: normalizedLines.join("\n"), warnings };
  }

  try {
    return {
      content: JSON.stringify(JSON.parse(content), null, 2),
      warnings: []
    };
  } catch {
    return {
      content,
      warnings: [
        {
          filePath,
          message: "JSON file could not be parsed and was indexed as raw text."
        }
      ]
    };
  }
}

function extractPdfText(buffer: Buffer): {
  content: string;
  warnings: KnowledgeIndexWarning[];
} {
  const raw = buffer.toString("latin1");
  const textFragments = Array.from(raw.matchAll(/\(([^()]{3,500})\)/gu))
    .map((match) => match[1] ?? "")
    .map((value) =>
      value
        .replaceAll(/\\[()\\]/gu, (escaped) => escaped.slice(1))
        .replaceAll(/\\n|\\r|\\t/gu, " ")
        .replaceAll(/[^ -~\n]/gu, " ")
        .replace(/\s+/gu, " ")
        .trim()
    )
    .filter((value) => /[A-Za-z]{3}/u.test(value))
    .slice(0, 400);
  const content = textFragments.join("\n");

  return {
    content,
    warnings: [
      {
        filePath: "",
        message:
          content.length > 0
            ? "PDF text was extracted with a bounded best-effort text-layer parser; verify important quotes against the original PDF."
            : "PDF did not expose extractable text to the bounded local parser and was skipped. Add a .txt or Markdown companion note for review evidence."
      }
    ]
  };
}

async function readKnowledgeFile(rootPath: string, filePath: string, kind: KnowledgeFileKind): Promise<RawKnowledgeFile> {
  const absolutePath = resolveInsideProject(rootPath, filePath);
  const fileStat = await stat(absolutePath);

  if (!fileStat.isFile()) {
    throw new Error("Knowledge path is not a file.");
  }

  if (fileStat.size > MAX_KNOWLEDGE_FILE_BYTES) {
    return {
      filePath,
      kind,
      byteSize: fileStat.size,
      content: "",
      warnings: [
        {
          filePath,
          message: `File is larger than ${MAX_KNOWLEDGE_FILE_BYTES} bytes and was skipped.`
        }
      ]
    };
  }

  if (kind === "pdf") {
    const extracted = extractPdfText(await readFile(absolutePath));
    return {
      filePath,
      kind,
      byteSize: fileStat.size,
      content: extracted.content,
      warnings: extracted.warnings.map((warning) => ({
        ...warning,
        filePath
      }))
    };
  }

  const rawContent = normalizeLineEndings(await readFile(absolutePath, "utf8"));

  if (kind === "csv") {
    return {
      filePath,
      kind,
      byteSize: fileStat.size,
      content: normalizeCsv(rawContent),
      warnings: []
    };
  }

  if (kind === "json") {
    const normalized = normalizeJson(filePath, rawContent);
    return {
      filePath,
      kind,
      byteSize: fileStat.size,
      content: normalized.content,
      warnings: normalized.warnings
    };
  }

  return {
    filePath,
    kind,
    byteSize: fileStat.size,
    content: kind === "code" ? normalizeCode(filePath, rawContent) : rawContent,
    warnings: []
  };
}

function normalizeCode(filePath: string, content: string): string {
  return [
    `Code artifact: ${filePath}`,
    ...content
      .split("\n")
      .slice(0, 1_200)
      .map((line, index) => `${index + 1}: ${line}`)
  ].join("\n");
}

function chunkKnowledgeFile(file: RawKnowledgeFile): {
  file: KnowledgeFile;
  chunks: KnowledgeChunk[];
} {
  const lines = file.content.split("\n");
  const title = titleFromContent(file.filePath, file.kind, file.content);
  const chunks: KnowledgeChunk[] = [];
  let chunkStartLine = 1;
  let currentLines: string[] = [];
  let currentCharCount = 0;

  function flushChunk(endLine: number): void {
    const content = currentLines.join("\n").trim();

    if (!content) {
      currentLines = [];
      currentCharCount = 0;
      chunkStartLine = endLine + 1;
      return;
    }

    chunks.push({
      id: chunkId([file.filePath, String(chunkStartLine), String(endLine), content]),
      filePath: file.filePath,
      kind: file.kind,
      title,
      startLine: chunkStartLine,
      endLine,
      content: content.slice(0, 2_400)
    });
    currentLines = [];
    currentCharCount = 0;
    chunkStartLine = endLine + 1;
  }

  lines.forEach((line, index) => {
    const nextLineNumber = index + 1;
    const projectedCharCount = currentCharCount + line.length + 1;
    const lineLimitReached = currentLines.length >= MAX_CHUNK_LINES;
    const charLimitReached = projectedCharCount > MAX_CHUNK_CHARS;

    if (currentLines.length > 0 && (lineLimitReached || charLimitReached)) {
      flushChunk(index);
    }

    if (currentLines.length === 0) {
      chunkStartLine = nextLineNumber;
    }

    currentLines.push(line);
    currentCharCount += line.length + 1;
  });

  if (currentLines.length > 0) {
    flushChunk(lines.length);
  }

  return {
    file: {
      filePath: file.filePath,
      kind: file.kind,
      title,
      byteSize: file.byteSize,
      lineCount: file.content ? lines.length : 0,
      chunkCount: chunks.length
    },
    chunks
  };
}

function tokenize(value: string): string[] {
  const stopWords = new Set([
    "about",
    "after",
    "again",
    "also",
    "because",
    "before",
    "between",
    "could",
    "from",
    "have",
    "into",
    "more",
    "over",
    "paper",
    "section",
    "should",
    "that",
    "their",
    "there",
    "these",
    "this",
    "with",
    "would"
  ]);

  return Array.from(
    new Set(
      value
        .toLowerCase()
        .match(/[a-z0-9][a-z0-9_-]{2,}/gu)
        ?.filter((token) => !stopWords.has(token))
        .slice(0, QUERY_TOKEN_LIMIT) ?? []
    )
  );
}

function scoreChunk(chunk: KnowledgeChunk, queryTokens: string[]): number {
  if (queryTokens.length === 0) {
    return 0;
  }

  const content = `${chunk.title}\n${chunk.filePath}\n${chunk.content}`.toLowerCase();
  let score = 0;

  for (const token of queryTokens) {
    if (chunk.filePath.toLowerCase().includes(token)) {
      score += 4;
    }

    if (chunk.title.toLowerCase().includes(token)) {
      score += 3;
    }

    const matches = content.match(new RegExp(`\\b${escapeRegExp(token)}\\b`, "gu"));
    score += Math.min(matches?.length ?? 0, 8);
  }

  return score;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function reindexKnowledge(input: KnowledgeIndexInput): Promise<KnowledgeIndex> {
  const rootPath = resolve(input.rootPath);
  const candidates = await collectKnowledgeFilePaths(rootPath);
  const files: KnowledgeFile[] = [];
  const chunks: KnowledgeChunk[] = [];
  const warnings: KnowledgeIndexWarning[] = [];

  for (const candidate of candidates) {
    const rawFile = await readKnowledgeFile(rootPath, candidate.filePath, candidate.kind);
    warnings.push(...rawFile.warnings);

    if (!rawFile.content.trim()) {
      if (rawFile.warnings.length === 0) {
        warnings.push({
          filePath: candidate.filePath,
          message: "File had no indexable text content."
        });
      }
      continue;
    }

    const indexedFile = chunkKnowledgeFile(rawFile);
    files.push(indexedFile.file);
    chunks.push(...indexedFile.chunks);

    if (chunks.length > MAX_KNOWLEDGE_CHUNKS) {
      warnings.push({
        filePath: candidate.filePath,
        message: `Knowledge index reached ${MAX_KNOWLEDGE_CHUNKS} chunks; remaining files were skipped.`
      });
      break;
    }
  }

  return {
    rootPath,
    indexedAt: new Date().toISOString(),
    files,
    chunks: chunks.slice(0, MAX_KNOWLEDGE_CHUNKS),
    warnings
  };
}

export async function retrieveKnowledge(input: KnowledgeRetrieveInput): Promise<KnowledgeRetrieveResult> {
  const rootPath = resolve(input.rootPath);
  const index = await reindexKnowledge({ rootPath });
  const maxChunks = input.maxChunks ?? 6;
  const queryTokens = tokenize(input.query);
  const scoredChunks = index.chunks
    .map((chunk) => ({
      ...chunk,
      score: scoreChunk(chunk, queryTokens)
    }))
    .filter((chunk) => chunk.score > 0)
    .sort((left, right) => {
      if ((right.score ?? 0) !== (left.score ?? 0)) {
        return (right.score ?? 0) - (left.score ?? 0);
      }

      return left.filePath.localeCompare(right.filePath) || left.startLine - right.startLine;
    })
    .slice(0, maxChunks);

  return {
    rootPath,
    query: input.query,
    retrievedAt: new Date().toISOString(),
    sourceBacked: scoredChunks.length > 0,
    chunks: scoredChunks,
    warnings: [
      ...index.warnings,
      ...(scoredChunks.length === 0
        ? [
            {
              filePath: input.activeFilePath ?? ".",
              message:
                "No indexed project evidence matched this query. Treat the answer as missing-evidence guidance, not a source-backed claim."
            }
          ]
        : [])
    ]
  };
}
