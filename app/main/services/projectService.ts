import { createHash, randomUUID } from "node:crypto";
import { constants, existsSync, readdirSync, readFileSync } from "node:fs";
import {
  access,
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile
} from "node:fs/promises";
import { unzipSync } from "fflate";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import type {
  CreateProjectEntryInput,
  DeleteProjectEntryInput,
  FileTreeNode,
  ImportProjectFromGitHubInput,
  ProjectFileContent,
  ProjectSettings,
  ProjectTemplateId,
  ProjectTemplateSummary,
  ProjectWorkspace,
  ReadProjectFileInput,
  RenameProjectEntryInput,
  SaveProjectAsTemplateInput,
  SaveProjectFileInput
} from "../../shared/schemas/project";
import type { OfficialTemplateCacheEntry } from "../../shared/schemas/templateSource";
import type { ReviewerProfileId } from "../../shared/schemas/reviewerProfile";
import type { TemplateSourceFreshness } from "../../shared/schemas/templateSource";
import {
  CORE_ICORE_2026_SOURCE_URL,
  CORE_ICORE_2026_VENUES
} from "../data/coreIcore2026Venues";
import type { CoreIcore2026Venue } from "../data/coreIcore2026Venues";
import {
  findOfficialTemplateSourceForTemplate,
  officialTemplateCacheEntry,
  officialTemplateCachePath,
  officialTemplateCacheRelativePath,
  officialTemplateProjectPackagePath
} from "./templateSourceService";
import { createRecoverySnapshot } from "./syncService";

const INTERNAL_DIR = ".latexai";
const SETTINGS_FILE = "settings.json";
const MAX_TEXT_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TREE_NODES = 3000;
const MAX_TEMPLATE_PREVIEW_SOURCE_CHARS = 1800;
const MAX_CUSTOM_TEMPLATE_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_CUSTOM_TEMPLATE_EXTRACTED_FILES = 5000;
const MAX_CUSTOM_TEMPLATE_EXTRACTED_BYTES = 150 * 1024 * 1024;
const MAX_GITHUB_TEMPLATE_DOWNLOAD_BYTES = 100 * 1024 * 1024;
const MAX_OFFICIAL_TEMPLATE_EXTRACTED_FILES = 5000;
const MAX_OFFICIAL_TEMPLATE_EXTRACTED_BYTES = 150 * 1024 * 1024;
const MAX_USER_TEMPLATE_FILES = 500;
const MAX_USER_TEMPLATE_BYTES = 20 * 1024 * 1024;
const USER_TEMPLATE_MANIFEST = "template.json";
const USER_TEMPLATE_FILES_DIR = "files";
const TEXT_FILE_EXTENSIONS = new Set([
  ".bbx",
  ".bib",
  ".bst",
  ".cbx",
  ".cls",
  ".csv",
  ".dbx",
  ".json",
  ".jsonl",
  ".log",
  ".md",
  ".sty",
  ".tex",
  ".tsv",
  ".txt",
  ".xml",
  ".yaml",
  ".yml"
]);
const IGNORED_TREE_NAMES = new Set([
  ".git",
  ".latexai",
  "node_modules",
  "out",
  "dist",
  "build",
  ".DS_Store"
]);
const OFFICIAL_TEMPLATE_SOURCE_PATH_PATTERN = /^official-templates\/[^/]+\/source(?:\/|$)/u;

interface TemplateFile {
  path: string;
  content: string;
}

interface ProjectTemplate {
  id: ProjectTemplateId;
  name: string;
  description: string;
  category: ProjectTemplateSummary["category"];
  mainFile: string;
  defaultProjectName: string;
  tags: string[];
  supportsBibliography: boolean;
  evidenceFolder: boolean;
  directories: string[];
  files: TemplateFile[];
  baseTemplateId?: ProjectTemplateId;
  provenanceUrl?: string;
  rank?: string;
  venueAcronym?: string;
  venueId?: string;
  venueTitle?: string;
}

interface CreateProjectInput {
  parentDirectory: string;
  projectName: string;
  templateId?: ProjectTemplateId;
}

interface ParsedGitHubTemplateUrl {
  owner: string;
  repo: string;
  ref?: string;
  sourceUrl: string;
}

interface UserTemplateManifest {
  id: ProjectTemplateId;
  name: string;
  description: string;
  category: ProjectTemplateSummary["category"];
  mainFile: string;
  defaultProjectName: string;
  tags: string[];
  supportsBibliography: boolean;
  evidenceFolder: boolean;
  createdAt: string;
  sourceProjectPath: string;
  files: string[];
}

const DEFAULT_TEMPLATE_ID: ProjectTemplateId = "article";
const CORE_TEMPLATE_PREFIX = "core-icore2026-";

