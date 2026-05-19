import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { DocumentIndex, DocumentSection } from "../../shared/schemas/document";
import type { ReviewerProfile } from "../../shared/schemas/reviewerProfile";
import { reviewerProfileById } from "../../shared/schemas/reviewerProfile";
import type {
  AdvancedReviewCheck,
  AdvancedReviewClaimEvidence,
  AdvancedReviewEvidenceLink,
  AdvancedReviewExportInput,
  AdvancedReviewExportResult,
  AdvancedReviewInput,
  AdvancedReviewIssue,
  AdvancedReviewReport
} from "../../shared/schemas/advancedReview";
import { retrieveKnowledge } from "./knowledgeService";

const MAX_SOURCE_FILE_BYTES = 2 * 1024 * 1024;
const MAX_DOCUMENT_SOURCE_CHARS = 250_000;
const INTERNAL_DIR = ".latexai";
const REPORTS_DIR = "reports";

interface SourceFile {
  filePath: string;
  content: string;
  lines: string[];
}

interface ClaimCandidate {
  claim: string;
  filePath: string;
  line: number;
}

const CLAIM_PATTERN =
  /\b(we|this paper|our|results?|experiments?|evaluation|method|approach)\b.*\b(show|shows|demonstrate|demonstrates|improve|improves|outperform|outperforms|achieve|achieves|contribution|novel|propose|proposes|reduce|reduces|increase|increases)\b|\b(show|shows|demonstrate|demonstrates|outperform|outperforms|achieve|achieves|improve|improves)\b/u;
const GAP_PATTERN = /\b(gap|however|although|prior work|existing|limitation|challenge|unresolved|open problem)\b/iu;
const EXPERIMENT_PATTERN = /\b(experiment|evaluation|result|ablation|baseline|dataset|metric|benchmark)\b/iu;
const STOPWORDS = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "because",
  "been",
  "between",
  "both",
  "from",
  "into",
  "more",
  "that",
  "the",
  "their",
  "then",
  "there",
  "this",
  "through",
  "using",
  "with",
  "within"
]);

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

async function assertProjectRoot(rootPath: string): Promise<string> {
  const root = resolve(rootPath);
  const rootStat = await stat(root);

  if (!rootStat.isDirectory()) {
    throw new Error("Project root is not a directory.");
  }

  return root;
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

function createId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function cleanLatex(value: string): string {
  return value
    .replace(/%.*$/gmu, "")
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?(?:\{([^{}]*)\})?/gu, "$1")
    .replace(/[{}$]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function keywords(value: string): Set<string> {
  return new Set(
    cleanLatex(value)
      .toLowerCase()
      .split(/[^a-z0-9-]+/u)
      .filter((word) => word.length > 4 && !STOPWORDS.has(word))
      .slice(0, 120)
  );
}

function overlapScore(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) {
    return 0;
  }

  let overlap = 0;
  for (const item of left) {
    if (right.has(item)) {
      overlap += 1;
    }
  }

  return Math.round((overlap / Math.min(left.size, right.size)) * 100);
}

function sectionText(section: DocumentSection | undefined, sources: SourceFile[], index: DocumentIndex): string {
  if (!section) {
    return "";
  }

  const source = sources.find((candidate) => candidate.filePath === section.filePath);
  if (!source) {
    return "";
  }

  const sameFileSections = index.sections
    .filter((candidate) => candidate.filePath === section.filePath)
    .sort((left, right) => left.line - right.line);
  const sectionIndex = sameFileSections.findIndex((candidate) => candidate.id === section.id);
  const nextSection = sameFileSections
    .slice(sectionIndex + 1)
    .find((candidate) => candidate.level <= section.level);
  const start = Math.max(section.line - 1, 0);
  const end = nextSection ? Math.max(nextSection.line - 1, start + 1) : source.lines.length;

  return source.lines.slice(start, end).join("\n");
}

function firstSection(index: DocumentIndex, patterns: RegExp[]): DocumentSection | undefined {
  return index.sections.find((section) => patterns.some((pattern) => pattern.test(section.title)));
}

function extractAbstract(source: SourceFile | undefined): string {
  if (!source) {
    return "";
  }

  const match = /\\begin\{abstract\}\s*(?<abstract>[\s\S]*?)\\end\{abstract\}/u.exec(source.content);
  return match?.groups?.abstract ?? "";
}

function extractDocumentClass(source: SourceFile | undefined): string | null {
  if (!source) {
    return null;
  }

  return /\\documentclass(?:\[[^\]]*\])?\{(?<documentClass>[^}]+)\}/u.exec(source.content)?.groups?.documentClass ?? null;
}

