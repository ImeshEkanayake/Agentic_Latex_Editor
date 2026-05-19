import { z } from "zod";

export const ReviewerProfileIdSchema = z.enum([
  "generic-academic-paper",
  "cvpr",
  "neurips-icml",
  "acl",
  "cikm-sigir-kdd",
  "ieee-journal",
  "acm-journal",
  "springer",
  "thesis"
]);

export const ReviewerProfileSchema = z.object({
  id: ReviewerProfileIdSchema,
  name: z.string().min(1).max(120),
  venueFamily: z.string().min(1).max(160),
  paperType: z.string().min(1).max(120),
  expectedStructure: z.array(z.string().min(1).max(160)).min(1).max(16),
  reviewCriteria: z.array(z.string().min(1).max(220)).min(1).max(16),
  commonRejectionRisks: z.array(z.string().min(1).max(220)).min(1).max(16),
  evidenceExpectations: z.array(z.string().min(1).max(260)).min(1).max(16),
  writingStyle: z.array(z.string().min(1).max(180)).min(1).max(16),
  experimentDepth: z.array(z.string().min(1).max(220)).min(1).max(16),
  ethicsExpectations: z.array(z.string().min(1).max(220)).min(1).max(16),
  citationExpectations: z.array(z.string().min(1).max(220)).min(1).max(16),
  limitationsExpectations: z.array(z.string().min(1).max(220)).min(1).max(16),
  formattingConstraints: z.array(z.string().min(1).max(220)).min(1).max(16),
  checklist: z.array(z.string().min(1).max(240)).min(1).max(24)
});

export type ReviewerProfileId = z.infer<typeof ReviewerProfileIdSchema>;
export type ReviewerProfile = z.infer<typeof ReviewerProfileSchema>;

export const DEFAULT_REVIEWER_PROFILE_ID: ReviewerProfileId = "generic-academic-paper";