const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: "article",
    name: "Article Draft",
    description: "General academic article with abstract, sections, references, and evidence notes.",
    category: "article",
    mainFile: "main.tex",
    defaultProjectName: "ScholarTeX Article",
    tags: ["paper", "article", "pdflatex"],
    supportsBibliography: true,
    evidenceFolder: true,
    directories: ["figures"],
    files: [
      {
        path: "main.tex",
        content: String.raw`\documentclass{article}
\usepackage[utf8]{inputenc}
\usepackage{graphicx}
\usepackage{hyperref}

\title{ScholarTeX Draft}
\author{Author Name}
\date{\today}

\begin{document}

\maketitle

\begin{abstract}
State the problem, method, result, and contribution in one compact paragraph.
\end{abstract}

\input{sections/01_introduction}
\input{sections/02_method}
\input{sections/03_experiments}
\input{sections/04_conclusion}

\bibliographystyle{plain}
\bibliography{references}

\end{document}
`
      },
      {
        path: "evidence/README.md",
        content: String.raw`# Project Evidence

Store experiment notes, raw result summaries, dataset notes, code run outputs, and analysis artifacts here.

Supported local evidence formats include Markdown, text, CSV/TSV, JSON, and JSONL. ScholarTeX indexes these files locally and retrieves relevant chunks for supervisor review, so keep claims and measurements close to their source context.
`
      },
      {
        path: "references.bib",
        content: String.raw`@article{example2026,
  title = {Example Reference},
  author = {Researcher, Ada},
  journal = {Journal of Careful Drafts},
  year = {2026}
}
`
      },
      {
        path: "sections/01_introduction.tex",
        content: String.raw`\section{Introduction}

Introduce the research problem, why it matters, the gap in prior work, and the core contribution.
`
      },
      {
        path: "sections/02_method.tex",
        content: String.raw`\section{Method}

Describe the proposed method, assumptions, notation, and implementation details needed to reproduce the work.
`
      },
      {
        path: "sections/03_experiments.tex",
        content: String.raw`\section{Experiments}

Describe datasets, baselines, metrics, implementation setup, and the evidence supporting the main claims.
`
      },
      {
        path: "sections/04_conclusion.tex",
        content: String.raw`\section{Conclusion}

Summarize the contribution, key findings, limitations, and future work without introducing new major claims.
`
      }
    ]
  },
  {
    id: "conference-paper",
    name: "Conference Paper",
    description: "Two-column conference skeleton with contribution, method, experiment, and limitation sections.",
    category: "conference",
    mainFile: "main.tex",
    defaultProjectName: "ScholarTeX Conference Paper",
    tags: ["conference", "two-column", "review"],
    supportsBibliography: true,
    evidenceFolder: true,
    directories: ["figures", "tables"],
    files: [
      {
        path: "main.tex",
        content: String.raw`\documentclass[twocolumn]{article}
\usepackage[utf8]{inputenc}
\usepackage{graphicx}
\usepackage{hyperref}

\title{Conference Paper Title}
\author{Author Name}
\date{}

\begin{document}

\maketitle

\begin{abstract}
Summarize the problem, approach, main result, and contribution in one concise paragraph.
\end{abstract}

\input{sections/01_introduction}
\input{sections/02_related_work}
\input{sections/03_method}
\input{sections/04_experiments}
\input{sections/05_limitations}
\input{sections/06_conclusion}

\bibliographystyle{plain}
\bibliography{references}

\end{document}
`
      },
      {
        path: "evidence/README.md",
        content: String.raw`# Conference Evidence

Keep experiment settings, ablations, reviewer-risk notes, raw metrics, and dataset details here.
`
      },
      {
        path: "references.bib",
        content: String.raw`@inproceedings{example2026,
  title = {Example Conference Paper},
  author = {Researcher, Ada},
  booktitle = {Proceedings of a Careful Conference},
  year = {2026}
}
`
      },
      {
        path: "sections/01_introduction.tex",
        content: String.raw`\section{Introduction}

State the research gap, why it matters, and the paper's contributions.
`
      },
      {
        path: "sections/02_related_work.tex",
        content: String.raw`\section{Related Work}

Position the work against the closest baselines and explain the unresolved gap.
`
      },
      {
        path: "sections/03_method.tex",
        content: String.raw`\section{Method}

Define the method, notation, assumptions, and implementation choices needed for reproduction.
`
      },
      {
        path: "sections/04_experiments.tex",
        content: String.raw`\section{Experiments}

Report datasets, metrics, baselines, main results, and ablations tied to the paper's claims.
`
      },
      {
        path: "sections/05_limitations.tex",
        content: String.raw`\section{Limitations}

Describe known constraints, failure modes, and boundaries of the evidence.
`
      },
      {
        path: "sections/06_conclusion.tex",
        content: String.raw`\section{Conclusion}

Summarize the result and clarify the main takeaway for the target venue.
`
      }
    ]
  },
  {
    id: "journal-article",
    name: "Journal Article",
    description: "Single-column journal skeleton with contribution, related work, method, results, and discussion sections.",
    category: "journal",
    mainFile: "main.tex",
    defaultProjectName: "ScholarTeX Journal Article",
    tags: ["journal", "article", "review"],
    supportsBibliography: true,
    evidenceFolder: true,
    directories: ["figures", "tables"],
    files: [
      {
        path: "main.tex",
        content: String.raw`\documentclass{article}
\usepackage[utf8]{inputenc}
\usepackage{graphicx}
\usepackage{hyperref}

\title{Journal Article Title}
\author{Author Name}
\date{\today}

\begin{document}

\maketitle

\begin{abstract}
Summarize the research problem, method, evidence, contribution, and implications for the journal audience.
\end{abstract}

\input{sections/01_introduction}
\input{sections/02_related_work}
\input{sections/03_method}
\input{sections/04_results}
\input{sections/05_discussion}
\input{sections/06_conclusion}

\bibliographystyle{plain}
\bibliography{references}

\end{document}
`
      },
      {
        path: "evidence/README.md",
        content: String.raw`# Journal Evidence

Keep reviewer-risk notes, extended experiment records, dataset documentation, and claim-support evidence here.
`
      },
      {
        path: "references.bib",
        content: String.raw`@article{example2026,
  title = {Example Journal Article},
  author = {Researcher, Ada},
  journal = {Journal of Careful Research},
  year = {2026}
}
`
      },
      {
        path: "sections/01_introduction.tex",
        content: String.raw`\section{Introduction}

Introduce the research problem, motivation, contribution, and article structure.
`
      },
      {
        path: "sections/02_related_work.tex",
        content: String.raw`\section{Related Work}

Position the article in the literature and clarify the unresolved gap.
`
      },
      {
        path: "sections/03_method.tex",
        content: String.raw`\section{Method}

Describe the method, assumptions, data, and implementation details needed for replication.
`
      },
      {
        path: "sections/04_results.tex",
        content: String.raw`\section{Results}

Present results with enough detail to support the article's main claims.
`
      },
      {
        path: "sections/05_discussion.tex",
        content: String.raw`\section{Discussion}

Interpret findings, compare against prior work, and discuss limitations.
`
      },
      {
        path: "sections/06_conclusion.tex",
        content: String.raw`\section{Conclusion}

Summarize the contribution, implications, limitations, and future work.
`
      }
    ]
  },
  {
    id: "thesis",
    name: "Thesis Skeleton",
    description: "Chapter-based thesis draft with front matter, bibliography, appendix, and supervisor notes.",
    category: "thesis",
    mainFile: "main.tex",
    defaultProjectName: "ScholarTeX Thesis",
    tags: ["thesis", "chapters", "long-form"],
    supportsBibliography: true,
    evidenceFolder: true,
    directories: ["figures", "appendices"],
    files: [
      {
        path: "main.tex",
        content: String.raw`\documentclass[12pt]{report}
\usepackage[utf8]{inputenc}
\usepackage{graphicx}
\usepackage{hyperref}

\title{Thesis Title}
\author{Author Name}
\date{\today}

\begin{document}

\maketitle

\begin{abstract}
Summarize the research problem, thesis claim, methods, and principal findings.
\end{abstract}

\tableofcontents

\input{chapters/01_introduction}
\input{chapters/02_background}
\input{chapters/03_methodology}
\input{chapters/04_results}
\input{chapters/05_discussion}
\input{chapters/06_conclusion}

\bibliographystyle{plain}
\bibliography{references}

\appendix
\input{appendices/a_additional_material}

\end{document}
`
      },
      {
        path: "evidence/README.md",
        content: String.raw`# Thesis Evidence

Store supervisor notes, experiment logs, dataset documentation, chapter plans, and revision records here.
`
      },
      {
        path: "references.bib",
        content: String.raw`@book{example2026,
  title = {Example Thesis Reference},
  author = {Researcher, Ada},
  publisher = {Careful Press},
  year = {2026}
}
`
      },
      {
        path: "chapters/01_introduction.tex",
        content: String.raw`\chapter{Introduction}

Introduce the topic, motivation, research questions, thesis claim, and chapter structure.
`
      },
      {
        path: "chapters/02_background.tex",
        content: String.raw`\chapter{Background}

Explain the technical and scholarly background needed to understand the contribution.
`
      },
      {
        path: "chapters/03_methodology.tex",
        content: String.raw`\chapter{Methodology}

Describe the research design, assumptions, implementation, data, and evaluation method.
`
      },
      {
        path: "chapters/04_results.tex",
        content: String.raw`\chapter{Results}

Present the core findings with enough detail for supervisor review and replication.
`
      },
      {
        path: "chapters/05_discussion.tex",
        content: String.raw`\chapter{Discussion}

Interpret the findings, connect them to the research questions, and state limitations.
`
      },
      {
        path: "chapters/06_conclusion.tex",
        content: String.raw`\chapter{Conclusion}

Summarize the thesis contribution, implications, limitations, and future work.
`
      },
      {
        path: "appendices/a_additional_material.tex",
        content: String.raw`\chapter{Additional Material}

Add supplementary proofs, extended tables, configuration details, or extra results.
`
      }
    ]
  }
];

function officialTemplateFreshness(retrievedAt: string, now = new Date()): {
  ageDays: number;
  freshness: TemplateSourceFreshness;
} {
  const retrievedDate = new Date(`${retrievedAt}T00:00:00.000Z`);

  if (Number.isNaN(retrievedDate.getTime())) {
    return {
      ageDays: 0,
      freshness: "unknown"
    };
  }

  const ageDays = Math.max(0, Math.floor((now.getTime() - retrievedDate.getTime()) / 86_400_000));

  return {
    ageDays,
    freshness: ageDays <= 90 ? "fresh" : ageDays <= 180 ? "aging" : "stale"
  };
}

function inferredReviewerProfileForTemplate(template: ProjectTemplate): ReviewerProfileId {
  const haystack = [template.id, template.name, template.venueAcronym, template.venueTitle, ...template.tags]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLowerCase();

  if (/\b(cvpr|iccv|eccv|computer vision)\b/u.test(haystack)) {
    return "cvpr";
  }

  if (/\b(neurips|nips|icml|iclr|learning representations|machine learning)\b/u.test(haystack)) {
    return "neurips-icml";
  }

  if (/\b(acl|emnlp|naacl|eacl|coling|computational linguistics|natural language)\b/u.test(haystack)) {
    return "acl";
  }

  if (/\b(cikm|sigir|kdd|www|web conference|pakdd|recsys|wsdm|icdm|data mining|knowledge management|information retrieval)\b/u.test(haystack)) {
    return "cikm-sigir-kdd";
  }

  if (/\bieee\b/u.test(haystack)) {
    return "ieee-journal";
  }

  if (/\b(acm|sigchi|siggraph|sigmod|sigplan|sigops|acmart)\b/u.test(haystack)) {
    return template.category === "journal" ? "acm-journal" : "cikm-sigir-kdd";
  }

  if (/\b(springer|lncs|nature|bmc)\b/u.test(haystack)) {
    return "springer";
  }

  if (template.category === "thesis") {
    return "thesis";
  }

  if (template.category === "journal") {
    return "generic-academic-paper";
  }

  return "generic-academic-paper";
}