function extractBibliographyStyles(sources: SourceFile[]): string[] {
  return [
    ...new Set(
      sources.flatMap((source) =>
        [...source.content.matchAll(/\\bibliographystyle\{(?<style>[^}]+)\}/gu)]
          .map((match) => match.groups?.style)
          .filter((style): style is string => Boolean(style))
      )
    )
  ];
}

function hasPackageOrStyleSignal(sources: SourceFile[], patterns: RegExp[]): boolean {
  return sources.some((source) => patterns.some((pattern) => pattern.test(source.content)));
}

function expectedVenueStyle(profile: ReviewerProfile): {
  citationStyles: RegExp[];
  documentClasses: RegExp[];
  styleSignals: RegExp[];
} | null {
  switch (profile.id) {
    case "acm-journal":
      return {
        citationStyles: [/^ACM-Reference-Format$/iu],
        documentClasses: [/^acmart$/iu],
        styleSignals: [/\\documentclass(?:\[[^\]]*\])?\{acmart\}/iu]
      };
    case "ieee-journal":
      return {
        citationStyles: [/^IEEEtran(?:S|SA|N)?$/iu],
        documentClasses: [/^IEEEtran$/iu],
        styleSignals: [/\\documentclass(?:\[[^\]]*\])?\{IEEEtran\}/u]
      };
    case "springer":
      return {
        citationStyles: [/^splncs04$/iu, /^sn-(?:basic|mathphys|aps|vancouver|apa)$/iu],
        documentClasses: [/^llncs$/iu, /^sn-jnl$/iu],
        styleSignals: [/\\documentclass(?:\[[^\]]*\])?\{(?:llncs|sn-jnl)\}/iu]
      };
    case "acl":
      return {
        citationStyles: [/^acl_natbib$/iu],
        documentClasses: [/^article$/iu],
        styleSignals: [/\\usepackage(?:\[[^\]]*\])?\{(?:acl|acl_natbib)\}/iu]
      };
    case "cvpr":
      return {
        citationStyles: [/^ieee_fullname$/iu],
        documentClasses: [/^article$/iu],
        styleSignals: [/\\usepackage(?:\[[^\]]*\])?\{cvpr\}/iu]
      };
    case "neurips-icml":
      return {
        citationStyles: [/^icml2026$/iu, /^plainnat$/iu],
        documentClasses: [/^article$/iu],
        styleSignals: [/\\usepackage(?:\[[^\]]*\])?\{(?:icml2026|iclr2026_conference|neurips_2026)\}/iu]
      };
    default:
      return null;
  }
}

async function readSources(rootPath: string, index: DocumentIndex): Promise<SourceFile[]> {
  const sources: SourceFile[] = [];
  let totalChars = 0;

  for (const filePath of index.files.filter((file) => file.endsWith(".tex"))) {
    const absolutePath = resolveInsideProject(rootPath, filePath);
    const fileStat = await stat(absolutePath);

    if (!fileStat.isFile() || fileStat.size > MAX_SOURCE_FILE_BYTES) {
      continue;
    }

    const content = await readFile(absolutePath, "utf8");
    totalChars += content.length;

    if (totalChars > MAX_DOCUMENT_SOURCE_CHARS) {
      break;
    }

    sources.push({
      filePath,
      content,
      lines: content.split(/\r?\n/u)
    });
  }

  return sources;
}

function claimCandidates(sources: SourceFile[]): ClaimCandidate[] {
  const candidates: ClaimCandidate[] = [];

  for (const source of sources) {
    source.lines.forEach((line, index) => {
      const cleaned = cleanLatex(line);
      if (cleaned.length >= 30 && CLAIM_PATTERN.test(cleaned)) {
        candidates.push({
          claim: cleaned.slice(0, 1_200),
          filePath: source.filePath,
          line: index + 1
        });
      }
    });
  }

  return candidates.slice(0, 40);
}