export const REVIEWER_PROFILES: ReviewerProfile[] = [
  {
    id: "generic-academic-paper",
    name: "Generic Academic Paper",
    venueFamily: "General conferences and journals",
    paperType: "research_article",
    expectedStructure: ["Abstract", "Introduction", "Related Work", "Method", "Experiments", "Limitations", "Conclusion"],
    reviewCriteria: ["Clear research question", "Defensible contribution", "Evidence-linked claims", "Readable argument flow"],
    commonRejectionRisks: ["Unclear novelty", "Unsupported claims", "Weak motivation", "Missing limitations"],
    evidenceExpectations: ["Claims should map to cited work, experiments, or project evidence", "Metrics and datasets need enough context to be interpreted"],
    writingStyle: ["Precise academic prose", "Avoid overclaiming", "Define terms before using them heavily"],
    experimentDepth: ["Include baseline comparisons when empirical claims are made", "Explain setup choices that affect interpretation"],
    ethicsExpectations: ["State data, deployment, and misuse constraints when relevant"],
    citationExpectations: ["Cite closest prior work around novelty and method claims"],
    limitationsExpectations: ["Name evidence boundaries and failure modes without hiding them"],
    formattingConstraints: ["Preserve LaTeX structure, labels, citations, and math commands"],
    checklist: ["Is the main claim clear?", "Is each claim supported by evidence?", "Would a reviewer understand the novelty?", "Are limitations explicit?"]
  },
  {
    id: "cvpr",
    name: "CVPR / ICCV / ECCV",
    venueFamily: "Computer vision conferences",
    paperType: "top_tier_conference",
    expectedStructure: ["Abstract", "Introduction", "Related Work", "Method", "Experiments", "Ablations", "Limitations"],
    reviewCriteria: ["Visual problem motivation", "Technical novelty", "Strong baselines", "Ablation quality", "Reproducibility"],
    commonRejectionRisks: ["Incremental method", "Weak baselines", "Insufficient ablations", "Dataset leakage or unclear split", "Overstated visual gains"],
    evidenceExpectations: ["Tie performance claims to datasets, metrics, splits, and visual examples", "Separate main results from ablations and failure cases"],
    writingStyle: ["Concrete method description", "Concise contribution bullets", "Avoid hype around qualitative examples"],
    experimentDepth: ["Report standard benchmarks", "Include ablations for architecture, loss, data, and training choices", "Explain compute and implementation details"],
    ethicsExpectations: ["Discuss dataset bias, privacy, surveillance, and downstream harm where relevant"],
    citationExpectations: ["Position against closest CV methods, datasets, and evaluation protocols"],
    limitationsExpectations: ["State domain shift, failure modes, compute limits, and data constraints"],
    formattingConstraints: ["Keep figure/table references stable and avoid changing LaTeX floats unless requested"],
    checklist: ["Is the visual task and novelty obvious by the end of the introduction?", "Are baselines and ablations sufficient for a CV reviewer?", "Are qualitative examples supported by quantitative results?", "Are dataset splits and metrics unambiguous?"]
  },
  {
    id: "neurips-icml",
    name: "NeurIPS / ICML / ICLR",
    venueFamily: "Machine learning conferences",
    paperType: "top_tier_conference",
    expectedStructure: ["Abstract", "Introduction", "Background", "Method", "Theory or Analysis", "Experiments", "Broader Impact or Limitations"],
    reviewCriteria: ["Problem significance", "Technical soundness", "Novelty against ML literature", "Empirical rigor", "Theoretical clarity when claimed"],
    commonRejectionRisks: ["Unclear assumptions", "Weak empirical protocol", "Missing uncertainty", "Thin novelty", "Claims beyond evidence"],
    evidenceExpectations: ["Map claims to proofs, empirical tables, ablations, or documented experiment artifacts", "Report variance or stability when possible"],
    writingStyle: ["Define notation before dense derivations", "Use precise claim boundaries", "Separate intuition from proof"],
    experimentDepth: ["Compare against strong and recent baselines", "Include ablations, seeds, hyperparameters, and compute details"],
    ethicsExpectations: ["Address broader impacts, data risks, model misuse, and evaluation bias"],
    citationExpectations: ["Cite closest theory, benchmark, and method papers; identify what is genuinely new"],
    limitationsExpectations: ["State assumptions, scalability limits, negative results, and benchmark scope"],
    formattingConstraints: ["Preserve math notation and theorem/proof environments"],
    checklist: ["Are assumptions and problem setting explicit?", "Does evidence support each novelty claim?", "Would a reviewer accept the baselines and seeds?", "Are theoretical and empirical claims separated clearly?"]
  },
  {
    id: "acl",
    name: "ACL / EMNLP / NAACL",
    venueFamily: "Natural language processing conferences",
    paperType: "top_tier_conference",
    expectedStructure: ["Abstract", "Introduction", "Related Work", "Data", "Method", "Experiments", "Analysis", "Ethics and Limitations"],
    reviewCriteria: ["NLP task framing", "Dataset clarity", "Model and prompt reproducibility", "Error analysis", "Ethical treatment of language data"],
    commonRejectionRisks: ["Dataset ambiguity", "Weak error analysis", "Missing prompt/model details", "Insufficient comparison", "Ethics omissions"],
    evidenceExpectations: ["Tie claims to datasets, annotation process, examples, metrics, and error categories", "Disclose model versions and decoding settings"],
    writingStyle: ["Use plain technical wording", "Avoid anthropomorphic model claims", "Define linguistic or dataset terms"],
    experimentDepth: ["Report baselines, ablations, robustness checks, and statistical or qualitative analysis where appropriate"],
    ethicsExpectations: ["Address data consent, bias, toxicity, privacy, annotation labor, and language coverage"],
    citationExpectations: ["Position against recent NLP task, dataset, and model papers"],
    limitationsExpectations: ["State language/domain coverage, annotation limits, model dependence, and failure categories"],
    formattingConstraints: ["Preserve examples, tables, citations, and appendix references"],
    checklist: ["Is the dataset and task setup reviewer-auditable?", "Are model, prompt, and decoding details complete?", "Is there real analysis beyond leaderboard numbers?", "Are ethics and limitations explicit?"]
  },
  {
    id: "cikm-sigir-kdd",
    name: "CIKM / SIGIR / KDD",
    venueFamily: "Information retrieval, knowledge management, and data mining conferences",
    paperType: "top_tier_conference",
    expectedStructure: ["Abstract", "Introduction", "Related Work", "Problem Definition", "Method", "Experiments", "Discussion", "Limitations"],
    reviewCriteria: ["Relevance to IR/KM/DM community", "Problem formulation", "Dataset and metric validity", "Baseline strength", "Actionable insight"],
    commonRejectionRisks: ["Weak connection to venue scope", "Unclear retrieval or mining objective", "Insufficient baselines", "Metric mismatch", "Limited practical significance"],
    evidenceExpectations: ["Tie claims to ranking/mining metrics, datasets, query/task definitions, and statistically meaningful comparisons", "Explain data preprocessing and leakage controls"],
    writingStyle: ["Make the task, objective, and user or system value concrete", "Avoid broad claims unsupported by benchmark evidence"],
    experimentDepth: ["Include strong baselines, sensitivity analysis, ablations, and per-dataset interpretation", "Clarify offline versus online evaluation limits"],
    ethicsExpectations: ["Discuss privacy, fairness, exposure bias, feedback loops, and data governance where relevant"],
    citationExpectations: ["Cite closest IR, recommender, knowledge graph, data mining, and web literature as appropriate"],
    limitationsExpectations: ["State data availability, domain transfer, metric limits, and production-deployment risks"],
    formattingConstraints: ["Preserve tables, metric notation, dataset names, citations, and figure references"],
    checklist: ["Is the venue relevance unmistakable?", "Are metrics aligned with the task?", "Are baselines strong enough for CIKM/SIGIR/KDD reviewers?", "Is the practical or scientific contribution specific?"]
  },
  {
    id: "ieee-journal",
    name: "IEEE Journal",
    venueFamily: "IEEE journals and transactions",
    paperType: "journal_article",
    expectedStructure: ["Abstract", "Index Terms", "Introduction", "Related Work", "System or Method", "Evaluation", "Discussion", "Conclusion"],
    reviewCriteria: ["Technical completeness", "Reproducibility", "System-level clarity", "Extended validation", "Formal tone"],
    commonRejectionRisks: ["Conference-length treatment", "Thin validation", "Unclear engineering contribution", "Poor reproducibility", "Insufficient comparison"],
    evidenceExpectations: ["Provide detailed experimental setup, implementation context, parameter choices, and extended comparisons"],
    writingStyle: ["Formal, direct, and technically precise", "Use measured claims and avoid informal phrasing"],
    experimentDepth: ["Prefer extended experiments, robustness checks, statistical reporting, and implementation detail"],
    ethicsExpectations: ["Address data, safety, standards, and deployment implications for the relevant engineering domain"],
    citationExpectations: ["Use dense, current, and field-specific citations around the technical contribution"],
    limitationsExpectations: ["Discuss operating conditions, engineering tradeoffs, scalability, and deployment constraints"],
    formattingConstraints: ["Preserve IEEE-style terminology, citations, acronyms, and equation numbering"],
    checklist: ["Does the article read as a mature journal contribution?", "Are implementation and validation details sufficient?", "Are tradeoffs and operating limits clear?", "Is the technical tone appropriately formal?"]
  },
  {
    id: "acm-journal",
    name: "ACM Journal",
    venueFamily: "ACM journals and transactions",
    paperType: "journal_article",
    expectedStructure: ["Abstract", "CCS Concepts", "Introduction", "Related Work", "Method or System", "Evaluation", "Discussion", "Conclusion"],
    reviewCriteria: ["Scholarly positioning", "Methodological detail", "Reproducibility", "Human or system implications", "ACM audience fit"],
    commonRejectionRisks: ["Insufficient related work", "Narrow contribution", "Weak artifact detail", "Unclear generalizability", "Missing ethics or limitations"],
    evidenceExpectations: ["Tie claims to artifact details, evaluation design, user/system context, and cited ACM literature"],
    writingStyle: ["Readable scholarly prose", "Clear definitions", "Avoid sales-like claims"],
    experimentDepth: ["Include extended evaluation, artifact details, alternative explanations, and careful discussion"],
    ethicsExpectations: ["Discuss data, participants, fairness, consent, privacy, or societal impact as relevant"],
    citationExpectations: ["Position against ACM venue literature and adjacent communities"],
    limitationsExpectations: ["State generalizability, artifact boundaries, and evaluation constraints"],
    formattingConstraints: ["Preserve ACM commands, CCS terms, keywords, and citation commands"],
    checklist: ["Is the ACM audience and contribution clear?", "Is related work deep enough for a journal reviewer?", "Are artifact and evaluation details complete?", "Are limitations and implications balanced?"]
  },
  {
    id: "springer",
    name: "Springer / LNCS",
    venueFamily: "Springer conference proceedings and journals",
    paperType: "conference_or_journal_article",
    expectedStructure: ["Abstract", "Introduction", "Related Work", "Method", "Experiments or Evaluation", "Discussion", "Conclusion"],
    reviewCriteria: ["Clear motivation", "Contribution fit", "Method reproducibility", "Evidence quality", "Proceedings-ready structure"],
    commonRejectionRisks: ["Weak novelty statement", "Thin evaluation", "Unclear related-work gap", "Poorly scoped contribution", "Formatting or length mismatch"],
    evidenceExpectations: ["Connect claims to cited work, experiments, examples, or reproducible artifacts", "Explain datasets, metrics, and baselines with enough context for a proceedings reviewer"],
    writingStyle: ["Concise academic prose", "Explicit contribution and limitation language", "Avoid unsupported generalization"],
    experimentDepth: ["Report baseline choice, setup details, and evaluation boundaries", "Include ablations or sensitivity checks when they support the contribution"],
    ethicsExpectations: ["Address privacy, data rights, participant risk, and deployment limits when relevant"],
    citationExpectations: ["Position against recent conference, LNCS, and journal literature in the topic area"],
    limitationsExpectations: ["State scope, assumptions, and evidence boundaries clearly"],
    formattingConstraints: ["Preserve Springer/LNCS commands, figure/table captions, references, and section structure"],
    checklist: ["Is the contribution appropriate for a Springer proceedings or journal audience?", "Is the related-work gap explicit?", "Are claims tied to reproducible evidence?", "Does the draft preserve venue formatting constraints?"]
  },
  {
    id: "thesis",
    name: "Thesis Chapter",
    venueFamily: "Graduate thesis and dissertation review",
    paperType: "thesis_chapter",
    expectedStructure: ["Chapter Introduction", "Background", "Research Questions", "Methodology", "Results", "Discussion", "Limitations", "Chapter Summary"],
    reviewCriteria: ["Research-question alignment", "Supervisor-level defensibility", "Continuity with thesis argument", "Methodological transparency", "Chapter balance"],
    commonRejectionRisks: ["Weak thesis through-line", "Method not defensible", "Results disconnected from questions", "Missing signposting", "Insufficient limitations"],
    evidenceExpectations: ["Tie claims to thesis evidence, experiment logs, raw documents, citations, and chapter-level research questions"],
    writingStyle: ["Clear signposting", "Supervisor-ready precision", "Avoid unexplained jumps between concepts"],
    experimentDepth: ["Explain methodology, data provenance, analysis choices, and how evidence answers the research questions"],
    ethicsExpectations: ["Address approvals, data handling, participant risk, and research integrity where relevant"],
    citationExpectations: ["Cite foundational and current work while maintaining the thesis narrative"],
    limitationsExpectations: ["State scope, threats to validity, and what the chapter does not prove"],
    formattingConstraints: ["Preserve chapter structure, cross-references, citations, and appendix links"],
    checklist: ["Does this section answer the chapter's research question?", "Would a supervisor find the method defensible?", "Is the thesis through-line visible?", "Are limitations and evidence boundaries explicit?"]
  }
];

export const REVIEWER_PROFILE_BY_ID: Record<ReviewerProfileId, ReviewerProfile> = Object.fromEntries(
  REVIEWER_PROFILES.map((profile) => [profile.id, profile])
) as Record<ReviewerProfileId, ReviewerProfile>;

export function reviewerProfileById(id: string | null | undefined): ReviewerProfile {
  const parsed = ReviewerProfileIdSchema.safeParse(id);
  return parsed.success ? REVIEWER_PROFILE_BY_ID[parsed.data] : REVIEWER_PROFILE_BY_ID[DEFAULT_REVIEWER_PROFILE_ID];
}