function defaultSettings(
  projectName: string,
  mainFile = "main.tex",
  templateId?: ProjectTemplateId,
  reviewProfile: ReviewerProfileId = "generic-academic-paper"
): ProjectSettings {
  return {
    projectName,
    mainFile,
    templateId,
    compiler: "latexmk",
    engine: "pdflatex",
    bibEngine: "bibtex",
    reviewProfile,
    aiProvider: "ollama",
    model: "llama3.1",
    reviewMode: "checkpoint",
    autoReview: true,
    gitEnabled: false
  };
}

function stableProjectId(rootPath: string): string {
  return createHash("sha256").update(resolve(rootPath)).digest("hex").slice(0, 16);
}

function contentHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

function sanitizeProjectName(projectName: string): string {
  const trimmed = projectName.trim();

  if (!trimmed) {
    throw new Error("Project name is required.");
  }

  if (trimmed.includes("/") || trimmed.includes("\\") || trimmed === "." || trimmed === "..") {
    throw new Error("Project name must not contain path separators.");
  }

  return trimmed;
}

function sanitizeImportedProjectName(value: string): string {
  const name = value
    .replace(/\.[^.]+$/u, "")
    .replace(/[/:\\]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();

  return sanitizeProjectName(name || "Imported LaTeX Template");
}

function userTemplateIdForName(name: string): ProjectTemplateId {
  const slug = safeTag(name).slice(0, 80) || "template";
  const suffix = createHash("sha256").update(`${name}:${Date.now()}:${randomUUID()}`).digest("hex").slice(0, 8);
  return `user-${slug}-${suffix}`;
}

function assertGitHubName(value: string, label: string): void {
  if (!/^[a-z0-9][a-z0-9._-]{0,99}$/iu.test(value) || value.includes("..")) {
    throw new Error(`GitHub ${label} is not supported.`);
  }
}

function parseGitHubTemplateUrl(input: string): ParsedGitHubTemplateUrl {
  let url: URL;

  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Enter a valid GitHub repository URL.");
  }

  if (url.protocol !== "https:" || (url.hostname !== "github.com" && url.hostname !== "www.github.com")) {
    throw new Error("Only public https://github.com repository URLs are supported.");
  }

  const segments = url.pathname.split("/").filter(Boolean);
  const owner = segments[0];
  const repo = segments[1]?.replace(/\.git$/iu, "");

  if (!owner || !repo) {
    throw new Error("GitHub URL must include an owner and repository.");
  }

  assertGitHubName(owner, "owner");
  assertGitHubName(repo, "repository");

  let ref: string | undefined;
  if (segments.length > 2) {
    if (segments[2] !== "tree" || !segments[3] || segments.length > 4) {
      throw new Error("GitHub URL must point to a repository or a single branch tree.");
    }

    ref = decodeURIComponent(segments[3]);
    assertGitHubName(ref, "branch");
  }

  return {
    owner,
    repo,
    ...(ref ? { ref } : {}),
    sourceUrl: `https://github.com/${owner}/${repo}${ref ? `/tree/${ref}` : ""}`
  };
}

function toRelativeProjectPath(rootPath: string, absolutePath: string): string {
  return relative(rootPath, absolutePath).split(sep).join("/");
}

function isIgnoredProjectPath(relativePath: string): boolean {
  return OFFICIAL_TEMPLATE_SOURCE_PATH_PATTERN.test(relativePath);
}

function normalizeProjectEntryPath(filePath: string): string {
  const normalized = filePath.trim().replace(/\/+/gu, "/").replace(/\/$/u, "");

  if (!normalized) {
    throw new Error("Project entry path is required.");
  }

  assertSafeRelativePath(normalized);

  const segments = normalized.split("/");
  if (segments.some((segment) => !segment || segment === "." || IGNORED_TREE_NAMES.has(segment))) {
    throw new Error("Project entry path uses a reserved name.");
  }

  if (isIgnoredProjectPath(normalized)) {
    throw new Error("Official template source folders are managed by ScholarTeX.");
  }

  return normalized;
}

function assertSafeRelativePath(filePath: string): void {
  if (filePath.includes("\0")) {
    throw new Error("File path contains invalid characters.");
  }

  if (filePath.startsWith("/") || filePath.startsWith("\\") || filePath.includes("..")) {
    throw new Error("File path must stay inside the project.");
  }
}

function assertImportableArchivePath(filePath: string): void {
  assertSafeRelativePath(filePath);

  const segments = filePath.split("/");
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment === "__MACOSX" ||
        segment.startsWith("._") ||
        IGNORED_TREE_NAMES.has(segment)
    )
  ) {
    throw new Error(`Template archive contains a reserved path: ${filePath}`);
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

function coreTemplateId(venue: CoreIcore2026Venue): ProjectTemplateId {
  return `${CORE_TEMPLATE_PREFIX}${venue.id}`;
}

function safeFolderName(value: string): string {
  return (
    value
      .replace(/[/:\\]/gu, "-")
      .replace(/\s+/gu, " ")
      .trim()
      .slice(0, 80) || "CORE Venue"
  );
}

function safeTag(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "");
}

function escapeLatexText(value: string): string {
  return value.replace(/[\\{}$&%#_^~]/gu, (match) => {
    const escapes: Record<string, string> = {
      "\\": "\\textbackslash{}",
      "{": "\\{",
      "}": "\\}",
      "$": "\\$",
      "&": "\\&",
      "%": "\\%",
      "#": "\\#",
      "_": "\\_",
      "^": "\\textasciicircum{}",
      "~": "\\textasciitilde{}"
    };

    return escapes[match] ?? match;
  });
}

function isJournalPublishedVenue(venue: CoreIcore2026Venue): boolean {
  return /journal published/iu.test(venue.rank);
}

function venueForCodes(venue: CoreIcore2026Venue): string[] {
  return [venue.primaryFor, venue.secondaryFor, venue.tertiaryFor].filter((code): code is string => Boolean(code));
}

function createVenueEvidenceFile(venue: CoreIcore2026Venue): TemplateFile {
  const forCodes = venueForCodes(venue).join(", ") || "not listed";
  const officialTemplateSource = findOfficialTemplateSourceForTemplate({
    id: coreTemplateId(venue),
    name: `${venue.acronym}: ${venue.title}`,
    venueAcronym: venue.acronym,
    venueId: venue.id,
    venueTitle: venue.title
  });
  const offlineCachePath = officialTemplateSource?.downloadUrl
    ? officialTemplateCacheRelativePath(officialTemplateSource)
    : "not cacheable from a direct public download URL";
  const projectPackagePath = officialTemplateSource?.downloadUrl
    ? officialTemplateProjectPackagePath(officialTemplateSource)
    : "not available as a direct package";
  const officialTemplateContext = officialTemplateSource
    ? `Official template source: ${officialTemplateSource.name}
Official template status: ${officialTemplateSource.status}
Official template page: ${officialTemplateSource.officialPageUrl}
Official template download: ${officialTemplateSource.downloadUrl ?? "source page only"}
Official template license: ${officialTemplateSource.licenseLabel}
Offline cache path: ${offlineCachePath}
Project package path: ${projectPackagePath}
`
    : `Official template source: not verified yet
Official template status: pending source research
`;

  return {
    path: "evidence/venue.md",
    content: `# ${venue.acronym}: ${venue.title}

Source: ${venue.source}
CORE venue ID: ${venue.id}
Rank: ${venue.rank}
DBLP listed: ${venue.dblpListed ? "yes" : "no"}
Field of Research codes: ${forCodes}
Provenance: ${CORE_ICORE_2026_SOURCE_URL}

${officialTemplateContext}
Use this note as venue context for supervisor review. Replace or extend it with the venue's official author instructions before submission.
`
  };
}