function sectionForLine(index: DocumentIndex, filePath: string, line: number): DocumentSection | undefined {
  return [...index.sections]
    .filter((section) => section.filePath === filePath && section.line <= line)
    .sort((left, right) => right.line - left.line)[0];
}

function evidenceForClaim(index: DocumentIndex, claim: ClaimCandidate): AdvancedReviewEvidenceLink[] {
  const evidence: AdvancedReviewEvidenceLink[] = [];
  const section = sectionForLine(index, claim.filePath, claim.line);

  for (const citation of index.citations.filter((candidate) => candidate.filePath === claim.filePath && Math.abs(candidate.line - claim.line) <= 2)) {
    evidence.push({
      kind: "citation",
      label: citation.key,
      filePath: citation.filePath,
      line: citation.line
    });
  }

  if (section && EXPERIMENT_PATTERN.test(section.title)) {
    evidence.push({
      kind: "experiment_section",
      label: section.title,
      filePath: section.filePath,
      line: section.line
    });
  }

  for (const table of (index.tables ?? []).filter((candidate) => candidate.filePath === claim.filePath && Math.abs(candidate.line - claim.line) <= 20)) {
    evidence.push({
      kind: "table",
      label: table.caption ?? table.label ?? table.id,
      filePath: table.filePath,
      line: table.line
    });
  }

  for (const figure of (index.figures ?? []).filter((candidate) => candidate.filePath === claim.filePath && Math.abs(candidate.line - claim.line) <= 20)) {
    evidence.push({
      kind: "figure",
      label: figure.caption ?? figure.label ?? figure.id,
      filePath: figure.filePath,
      line: figure.line
    });
  }

  return evidence.slice(0, 12);
}

function claimEvidenceMap(index: DocumentIndex, sources: SourceFile[]): AdvancedReviewClaimEvidence[] {
  return claimCandidates(sources).map((candidate) => {
    const evidence = evidenceForClaim(index, candidate);

    return {
      id: createId([candidate.filePath, String(candidate.line), candidate.claim]),
      claim: candidate.claim,
      filePath: candidate.filePath,
      line: candidate.line,
      status: evidence.length > 0 ? "supported" : "unsupported",
      evidence
    };
  });
}

function issue(input: Omit<AdvancedReviewIssue, "id">): AdvancedReviewIssue {
  return {
    id: createId([
      input.category,
      input.filePath,
      String(input.startLine),
      input.message
    ]),
    ...input
  };
}

function alignmentChecks(input: {
  index: DocumentIndex;
  sources: SourceFile[];
  claims: AdvancedReviewClaimEvidence[];
  profile: ReviewerProfile;
}): { checks: AdvancedReviewCheck[]; issues: AdvancedReviewIssue[] } {
  const mainSource = input.sources.find((source) => source.filePath === input.index.mainFile) ?? input.sources[0];
  const abstract = extractAbstract(mainSource);
  const introduction = firstSection(input.index, [/intro/i]);
  const relatedWork = firstSection(input.index, [/related|background/i]);
  const experiment = firstSection(input.index, [/experiment|evaluation|result/i]);
  const introText = sectionText(introduction, input.sources, input.index);
  const relatedText = sectionText(relatedWork, input.sources, input.index);
  const unsupportedClaims = input.claims.filter((claim) => claim.status === "unsupported");
  const issues: AdvancedReviewIssue[] = [];
  const abstractScore = overlapScore(keywords(abstract), keywords(introText));
  const hasGap = GAP_PATTERN.test(`${introText}\n${relatedText}`);
  const hasExperiment = Boolean(experiment);
  const contributionExperimentStatus = unsupportedClaims.length > 0 || !hasExperiment ? "warning" : "pass";

  if (!abstract || abstractScore < 20) {
    issues.push(
      issue({
        severity: abstract ? "medium" : "high",
        category: "abstract_introduction_alignment",
        filePath: mainSource?.filePath ?? input.index.mainFile,
        startLine: 1,
        endLine: 1,
        message: abstract
          ? "The abstract and introduction appear to use different key terms, which may make the paper's promise feel inconsistent."
          : "The main file does not contain an abstract environment.",
        suggestedAction: "Align the abstract with the introduction's problem, method, evidence, and contribution language.",
        reviewerRisk: "A reviewer may struggle to identify the paper's central contribution from the first page."
      })
    );
  }

  if (!hasGap) {
    issues.push(
      issue({
        severity: "high",
        category: "related_work_gap",
        filePath: relatedWork?.filePath ?? introduction?.filePath ?? input.index.mainFile,
        startLine: relatedWork?.line ?? introduction?.line ?? 1,
        endLine: relatedWork?.line ?? introduction?.line ?? 1,
        message: "The introduction or related-work context does not clearly state the unresolved gap.",
        suggestedAction: "Add an explicit gap sentence before the contribution claim and tie it to the closest prior work.",
        reviewerRisk: input.profile.commonRejectionRisks[0] ?? "A reviewer may find the novelty unclear."
      })
    );
  }

  if (!hasExperiment || unsupportedClaims.length > 0) {
    issues.push(
      issue({
        severity: unsupportedClaims.length > 2 ? "high" : "medium",
        category: "contribution_experiment_alignment",
        filePath: unsupportedClaims[0]?.filePath ?? experiment?.filePath ?? input.index.mainFile,
        startLine: unsupportedClaims[0]?.line ?? experiment?.line ?? 1,
        endLine: unsupportedClaims[0]?.line ?? experiment?.line ?? 1,
        message: !hasExperiment
          ? "The document has contribution-like claims but no indexed experiments, evaluation, or results section."
          : "Some contribution or result claims are not linked to nearby citations, figures, tables, or experiment sections.",
        suggestedAction: "Connect each main claim to an experiment, table, figure, citation, or local evidence artifact.",
        reviewerRisk: "A reviewer may judge the claims as unsupported or insufficiently validated."
      })
    );
  }

  return {
    checks: [
      {
        id: "abstract-introduction",
        title: "Abstract-introduction alignment",
        status: abstract && abstractScore >= 20 ? "pass" : abstract ? "warning" : "fail",
        summary: abstract
          ? `Keyword overlap score is ${abstractScore}/100 between the abstract and introduction.`
          : "No abstract environment was found."
      },
      {
        id: "contribution-experiment",
        title: "Contribution-experiment alignment",
        status: contributionExperimentStatus,
        summary: unsupportedClaims.length > 0
          ? `${unsupportedClaims.length} contribution-like claim(s) need stronger evidence links.`
          : hasExperiment
            ? "Contribution-like claims have nearby evidence signals or experiment context."
            : "No experiment/evaluation/results section was indexed."
      },
      {
        id: "related-work-gap",
        title: "Related-work gap",
        status: hasGap ? "pass" : "fail",
        summary: hasGap
          ? "The draft contains gap or limitation language in the introduction or related-work context."
          : "The draft needs a clearer unresolved-gap statement."
      }
    ],
    issues
  };
}

function tableFigureIssues(index: DocumentIndex): AdvancedReviewIssue[] {
  const references = new Set(index.references.map((reference) => reference.key));
  const floats = [...(index.figures ?? []), ...(index.tables ?? [])];

  return floats
    .filter((float) => !float.caption || (float.label && !references.has(float.label)))
    .slice(0, 12)
    .map((float) =>
      issue({
        severity: float.caption ? "medium" : "high",
        category: "table_figure_narrative",
        filePath: float.filePath,
        startLine: float.line,
        endLine: float.line,
        message: float.caption
          ? `${float.kind} '${float.label ?? float.id}' has a caption but is not referenced in the narrative.`
          : `${float.kind} '${float.id}' is missing a caption.`,
        suggestedAction: "Reference each important figure/table from the surrounding prose and explain the takeaway.",
        reviewerRisk: "A reviewer may see the result artifact as disconnected from the paper's argument."
      })
    );
}