function createVenueTemplateFiles(venue: CoreIcore2026Venue): TemplateFile[] {
  const escapedTitle = escapeLatexText(venue.title);
  const escapedAcronym = escapeLatexText(venue.acronym);

  if (isJournalPublishedVenue(venue)) {
    return [
      {
        path: "main.tex",
        content: String.raw`\documentclass{article}
\usepackage[utf8]{inputenc}
\usepackage{graphicx}
\usepackage{hyperref}

`.concat(`% Venue: ${escapedTitle} (${escapedAcronym})
% CORE/ICORE source: ${venue.source}
% CORE/ICORE rank: ${escapeLatexText(venue.rank)}

\\title{Article Title for ${escapedTitle}}
\\author{Author Name}
\\date{\\today}

\\begin{document}

\\maketitle

\\begin{abstract}
Summarize the research problem, method, evidence, contribution, and implications for this journal-published venue.
\\end{abstract}

\\input{sections/01_introduction}
\\input{sections/02_related_work}
\\input{sections/03_method}
\\input{sections/04_results}
\\input{sections/05_discussion}
\\input{sections/06_conclusion}

\\bibliographystyle{plain}
\\bibliography{references}

\\end{document}
`)
      },
      createVenueEvidenceFile(venue),
      {
        path: "references.bib",
        content: String.raw`@article{example2026,
  title = {Example Journal-Style Article},
  author = {Researcher, Ada},
  journal = {Venue Proceedings},
  year = {2026}
}
`
      },
      {
        path: "sections/01_introduction.tex",
        content: String.raw`\section{Introduction}

Introduce the research problem, motivation, contribution, and article structure.
`
      },
      {
        path: "sections/02_related_work.tex",
        content: String.raw`\section{Related Work}

Position the article against the closest literature and clarify the unresolved gap.
`
      },
      {
        path: "sections/03_method.tex",
        content: String.raw`\section{Method}

Describe the method, assumptions, data, and implementation details needed for replication.
`
      },
      {
        path: "sections/04_results.tex",
        content: String.raw`\section{Results}

Present results with enough detail to support the article's main claims.
`
      },
      {
        path: "sections/05_discussion.tex",
        content: String.raw`\section{Discussion}

Interpret findings, compare against prior work, and discuss limitations.
`
      },
      {
        path: "sections/06_conclusion.tex",
        content: String.raw`\section{Conclusion}

Summarize the contribution, implications, limitations, and future work.
`
      }
    ];
  }

  return [
    {
      path: "main.tex",
      content: String.raw`\documentclass[twocolumn]{article}
\usepackage[utf8]{inputenc}
\usepackage{graphicx}
\usepackage{hyperref}

`.concat(`% Venue: ${escapedTitle} (${escapedAcronym})
% CORE/ICORE source: ${venue.source}
% CORE/ICORE rank: ${escapeLatexText(venue.rank)}

\\title{Paper Title for ${escapedTitle}}
\\author{Author Name}
\\date{}

\\begin{document}

\\maketitle

\\begin{abstract}
Summarize the problem, approach, main result, and contribution for this venue.
\\end{abstract}

\\input{sections/01_introduction}
\\input{sections/02_related_work}
\\input{sections/03_method}
\\input{sections/04_experiments}
\\input{sections/05_limitations}
\\input{sections/06_conclusion}

\\bibliographystyle{plain}
\\bibliography{references}

\\end{document}
`)
    },
    createVenueEvidenceFile(venue),
    {
      path: "references.bib",
      content: String.raw`@inproceedings{example2026,
  title = {Example Conference Paper},
  author = {Researcher, Ada},
  booktitle = {Proceedings of the Target Venue},
  year = {2026}
}
`
    },
    {
      path: "sections/01_introduction.tex",
      content: String.raw`\section{Introduction}

State the research gap, why it matters, and the paper's contributions.
`
    },
    {
      path: "sections/02_related_work.tex",
      content: String.raw`\section{Related Work}

Position the work against the closest baselines and explain the unresolved gap.
`
    },
    {
      path: "sections/03_method.tex",
      content: String.raw`\section{Method}

Define the method, notation, assumptions, and implementation choices needed for reproduction.
`
    },
    {
      path: "sections/04_experiments.tex",
      content: String.raw`\section{Experiments}

Report datasets, metrics, baselines, main results, and ablations tied to the paper's claims.
`
    },
    {
      path: "sections/05_limitations.tex",
      content: String.raw`\section{Limitations}

Describe known constraints, failure modes, and boundaries of the evidence.
`
    },
    {
      path: "sections/06_conclusion.tex",
      content: String.raw`\section{Conclusion}

Summarize the result and clarify the main takeaway for the target venue.
`
    }
  ];
}

function createCoreVenueTemplate(venue: CoreIcore2026Venue): ProjectTemplate {
  const category: ProjectTemplateSummary["category"] = isJournalPublishedVenue(venue) ? "journal" : "conference";
  const baseTemplateId = category === "journal" ? "journal-article" : "conference-paper";
  const rankTag = safeTag(venue.rank);
  const forTags = venueForCodes(venue).map((code) => `for-${safeTag(code)}`);

  return {
    id: coreTemplateId(venue),
    name: `${venue.acronym}: ${venue.title}`,
    description: `${venue.source} ${venue.rank} venue template with venue metadata and evidence note.`,
    category,
    mainFile: "main.tex",
    defaultProjectName: `ScholarTeX ${safeFolderName(venue.acronym)} Paper`,
    tags: ["core", "icore2026", category, rankTag, ...forTags].filter(Boolean),
    supportsBibliography: true,
    evidenceFolder: true,
    directories: ["figures", "tables"],
    files: createVenueTemplateFiles(venue),
    baseTemplateId,
    provenanceUrl: CORE_ICORE_2026_SOURCE_URL,
    rank: venue.rank,
    venueAcronym: venue.acronym,
    venueId: venue.id,
    venueTitle: venue.title
  };
}

function validateProjectTemplate(template: ProjectTemplate): void {
  const seenFilePaths = new Set<string>();

  if (!template.files.some((file) => file.path === template.mainFile)) {
    throw new Error(`Template ${template.id} is missing its main file.`);
  }

  for (const directory of template.directories) {
    assertSafeRelativePath(directory);
  }

  for (const file of template.files) {
    assertSafeRelativePath(file.path);

    if (file.path.endsWith("/")) {
      throw new Error(`Template ${template.id} contains an invalid file path.`);
    }

    if (seenFilePaths.has(file.path)) {
      throw new Error(`Template ${template.id} contains duplicate file path ${file.path}.`);
    }

    if (file.content.trim().length === 0) {
      throw new Error(`Template ${template.id} contains an empty file: ${file.path}.`);
    }

    seenFilePaths.add(file.path);
  }

  const mainFile = template.files.find((file) => file.path === template.mainFile);
  if (!mainFile || !/\\documentclass(?:\[[^\]]*])?{[^}]+}/.test(mainFile.content)) {
    throw new Error(`Template ${template.id} main file must declare a document class.`);
  }
}

function configuredUserTemplateRoot(): string {
  return process.env.SCHOLARTEX_USER_TEMPLATE_DIR
    ? resolve(process.env.SCHOLARTEX_USER_TEMPLATE_DIR)
    : resolve(process.cwd(), "user-templates");
}

function userTemplateDirectory(templateId: ProjectTemplateId): string {
  return join(configuredUserTemplateRoot(), templateId);
}