function citationStyleCompliance(input: {
  index: DocumentIndex;
  profile: ReviewerProfile;
  sources: SourceFile[];
}): { checks: AdvancedReviewCheck[]; issues: AdvancedReviewIssue[] } {
  const expectation = expectedVenueStyle(input.profile);
  const mainSource = input.sources.find((source) => source.filePath === input.index.mainFile) ?? input.sources[0];
  const documentClass = extractDocumentClass(mainSource);
  const bibliographyStyles = extractBibliographyStyles(input.sources);
  const hasBibliographySignal = input.index.citations.length > 0 || input.index.bibliographyEntries.length > 0;
  const issues: AdvancedReviewIssue[] = [];

  if (!expectation) {
    return {
      checks: [
        {
          id: "citation-style-compliance",
          title: "Citation/style compliance",
          status: "pass",
          summary: "No strict venue-specific citation or document-class rule is configured for this reviewer profile."
        }
      ],
      issues
    };
  }

  const classMatches = Boolean(documentClass && expectation.documentClasses.some((pattern) => pattern.test(documentClass)));
  const styleSignalMatches = hasPackageOrStyleSignal(input.sources, expectation.styleSignals);
  const bibliographyStyleMatches =
    bibliographyStyles.length === 0
      ? !hasBibliographySignal
      : bibliographyStyles.some((style) => expectation.citationStyles.some((pattern) => pattern.test(style)));

  if (!classMatches && !styleSignalMatches) {
    issues.push(
      issue({
        severity: "high",
        category: "citation_style_compliance",
        filePath: mainSource?.filePath ?? input.index.mainFile,
        startLine: 1,
        endLine: 1,
        message: `${input.profile.name} review expects the manuscript to use the venue's LaTeX class or style package, but the current document class is ${documentClass ?? "missing"}.`,
        suggestedAction: "Switch through the verified template workflow or add the official venue style package before submission checks.",
        reviewerRisk: "A reviewer or proceedings chair may reject the source package for using the wrong venue format."
      })
    );
  }

  if (hasBibliographySignal && !bibliographyStyleMatches) {
    issues.push(
      issue({
        severity: "medium",
        category: "citation_style_compliance",
        filePath: mainSource?.filePath ?? input.index.mainFile,
        startLine: 1,
        endLine: 1,
        message: bibliographyStyles.length > 0
          ? `${input.profile.name} review expects a venue-compatible bibliography style, but found ${bibliographyStyles.join(", ")}.`
          : `${input.profile.name} review found citations or bibliography entries but no explicit venue-compatible bibliography style.`,
        suggestedAction: "Use the venue template's bibliography style or confirm that the official class supplies it automatically.",
        reviewerRisk: "Citation formatting may fail venue compliance or camera-ready checks."
      })
    );
  }

  return {
    checks: [
      {
        id: "citation-style-compliance",
        title: "Citation/style compliance",
        status: issues.length === 0 ? "pass" : issues.some((candidate) => candidate.severity === "high") ? "fail" : "warning",
        summary: issues.length === 0
          ? `${input.profile.name} citation and LaTeX style signals match the configured venue expectations.`
          : `${issues.length} citation/style compliance issue(s) need attention for ${input.profile.name}.`
      }
    ],
    issues
  };
}

function claimIssues(claims: AdvancedReviewClaimEvidence[], profile: ReviewerProfile): AdvancedReviewIssue[] {
  return claims
    .filter((claim) => claim.status === "unsupported")
    .slice(0, 12)
    .map((claim) =>
      issue({
        severity: "high",
        category: "claim_evidence",
        filePath: claim.filePath,
        startLine: claim.line,
        endLine: claim.line,
        message: `Claim needs evidence: "${claim.claim}"`,
        suggestedAction: "Add a citation, table/figure reference, experiment result, or project evidence note close to this claim.",
        reviewerRisk: profile.commonRejectionRisks.find((risk) => /evidence|experiment|baseline|validation|claim/i.test(risk)) ??
          "A reviewer may challenge this as unsupported."
      })
    );
}