function readUserTemplate(templateId: ProjectTemplateId): ProjectTemplate | null {
  const directory = userTemplateDirectory(templateId);
  const manifestPath = join(directory, USER_TEMPLATE_MANIFEST);

  if (!existsSync(manifestPath)) {
    return null;
  }

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as UserTemplateManifest;
  if (manifest.id !== templateId) {
    throw new Error("User template manifest id does not match its template directory.");
  }

  const files = manifest.files.map((filePath) => {
    assertSafeRelativePath(filePath);

    return {
      path: filePath,
      content: readFileSync(join(directory, USER_TEMPLATE_FILES_DIR, filePath), "utf8")
    };
  });
  const template: ProjectTemplate = {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    category: manifest.category,
    mainFile: manifest.mainFile,
    defaultProjectName: manifest.defaultProjectName,
    tags: manifest.tags,
    supportsBibliography: manifest.supportsBibliography,
    evidenceFolder: manifest.evidenceFolder,
    directories: [],
    files,
    provenanceUrl: pathToFileURL(manifest.sourceProjectPath).toString()
  };

  validateProjectTemplate(template);
  return template;
}

function listUserProjectTemplates(): ProjectTemplate[] {
  const root = configuredUserTemplateRoot();
  if (!existsSync(root)) {
    return [];
  }

  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      try {
        const template = readUserTemplate(entry.name);
        return template ? [template] : [];
      } catch {
        return [];
      }
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

function getProjectTemplate(templateId: ProjectTemplateId = DEFAULT_TEMPLATE_ID): ProjectTemplate {
  const template = PROJECT_TEMPLATES.find((candidate) => candidate.id === templateId);

  if (template) {
    validateProjectTemplate(template);
    return template;
  }

  const venue = CORE_ICORE_2026_VENUES.find((candidate) => coreTemplateId(candidate) === templateId);
  if (venue) {
    const venueTemplate = createCoreVenueTemplate(venue);
    validateProjectTemplate(venueTemplate);
    return venueTemplate;
  }

  if (templateId.startsWith("user-")) {
    const userTemplate = readUserTemplate(templateId);
    if (userTemplate) {
      return userTemplate;
    }
  }

  throw new Error(`Unknown project template: ${templateId}`);
}

function summarizeProjectTemplate(template: ProjectTemplate): ProjectTemplateSummary {
  const mainFile = template.files.find((file) => file.path === template.mainFile);
  const summary: ProjectTemplateSummary = {
    id: template.id,
    name: template.name,
    description: template.description,
    category: template.category,
    mainFile: template.mainFile,
    ...(mainFile ? { previewSource: mainFile.content.slice(0, MAX_TEMPLATE_PREVIEW_SOURCE_CHARS) } : {}),
    fileCount: template.files.length,
    tags: template.tags,
    supportsBibliography: template.supportsBibliography,
    evidenceFolder: template.evidenceFolder
  };

  if (template.baseTemplateId) {
    summary.baseTemplateId = template.baseTemplateId;
  }

  if (template.provenanceUrl) {
    summary.provenanceUrl = template.provenanceUrl;
  }

  if (template.rank) {
    summary.rank = template.rank;
  }

  if (template.venueAcronym) {
    summary.venueAcronym = template.venueAcronym;
  }

  if (template.venueId) {
    summary.venueId = template.venueId;
  }

  if (template.venueTitle) {
    summary.venueTitle = template.venueTitle;
  }

  const officialTemplateSource = findOfficialTemplateSourceForTemplate(summary);
  if (officialTemplateSource) {
    summary.officialTemplateSourceId = officialTemplateSource.id;
    summary.officialTemplateName = officialTemplateSource.name;
    summary.officialTemplateStatus = officialTemplateSource.status;
    summary.officialTemplateUrl = officialTemplateSource.officialPageUrl;
    summary.officialTemplateRetrievedAt = officialTemplateSource.retrievedAt;
    const freshness = officialTemplateFreshness(officialTemplateSource.retrievedAt);
    summary.officialTemplateAgeDays = freshness.ageDays;
    summary.officialTemplateFreshness = freshness.freshness;
    summary.officialTemplateLicense = officialTemplateSource.licenseLabel;
    summary.officialTemplateRedistribution = officialTemplateSource.redistribution;
    summary.officialTemplateCacheable = Boolean(officialTemplateSource.downloadUrl);

    if (officialTemplateSource.downloadUrl) {
      summary.officialTemplateDownloadUrl = officialTemplateSource.downloadUrl;
      summary.officialTemplateCachePath = officialTemplateCacheRelativePath(officialTemplateSource);
    }
  }

  return summary;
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

async function copyFileAtomically(sourcePath: string, targetPath: string): Promise<void> {
  await mkdir(dirname(targetPath), { recursive: true });
  const temporaryPath = `${targetPath}.tmp-${process.pid}-${Date.now()}-${randomUUID()}`;

  try {
    await copyFile(sourcePath, temporaryPath);
    await rename(temporaryPath, targetPath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

async function writeBinaryFileAtomically(filePath: string, content: Uint8Array): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${randomUUID()}`;

  try {
    await writeFile(temporaryPath, content);
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

function isUnsafeZipEntryPath(path: string): boolean {
  return (
    path.startsWith("/") ||
    /^[a-z]:[/\\]/iu.test(path) ||
    path.split(/[\\/]+/u).some((part) => part === "..")
  );
}

function normalizeZipEntryPath(path: string): string {
  return path.replace(/\\/gu, "/").replace(/^\/+/u, "").replace(/\/+$/u, "");
}

function commonArchiveRootPrefix(paths: string[]): string | null {
  const firstSegments = paths.map((path) => path.split("/")[0]).filter(Boolean);
  const [firstSegment] = firstSegments;

  if (!firstSegment || firstSegments.some((segment) => segment !== firstSegment)) {
    return null;
  }

  if (paths.some((path) => !path.includes("/"))) {
    return null;
  }

  return `${firstSegment}/`;
}

function stripArchiveRootPrefix(path: string, rootPrefix: string | null): string {
  return rootPrefix && path.startsWith(rootPrefix) ? path.slice(rootPrefix.length) : path;
}

async function extractOfficialTemplatePackage(packagePath: string, extractionRoot: string): Promise<{
  extractedBytes: number;
  extractedFiles: number;
}> {
  const archive = await readFile(packagePath);
  const entries = unzipSync(archive);
  let extractedBytes = 0;
  let extractedFiles = 0;

  await rm(extractionRoot, { recursive: true, force: true });
  await mkdir(extractionRoot, { recursive: true });

  for (const [entryPath, content] of Object.entries(entries)) {
    if (!content || entryPath.endsWith("/")) {
      continue;
    }

    if (isUnsafeZipEntryPath(entryPath)) {
      throw new Error(`Official template package contains an unsafe path: ${entryPath}`);
    }

    extractedFiles += 1;
    extractedBytes += content.byteLength;

    if (extractedFiles > MAX_OFFICIAL_TEMPLATE_EXTRACTED_FILES) {
      throw new Error("Official template package contains too many files to extract safely.");
    }

    if (extractedBytes > MAX_OFFICIAL_TEMPLATE_EXTRACTED_BYTES) {
      throw new Error("Official template package is too large to extract safely.");
    }

    await writeBinaryFileAtomically(resolveInsideProject(extractionRoot, entryPath), content);
  }

  return {
    extractedBytes,
    extractedFiles
  };
}

async function extractCustomTemplateArchive(
  archivePath: string,
  targetRoot: string
): Promise<{ extractedBytes: number; extractedFiles: number }> {
  const archiveStat = await stat(archivePath);
  if (!archiveStat.isFile()) {
    throw new Error("Template archive must be a ZIP file.");
  }

  if (archiveStat.size > MAX_CUSTOM_TEMPLATE_ARCHIVE_BYTES) {
    throw new Error("Template archive is too large to import safely.");
  }

  const archive = await readFile(archivePath);
  const entries = unzipSync(archive);
  const fileEntries = Object.entries(entries)
    .map(([entryPath, content]) => ({
      rawEntryPath: entryPath,
      entryPath: normalizeZipEntryPath(entryPath),
      content
    }))
    .filter(({ entryPath, content }) => entryPath && content && !entryPath.endsWith("/"));
  const rootPrefix = commonArchiveRootPrefix(fileEntries.map(({ entryPath }) => entryPath));
  let extractedBytes = 0;
  let extractedFiles = 0;

  if (fileEntries.length === 0) {
    throw new Error("Template archive does not contain any files.");
  }

  await mkdir(targetRoot, { recursive: true });

  for (const { rawEntryPath, entryPath, content } of fileEntries) {
    if (isUnsafeZipEntryPath(rawEntryPath)) {
      throw new Error(`Template archive contains an unsafe path: ${rawEntryPath}`);
    }

    const relativePath = stripArchiveRootPrefix(entryPath, rootPrefix);
    assertImportableArchivePath(relativePath);

    extractedFiles += 1;
    extractedBytes += content.byteLength;

    if (extractedFiles > MAX_CUSTOM_TEMPLATE_EXTRACTED_FILES) {
      throw new Error("Template archive contains too many files to import safely.");
    }

    if (extractedBytes > MAX_CUSTOM_TEMPLATE_EXTRACTED_BYTES) {
      throw new Error("Template archive is too large to import safely.");
    }

    await writeBinaryFileAtomically(resolveInsideProject(targetRoot, relativePath), content);
  }

  return {
    extractedBytes,
    extractedFiles
  };
}

async function resolveGitHubTemplateRef(parsed: ParsedGitHubTemplateUrl): Promise<string> {
  if (parsed.ref) {
    return parsed.ref;
  }

  const metadataUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
  const response = await fetch(metadataUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "ScholarTeX GitHub template import/0.1"
    },
    redirect: "follow"
  });

  if (!response.ok) {
    throw new Error(`GitHub repository metadata request failed with HTTP ${response.status}.`);
  }

  const metadata = (await response.json()) as { default_branch?: unknown };
  if (typeof metadata.default_branch !== "string" || !metadata.default_branch.trim()) {
    throw new Error("GitHub repository metadata did not include a default branch.");
  }

  assertGitHubName(metadata.default_branch, "default branch");
  return metadata.default_branch;
}

async function downloadGitHubTemplateArchive(parsed: ParsedGitHubTemplateUrl, ref: string, archivePath: string): Promise<{
  bytes: number;
  downloadUrl: string;
}> {
  const downloadUrl = `https://codeload.github.com/${parsed.owner}/${parsed.repo}/zip/refs/heads/${encodeURIComponent(ref)}`;
  const response = await fetch(downloadUrl, {
    headers: {
      "User-Agent": "ScholarTeX GitHub template import/0.1"
    },
    redirect: "follow"
  });

  if (!response.ok) {
    throw new Error(`GitHub template archive download failed with HTTP ${response.status}.`);
  }

  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (contentLength > MAX_GITHUB_TEMPLATE_DOWNLOAD_BYTES) {
    throw new Error("GitHub template archive is too large to import safely.");
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_GITHUB_TEMPLATE_DOWNLOAD_BYTES) {
    throw new Error("GitHub template archive is too large to import safely.");
  }

  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error("GitHub did not return a ZIP template archive.");
  }

  await writeBinaryFileAtomically(archivePath, bytes);

  return {
    bytes: bytes.length,
    downloadUrl
  };
}

function officialTemplateSourceForTemplate(template: ProjectTemplate) {
  return findOfficialTemplateSourceForTemplate({
    id: template.id,
    name: template.name,
    venueAcronym: template.venueAcronym,
    venueId: template.venueId,
    venueTitle: template.venueTitle
  });
}

function officialTemplateProjectNote(
  source: ReturnType<typeof officialTemplateSourceForTemplate>,
  cacheEntry: OfficialTemplateCacheEntry | null,
  copied: boolean,
  extraction: { extractedBytes: number; extractedFiles: number } | null
): string {
  if (!source) {
    return "";
  }

  const projectPackagePath = source.downloadUrl ? officialTemplateProjectPackagePath(source) : "not available";
  const cachePath = source.downloadUrl ? officialTemplateCachePath(source) : "not cacheable";
  let packageStatus = "No direct public package URL is available for this official source.";

  if (copied) {
    packageStatus = "The official package was copied into this project for offline use.";
  } else if (cacheEntry?.status === "stale") {
    packageStatus =
      "The official package was not copied because the local cache failed SHA-256 verification. Refresh the template cache before using it offline.";
  } else if (cacheEntry?.status === "missing") {
    packageStatus = "The official package was not present in the local cache when this project was created.";
  }

  const extractionStatus = extraction
    ? `Extracted files: ${extraction.extractedFiles}
Extracted bytes: ${extraction.extractedBytes}
Extracted path: official-templates/${source.id}/source`
    : "Extracted path: not available";

  return `# Official Template Source

Source: ${source.name}
Publisher: ${source.publisher}
Status: ${source.status}
Version: ${source.versionLabel ?? "not specified"}
Official page: ${source.officialPageUrl}
Download URL: ${source.downloadUrl ?? "source page only"}
License: ${source.licenseLabel}
Redistribution: ${source.redistribution}
Cache path: ${cachePath}
Project package path: ${projectPackagePath}
${extractionStatus}

${packageStatus}

Use the generated ScholarTeX starter files for drafting, and consult the official source before submission.
`;
}

async function copyOfficialTemplatePackage(rootPath: string, template: ProjectTemplate): Promise<void> {
  const source = officialTemplateSourceForTemplate(template);
  if (!source) {
    return;
  }

  const notePath = resolveInsideProject(rootPath, `official-templates/${source.id}/README.md`);
  const sourcePath = source.downloadUrl ? officialTemplateCachePath(source) : null;
  const targetPath = source.downloadUrl ? resolveInsideProject(rootPath, officialTemplateProjectPackagePath(source)) : null;
  const cacheEntry = source.downloadUrl ? await officialTemplateCacheEntry(source) : null;
  const copied = Boolean(sourcePath && targetPath && cacheEntry?.status === "cached");

  if (copied && sourcePath && targetPath) {
    await copyFileAtomically(sourcePath, targetPath);
  }

  const extraction = copied && targetPath
    ? await extractOfficialTemplatePackage(targetPath, resolveInsideProject(rootPath, `official-templates/${source.id}/source`))
    : null;

  await writeTextFileAtomically(notePath, officialTemplateProjectNote(source, cacheEntry, copied, extraction));
}

async function readProjectSettings(rootPath: string): Promise<ProjectSettings | null> {
  const settingsPath = join(rootPath, INTERNAL_DIR, SETTINGS_FILE);

  if (!(await exists(settingsPath))) {
    return null;
  }

  const rawSettings = await readFile(settingsPath, "utf8");
  return JSON.parse(rawSettings) as ProjectSettings;
}

async function writeProjectSettings(rootPath: string, settings: ProjectSettings): Promise<void> {
  await writeTextFileAtomically(
    join(rootPath, INTERNAL_DIR, SETTINGS_FILE),
    `${JSON.stringify(settings, null, 2)}\n`
  );
}

async function findMainFile(rootPath: string): Promise<string> {
  if (await exists(join(rootPath, "main.tex"))) {
    return "main.tex";
  }

  const candidates = await collectTexFiles(rootPath);
  for (const candidate of candidates) {
    const content = await readFile(join(rootPath, candidate), "utf8");
    if (/\\documentclass(?:\[[^\]]*])?{[^}]+}/.test(content)) {
      return candidate;
    }
  }

  return candidates[0] ?? "main.tex";
}

async function findImportedMainFile(rootPath: string): Promise<string> {
  const candidates = await collectTexFiles(rootPath);

  if (candidates.length === 0) {
    throw new Error("Template archive must contain at least one .tex file.");
  }

  for (const candidate of candidates) {
    const content = await readFile(join(rootPath, candidate), "utf8");
    if (/\\documentclass(?:\[[^\]]*])?{[^}]+}/.test(content)) {
      return candidate;
    }
  }

  throw new Error("Template archive must contain a LaTeX main file with a document class.");
}