function readinessScore(input: {
  checks: AdvancedReviewCheck[];
  claims: AdvancedReviewClaimEvidence[];
  issues: AdvancedReviewIssue[];
}): AdvancedReviewReport["readinessScore"] {
  const highIssues = input.issues.filter((candidate) => candidate.severity === "high").length;
  const mediumIssues = input.issues.filter((candidate) => candidate.severity === "medium").length;
  const supportedClaims = input.claims.filter((claim) => claim.status === "supported").length;
  const evidence = input.claims.length === 0 ? 65 : Math.round((supportedClaims / input.claims.length) * 100);
  const flow = Math.max(0, 100 - input.checks.filter((check) => check.status !== "pass").length * 18 - mediumIssues * 4);
  const venueReadiness = Math.max(0, 100 - highIssues * 11 - mediumIssues * 6);

  return {
    evidence,
    flow,
    venueReadiness,
    overall: Math.max(0, Math.round((evidence + flow + venueReadiness) / 3))
  };
}

function reviewerRisks(profile: ReviewerProfile, issues: AdvancedReviewIssue[]): string[] {
  const issueRisks = issues
    .map((candidate) => candidate.reviewerRisk)
    .filter((risk): risk is string => Boolean(risk));

  return [...new Set([...issueRisks, ...profile.commonRejectionRisks])].slice(0, 12);
}

function revisionPlan(issues: AdvancedReviewIssue[], checks: AdvancedReviewCheck[]): string[] {
  const plan = issues
    .sort((left, right) => {
      const severityRank = { high: 0, medium: 1, low: 2 };
      return severityRank[left.severity] - severityRank[right.severity];
    })
    .slice(0, 8)
    .map((candidate) => `${candidate.suggestedAction} (${candidate.filePath}:${candidate.startLine})`);

  for (const check of checks.filter((candidate) => candidate.status !== "pass")) {
    plan.push(`Recheck ${check.title.toLowerCase()}: ${check.summary}`);
  }

  return [...new Set(plan)].slice(0, 12);
}

function summaryFor(score: AdvancedReviewReport["readinessScore"], issues: AdvancedReviewIssue[]): string {
  const highIssues = issues.filter((candidate) => candidate.severity === "high").length;

  if (score.overall >= 80 && highIssues === 0) {
    return "The paper is close to submission-ready. Remaining work is mostly polish and reviewer-risk tightening.";
  }

  if (score.overall >= 60) {
    return `The paper has a viable structure, but ${highIssues} high-risk issue(s) should be resolved before submission.`;
  }

  return `The paper needs a focused revision pass before submission. ${highIssues} high-risk issue(s) currently affect reviewer readiness.`;
}

export async function runAdvancedReview(input: AdvancedReviewInput): Promise<AdvancedReviewReport> {
  const rootPath = await assertProjectRoot(input.rootPath);
  resolveInsideProject(rootPath, input.mainFile);
  const profile = input.reviewProfile ?? reviewerProfileById(null);

  try {
    const sources = await readSources(rootPath, input.documentIndex);
    const claims = claimEvidenceMap(input.documentIndex, sources);
    const alignment = alignmentChecks({
      index: input.documentIndex,
      sources,
      claims,
      profile
    });
    const figureTableIssues = tableFigureIssues(input.documentIndex);
    const citationStyle = citationStyleCompliance({
      index: input.documentIndex,
      profile,
      sources
    });
    const evidence = await retrieveKnowledge({
      rootPath,
      activeFilePath: input.mainFile,
      query: "submission readiness claims experiments results limitations reviewer risk",
      maxChunks: 4
    }).catch(() => ({
      chunks: [],
      sourceBacked: false,
      warnings: []
    }));
    const evidenceFileLinks: AdvancedReviewEvidenceLink[] = evidence.chunks.map((chunk) => ({
      kind: "evidence_file",
      label: chunk.title,
      filePath: chunk.filePath,
      line: chunk.startLine
    }));
    const enrichedClaims = claims.map((claim) =>
      claim.status === "unsupported" && evidenceFileLinks.length > 0
        ? {
            ...claim,
            status: "needs_review" as const,
            evidence: evidenceFileLinks.slice(0, 3)
          }
        : claim
    );
    const issues = [
      ...alignment.issues,
      ...claimIssues(enrichedClaims, profile),
      ...figureTableIssues,
      ...citationStyle.issues
    ].slice(0, 40);
    const checks: AdvancedReviewCheck[] = [
      ...alignment.checks,
      {
        id: "table-figure-narrative",
        title: "Table/figure narrative",
        status: figureTableIssues.length === 0 ? "pass" : "warning",
        summary: figureTableIssues.length === 0
          ? "Indexed tables and figures have enough narrative signal."
          : `${figureTableIssues.length} table/figure narrative issue(s) need attention.`
      },
      ...citationStyle.checks
    ];
    const score = readinessScore({
      checks,
      claims: enrichedClaims,
      issues
    });

    return {
      status: "success",
      createdAt: new Date().toISOString(),
      rootPath,
      profileName: profile.name,
      summary: summaryFor(score, issues),
      readinessScore: score,
      checks,
      reviewerRisks: reviewerRisks(profile, issues),
      issues,
      claimEvidenceMap: enrichedClaims,
      revisionPlan: revisionPlan(issues, checks),
      rewriteSuggestions: issues
        .filter((candidate) => ["claim_evidence", "abstract_introduction_alignment", "related_work_gap", "citation_style_compliance"].includes(candidate.category))
        .slice(0, 12),
      exportPath: null
    };
  } catch (error) {
    return {
      status: "failed",
      createdAt: new Date().toISOString(),
      rootPath,
      profileName: profile.name,
      summary: error instanceof Error ? error.message : "Unable to run advanced review.",
      readinessScore: {
        overall: 0,
        flow: 0,
        evidence: 0,
        venueReadiness: 0
      },
      checks: [],
      reviewerRisks: [],
      issues: [],
      claimEvidenceMap: [],
      revisionPlan: [],
      rewriteSuggestions: [],
      exportPath: null
    };
  }
}

function markdownReport(report: AdvancedReviewReport): string {
  return [
    "# ScholarTeX Submission Readiness Report",
    "",
    `Created: ${report.createdAt}`,
    `Profile: ${report.profileName}`,
    "",
    "## Summary",
    "",
    report.summary,
    "",
    "## Scores",
    "",
    `- Overall: ${report.readinessScore.overall}`,
    `- Flow: ${report.readinessScore.flow}`,
    `- Evidence: ${report.readinessScore.evidence}`,
    `- Venue readiness: ${report.readinessScore.venueReadiness}`,
    "",
    "## Checks",
    "",
    ...report.checks.map((check) => `- ${check.status.toUpperCase()}: ${check.title} — ${check.summary}`),
    "",
    "## Reviewer Risks",
    "",
    ...report.reviewerRisks.map((risk) => `- ${risk}`),
    "",
    "## Issues",
    "",
    ...report.issues.map(
      (candidate) =>
        `- [${candidate.severity}] ${candidate.category} at ${candidate.filePath}:${candidate.startLine}: ${candidate.message} Action: ${candidate.suggestedAction}`
    ),
    "",
    "## Claim-Evidence Map",
    "",
    ...report.claimEvidenceMap.map(
      (claim) =>
        `- ${claim.status.toUpperCase()} ${claim.filePath}:${claim.line}: ${claim.claim} Evidence: ${
          claim.evidence.length > 0 ? claim.evidence.map((link) => `${link.kind}:${link.label}`).join(", ") : "none"
        }`
    ),
    "",
    "## Revision Plan",
    "",
    ...report.revisionPlan.map((item, index) => `${index + 1}. ${item}`),
    ""
  ].join("\n");
}

export async function exportAdvancedReviewReport(input: AdvancedReviewExportInput): Promise<AdvancedReviewExportResult> {
  const rootPath = await assertProjectRoot(input.rootPath);

  try {
    const content = markdownReport(input.report);
    const reportPath = join(
      rootPath,
      INTERNAL_DIR,
      REPORTS_DIR,
      `submission-readiness-${new Date().toISOString().replaceAll(/[:.]/gu, "-")}.md`
    );

    await writeTextFileAtomically(reportPath, content);

    return {
      status: "exported",
      filePath: reportPath,
      content,
      message: `Exported submission readiness report to ${reportPath}.`
    };
  } catch (error) {
    return {
      status: "failed",
      filePath: null,
      content: null,
      message: error instanceof Error ? error.message : "Unable to export advanced review report."
    };
  }
}