async function collectTexFiles(rootPath: string): Promise<string[]> {
  const files: string[] = [];

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORED_TREE_NAMES.has(entry.name)) {
        continue;
      }

      const absolutePath = join(directory, entry.name);
      const relativePath = toRelativeProjectPath(rootPath, absolutePath);
      if (isIgnoredProjectPath(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        await walk(absolutePath);
      } else if (entry.isFile() && entry.name.endsWith(".tex")) {
        files.push(relativePath);
      }
    }
  }

  await walk(rootPath);
  return files.sort((left, right) => left.localeCompare(right));
}

async function collectUserTemplateSnapshotFiles(rootPath: string): Promise<TemplateFile[]> {
  const files: TemplateFile[] = [];
  let totalBytes = 0;

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORED_TREE_NAMES.has(entry.name)) {
        continue;
      }

      const absolutePath = join(directory, entry.name);
      const relativePath = toRelativeProjectPath(rootPath, absolutePath);
      if (isIgnoredProjectPath(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        await walk(absolutePath);
        continue;
      }

      if (!entry.isFile() || !TEXT_FILE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        continue;
      }

      assertSafeRelativePath(relativePath);
      const fileStat = await stat(absolutePath);
      totalBytes += fileStat.size;

      if (files.length >= MAX_USER_TEMPLATE_FILES) {
        throw new Error("Project contains too many text files to save as a template.");
      }

      if (totalBytes > MAX_USER_TEMPLATE_BYTES) {
        throw new Error("Project text files are too large to save as a template.");
      }

      if (fileStat.size > MAX_TEXT_FILE_BYTES) {
        throw new Error(`Project file is too large to save as a template: ${relativePath}`);
      }

      files.push({
        path: relativePath,
        content: await readFile(absolutePath, "utf8")
      });
    }
  }

  await walk(rootPath);
  return files.sort((left, right) => left.path.localeCompare(right.path));
}

async function buildFileTree(rootPath: string): Promise<FileTreeNode[]> {
  let nodeCount = 0;

  async function walk(directory: string): Promise<FileTreeNode[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    const visibleEntries = entries.filter((entry) => !IGNORED_TREE_NAMES.has(entry.name));
    const sortedEntries = visibleEntries.sort((left, right) => {
      if (left.isDirectory() !== right.isDirectory()) {
        return left.isDirectory() ? -1 : 1;
      }

      return left.name.localeCompare(right.name);
    });

    const nodes: FileTreeNode[] = [];

    for (const entry of sortedEntries) {
      nodeCount += 1;

      if (nodeCount > MAX_TREE_NODES) {
        throw new Error(`Project has more than ${MAX_TREE_NODES} visible files. Narrow the folder and try again.`);
      }

      const absolutePath = join(directory, entry.name);
      const relativePath = toRelativeProjectPath(rootPath, absolutePath);
      if (isIgnoredProjectPath(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        nodes.push({
          id: relativePath,
          name: entry.name,
          path: relativePath,
          kind: "directory",
          children: await walk(absolutePath)
        });
      } else if (entry.isFile()) {
        nodes.push({
          id: relativePath,
          name: entry.name,
          path: relativePath,
          kind: "file"
        });
      }
    }

    return nodes;
  }

  return walk(rootPath);
}

async function ensureDirectory(path: string): Promise<void> {
  const directoryStat = await stat(path);

  if (!directoryStat.isDirectory()) {
    throw new Error("Project path must be a directory.");
  }
}

export async function createProjectFromTemplate(input: CreateProjectInput): Promise<ProjectWorkspace> {
  const projectName = sanitizeProjectName(input.projectName);
  const template = getProjectTemplate(input.templateId);
  const rootPath = resolve(input.parentDirectory, projectName);

  if (await exists(rootPath)) {
    throw new Error(`Project already exists: ${rootPath}`);
  }

  await mkdir(rootPath, { recursive: false });

  try {
    for (const directory of template.directories) {
      await mkdir(resolveInsideProject(rootPath, directory), { recursive: true });
    }

    for (const file of template.files) {
      const targetPath = resolveInsideProject(rootPath, file.path);
      await writeTextFileAtomically(targetPath, file.content);
    }

    await copyOfficialTemplatePackage(rootPath, template);
    await writeProjectSettings(rootPath, defaultSettings(projectName, template.mainFile, template.id, inferredReviewerProfileForTemplate(template)));
    return openProject(rootPath);
  } catch (error) {
    await rm(rootPath, { recursive: true, force: true });
    throw error;
  }
}

export function listProjectTemplates(): ProjectTemplateSummary[] {
  const baseTemplates = PROJECT_TEMPLATES.map((template) => summarizeProjectTemplate(getProjectTemplate(template.id)));
  const coreTemplates = CORE_ICORE_2026_VENUES.map((venue) => summarizeProjectTemplate(createCoreVenueTemplate(venue)));
  const userTemplates = listUserProjectTemplates().map((template) => summarizeProjectTemplate(template));
  return [...baseTemplates, ...userTemplates, ...coreTemplates];
}

export async function createUniqueProjectFromTemplate(
  parentDirectory: string,
  templateId: ProjectTemplateId = DEFAULT_TEMPLATE_ID
): Promise<ProjectWorkspace> {
  const template = getProjectTemplate(templateId);
  const baseName = template.defaultProjectName;

  for (let index = 0; index < 100; index += 1) {
    const projectName = index === 0 ? baseName : `${baseName} ${index + 1}`;
    const rootPath = resolve(parentDirectory, projectName);

    if (!(await exists(rootPath))) {
      return createProjectFromTemplate({ parentDirectory, projectName, templateId });
    }
  }

  throw new Error("Could not find an available project folder name.");
}

export async function importProjectFromTemplateZip(
  parentDirectory: string,
  archivePathInput: string,
  projectNameInput?: string,
  sourceLabelInput?: string
): Promise<ProjectWorkspace> {
  const archivePath = resolve(archivePathInput);
  if (extname(archivePath).toLowerCase() !== ".zip") {
    throw new Error("Template archive must be a .zip file.");
  }

  const projectName = sanitizeProjectName(projectNameInput ?? sanitizeImportedProjectName(basename(archivePath)));
  const rootPath = resolve(parentDirectory, projectName);

  if (await exists(rootPath)) {
    throw new Error(`Project already exists: ${rootPath}`);
  }

  await mkdir(rootPath, { recursive: false });

  try {
    const extraction = await extractCustomTemplateArchive(archivePath, rootPath);
    const mainFile = await findImportedMainFile(rootPath);
    await writeProjectSettings(rootPath, defaultSettings(projectName, mainFile));
    await writeTextFileAtomically(
      resolveInsideProject(rootPath, "evidence/imported-template.md"),
      `# Imported Template

Source: ${sourceLabelInput ?? archivePath}
Source archive: ${archivePath}
Imported files: ${extraction.extractedFiles}
Imported bytes: ${extraction.extractedBytes}
Detected main file: ${mainFile}

Review the imported author instructions before submission, then add experiment notes and raw evidence files alongside the manuscript.
`
    );
    return openProject(rootPath);
  } catch (error) {
    await rm(rootPath, { recursive: true, force: true });
    throw error;
  }
}

export async function createUniqueProjectFromTemplateZip(
  parentDirectory: string,
  archivePath: string
): Promise<ProjectWorkspace> {
  const baseName = sanitizeImportedProjectName(basename(archivePath));

  for (let index = 0; index < 100; index += 1) {
    const projectName = index === 0 ? baseName : `${baseName} ${index + 1}`;
    const rootPath = resolve(parentDirectory, projectName);

    if (!(await exists(rootPath))) {
      return importProjectFromTemplateZip(parentDirectory, archivePath, projectName);
    }
  }

  throw new Error("Could not find an available imported project folder name.");
}

export async function importProjectFromGitHubTemplate(
  parentDirectory: string,
  input: ImportProjectFromGitHubInput
): Promise<ProjectWorkspace> {
  const parsed = parseGitHubTemplateUrl(input.url);
  const ref = await resolveGitHubTemplateRef(parsed);
  const temporaryArchiveRoot = await mkdtemp(join(tmpdir(), "scholartex-github-template-"));

  try {
    const archivePath = join(temporaryArchiveRoot, `${safeFolderName(parsed.repo)}.zip`);
    const download = await downloadGitHubTemplateArchive(parsed, ref, archivePath);
    const baseName = sanitizeImportedProjectName(parsed.repo);
    const sourceLabel = `GitHub repository: ${parsed.sourceUrl}
GitHub archive: ${download.downloadUrl}
GitHub ref: ${ref}
Downloaded bytes: ${download.bytes}`;

    for (let index = 0; index < 100; index += 1) {
      const projectName = index === 0 ? baseName : `${baseName} ${index + 1}`;
      const rootPath = resolve(parentDirectory, projectName);

      if (!(await exists(rootPath))) {
        return importProjectFromTemplateZip(parentDirectory, archivePath, projectName, sourceLabel);
      }
    }

    throw new Error("Could not find an available GitHub template project folder name.");
  } finally {
    await rm(temporaryArchiveRoot, { recursive: true, force: true });
  }
}

export async function saveProjectAsUserTemplate(
  input: SaveProjectAsTemplateInput
): Promise<ProjectTemplateSummary> {
  const rootPath = resolve(input.rootPath);
  await ensureDirectory(rootPath);

  const settings = await readProjectSettings(rootPath);
  const mainFile = settings?.mainFile ?? (await findMainFile(rootPath));
  const mainFilePath = resolveInsideProject(rootPath, mainFile);
  const mainFileContent = await readFile(mainFilePath, "utf8");
  if (!/\\documentclass(?:\[[^\]]*])?{[^}]+}/.test(mainFileContent)) {
    throw new Error("Project main file must declare a document class before it can be saved as a template.");
  }

  const name = sanitizeProjectName(input.name);
  const description =
    input.description?.trim() || `User-saved ScholarTeX template from ${settings?.projectName ?? basename(rootPath)}.`;
  const templateId = userTemplateIdForName(name);
  const templateRoot = userTemplateDirectory(templateId);
  const files = await collectUserTemplateSnapshotFiles(rootPath);

  if (!files.some((file) => file.path === mainFile)) {
    throw new Error("Project main file was not included in the template snapshot.");
  }

  const manifest: UserTemplateManifest = {
    id: templateId,
    name,
    description,
    category: "article",
    mainFile,
    defaultProjectName: name,
    tags: ["user", "saved-template"],
    supportsBibliography: files.some((file) => file.path.endsWith(".bib")),
    evidenceFolder: files.some((file) => file.path === "evidence/README.md" || file.path.startsWith("evidence/")),
    createdAt: new Date().toISOString(),
    sourceProjectPath: rootPath,
    files: files.map((file) => file.path)
  };

  await mkdir(join(templateRoot, USER_TEMPLATE_FILES_DIR), { recursive: true });

  try {
    for (const file of files) {
      await writeTextFileAtomically(join(templateRoot, USER_TEMPLATE_FILES_DIR, file.path), file.content);
    }

    await writeTextFileAtomically(join(templateRoot, USER_TEMPLATE_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
    const template = readUserTemplate(templateId);
    if (!template) {
      throw new Error("Saved template could not be read back from disk.");
    }

    return summarizeProjectTemplate(template);
  } catch (error) {
    await rm(templateRoot, { recursive: true, force: true });
    throw error;
  }
}

export async function openProject(rootPathInput: string): Promise<ProjectWorkspace> {
  const rootPath = resolve(rootPathInput);
  await ensureDirectory(rootPath);

  const existingSettings = await readProjectSettings(rootPath);
  const mainFile = existingSettings?.mainFile ?? (await findMainFile(rootPath));
  const projectName = existingSettings?.projectName ?? basename(rootPath);
  const settings = existingSettings ?? defaultSettings(projectName, mainFile);

  if (!existingSettings) {
    await writeProjectSettings(rootPath, settings);
  }

  return {
    id: stableProjectId(rootPath),
    name: projectName,
    rootPath,
    mainFile,
    settings,
    fileTree: await buildFileTree(rootPath)
  };
}

export async function createProjectEntry(input: CreateProjectEntryInput): Promise<ProjectWorkspace> {
  const rootPath = resolve(input.rootPath);
  await ensureDirectory(rootPath);

  const entryPath = normalizeProjectEntryPath(input.path);
  const targetPath = resolveInsideProject(rootPath, entryPath);

  if (await exists(targetPath)) {
    throw new Error(`Project entry already exists: ${entryPath}`);
  }

  if (input.kind === "directory") {
    await mkdir(targetPath, { recursive: true });
  } else {
    await mkdir(dirname(targetPath), { recursive: true });
    await writeTextFileAtomically(targetPath, "");
  }

  return openProject(rootPath);
}

export async function renameProjectEntry(input: RenameProjectEntryInput): Promise<ProjectWorkspace> {
  const rootPath = resolve(input.rootPath);
  await ensureDirectory(rootPath);

  const fromPath = normalizeProjectEntryPath(input.fromPath);
  const toPath = normalizeProjectEntryPath(input.toPath);

  if (fromPath === toPath) {
    return openProject(rootPath);
  }

  const sourcePath = resolveInsideProject(rootPath, fromPath);
  const targetPath = resolveInsideProject(rootPath, toPath);
  const settings = await readProjectSettings(rootPath);

  if (!(await exists(sourcePath))) {
    throw new Error(`Project entry does not exist: ${fromPath}`);
  }

  if (await exists(targetPath)) {
    throw new Error(`Project entry already exists: ${toPath}`);
  }

  await mkdir(dirname(targetPath), { recursive: true });
  await rename(sourcePath, targetPath);

  if (settings?.mainFile === fromPath || settings?.mainFile.startsWith(`${fromPath}/`)) {
    await writeProjectSettings(rootPath, {
      ...settings,
      mainFile: settings.mainFile === fromPath ? toPath : `${toPath}${settings.mainFile.slice(fromPath.length)}`
    });
  }

  return openProject(rootPath);
}

export async function deleteProjectEntry(input: DeleteProjectEntryInput): Promise<ProjectWorkspace> {
  const rootPath = resolve(input.rootPath);
  await ensureDirectory(rootPath);

  const entryPath = normalizeProjectEntryPath(input.path);
  const targetPath = resolveInsideProject(rootPath, entryPath);
  const settings = await readProjectSettings(rootPath);

  if (!(await exists(targetPath))) {
    throw new Error(`Project entry does not exist: ${entryPath}`);
  }

  if (settings?.mainFile === entryPath || settings?.mainFile.startsWith(`${entryPath}/`)) {
    throw new Error("The main LaTeX file cannot be deleted. Change the project main file before deleting it.");
  }

  await rm(targetPath, { recursive: true, force: false });

  return openProject(rootPath);
}

export async function readProjectFile(input: ReadProjectFileInput): Promise<ProjectFileContent> {
  const filePath = resolveInsideProject(input.rootPath, input.filePath);
  const fileStat = await stat(filePath);

  if (!fileStat.isFile()) {
    throw new Error("Selected path is not a file.");
  }

  if (fileStat.size > MAX_TEXT_FILE_BYTES) {
    throw new Error("File is too large to open in the editor.");
  }

  if (!TEXT_FILE_EXTENSIONS.has(extname(filePath).toLocaleLowerCase("en-US"))) {
    throw new Error("Only text-based project files can be opened in the editor.");
  }

  const content = await readFile(filePath, "utf8");

  return {
    rootPath: resolve(input.rootPath),
    filePath: input.filePath,
    content,
    contentHash: contentHash(content),
    savedAt: new Date().toISOString()
  };
}

export async function saveProjectFile(input: SaveProjectFileInput): Promise<ProjectFileContent> {
  const filePath = resolveInsideProject(input.rootPath, input.filePath);

  if (input.expectedContentHash) {
    const currentContent = await readFile(filePath, "utf8");
    const currentHash = contentHash(currentContent);

    if (currentHash !== input.expectedContentHash) {
      await createRecoverySnapshot({
        content: input.content,
        filePath: input.filePath,
        reason: "Unsaved editor content preserved after a stale save conflict.",
        rootPath: input.rootPath
      });
      throw new Error(
        "File changed on disk since it was opened. Reload the file before saving to avoid overwriting external changes."
      );
    }
  }

  await writeTextFileAtomically(filePath, input.content);
  return readProjectFile(input);
}
