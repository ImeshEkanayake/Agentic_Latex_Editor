import { BookOpen, Download, FileText, Github, Layers, RefreshCw, Upload, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import type { ProjectTemplateId, ProjectTemplateSummary } from "@shared/schemas/project";
import type { OfficialTemplateCacheEntry } from "@shared/schemas/templateSource";

interface TemplateDialogProps {
  error: string | null;
  isBusy: boolean;
  isCachingTemplates: boolean;
  isImportingGitHubTemplate: boolean;
  isImportingTemplate: boolean;
  isRefreshingCache: boolean;
  notice: string | null;
  onClose: () => void;
  onCacheTemplates: () => void;
  onCreate: (templateId: ProjectTemplateId) => void;
  onImportTemplateFromGitHub: () => void;
  onImportTemplateZip: () => void;
  onRefreshCache: () => void;
  templateCacheEntries: OfficialTemplateCacheEntry[];
  templates: ProjectTemplateSummary[];
}

const MAX_VISIBLE_TEMPLATES = 120;

type TemplateCategoryFilter = ProjectTemplateSummary["category"] | "all";
type OfflineStatusFilter = "all" | "cached" | "stale" | "missing" | "source-only" | "none";
type OfflineStatus = Exclude<OfflineStatusFilter, "all">;

const TEMPLATE_CATEGORY_FILTERS: Array<{ id: TemplateCategoryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "article", label: "Article" },
  { id: "conference", label: "Conference" },
  { id: "journal", label: "Journal" },
  { id: "thesis", label: "Thesis" }
];

function TemplateCategoryIcon({
  category,
  size
}: {
  category: ProjectTemplateSummary["category"];
  size: number;
}): ReactElement {
  if (category === "conference") {
    return <Layers size={size} />;
  }

  if (category === "thesis") {
    return <BookOpen size={size} />;
  }

  return <FileText size={size} />;
}

function searchableTemplateText(template: ProjectTemplateSummary): string {
  return [
    template.name,
    template.description,
    template.category,
    template.rank,
    template.venueAcronym,
    template.venueId,
    template.venueTitle,
    template.officialTemplateName,
    template.officialTemplateStatus,
    template.officialTemplateLicense,
    template.officialTemplateCachePath,
    ...template.tags
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLowerCase();
}

function offlineStatusForTemplate(
  template: ProjectTemplateSummary,
  cacheEntry: OfficialTemplateCacheEntry | undefined
): OfflineStatus {
  if (!template.officialTemplateName) {
    return "none";
  }

  if (cacheEntry?.status === "cached") {
    return "cached";
  }

  if (cacheEntry?.status === "stale") {
    return "stale";
  }

  if (cacheEntry?.status === "missing" || template.officialTemplateCacheable) {
    return "missing";
  }

  return "source-only";
}

function officialTemplateBadge(
  template: ProjectTemplateSummary,
  cacheEntry: OfficialTemplateCacheEntry | undefined
): { className: string; label: string; title: string } | null {
  if (!template.officialTemplateName) {
    return null;
  }

  const offlineStatus = offlineStatusForTemplate(template, cacheEntry);

  if (offlineStatus === "cached") {
    return {
      className: "template-official-source cached",
      label: "Cached offline",
      title: `${template.officialTemplateName} is available offline.`
    };
  }

  if (offlineStatus === "stale") {
    return {
      className: "template-official-source stale",
      label: "Cache stale",
      title: `${template.officialTemplateName} is cached, but its checksum no longer matches the cache index.`
    };
  }

  if (offlineStatus === "missing") {
    return {
      className: "template-official-source missing",
      label: "Cache needed",
      title: `${template.officialTemplateName} has a verified source but is not cached locally.`
    };
  }

  return {
    className: "template-official-source",
    label: "Official source",
    title: `${template.officialTemplateName} is verified but does not expose a direct public package.`
  };
}

export function TemplateDialog({
  error,
  isBusy,
  isCachingTemplates,
  isImportingGitHubTemplate,
  isImportingTemplate,
  isRefreshingCache,
  notice,
  onCacheTemplates,
  onClose,
  onCreate,
  onImportTemplateFromGitHub,
  onImportTemplateZip,
  onRefreshCache,
  templateCacheEntries,
  templates
}: TemplateDialogProps): ReactElement {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategoryFilter>("all");
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatusFilter>("all");
  const [selectedTemplateId, setSelectedTemplateId] = useState<ProjectTemplateId | null>(null);
  const cacheEntriesBySourceId = useMemo(
    () => new Map(templateCacheEntries.map((entry) => [entry.sourceId, entry])),
    [templateCacheEntries]
  );
  const offlineStatusCounts = useMemo(() => {
    const counts: Record<OfflineStatus, number> = {
      cached: 0,
      stale: 0,
      missing: 0,
      "source-only": 0,
      none: 0
    };

    for (const template of templates) {
      const cacheEntry = template.officialTemplateSourceId
        ? cacheEntriesBySourceId.get(template.officialTemplateSourceId)
        : undefined;
      counts[offlineStatusForTemplate(template, cacheEntry)] += 1;
    }

    return counts;
  }, [cacheEntriesBySourceId, templates]);
  const categoryCounts = useMemo(() => {
    const counts: Record<TemplateCategoryFilter, number> = {
      all: templates.length,
      article: 0,
      conference: 0,
      journal: 0,
      thesis: 0
    };

    for (const template of templates) {
      counts[template.category] += 1;
    }

    return counts;
  }, [templates]);
  const normalizedQuery = query.trim().toLowerCase();
  const filteredTemplates = useMemo(
    () =>
      templates.filter((template) => {
        const cacheEntry = template.officialTemplateSourceId
          ? cacheEntriesBySourceId.get(template.officialTemplateSourceId)
          : undefined;
        const matchesCategory = category === "all" || template.category === category;
        const matchesOfflineStatus =
          offlineStatus === "all" || offlineStatusForTemplate(template, cacheEntry) === offlineStatus;
        const matchesQuery = !normalizedQuery || searchableTemplateText(template).includes(normalizedQuery);
        return matchesCategory && matchesOfflineStatus && matchesQuery;
      }),
    [cacheEntriesBySourceId, category, normalizedQuery, offlineStatus, templates]
  );
  const visibleTemplates = filteredTemplates.slice(0, MAX_VISIBLE_TEMPLATES);
  const hiddenTemplateCount = Math.max(0, filteredTemplates.length - visibleTemplates.length);
  const selectedTemplate = visibleTemplates.find((template) => template.id === selectedTemplateId) ?? visibleTemplates[0] ?? null;
  const selectedCacheEntry = selectedTemplate?.officialTemplateSourceId
    ? cacheEntriesBySourceId.get(selectedTemplate.officialTemplateSourceId)
    : undefined;
  const selectedBadge = selectedTemplate ? officialTemplateBadge(selectedTemplate, selectedCacheEntry) : null;
  const isImporting = isImportingTemplate || isImportingGitHubTemplate;
  const isTemplateActionDisabled = isBusy || isCachingTemplates || isImporting || isRefreshingCache;

  return (
    <div className="settings-overlay" role="presentation">
      <section aria-labelledby="template-dialog-title" aria-modal="true" className="template-dialog" role="dialog">
        <div className="settings-dialog-heading">
          <div>
            <h2 id="template-dialog-title">New Project</h2>
            <span>Template Library</span>
          </div>
          <div className="template-dialog-actions">
            <button
              type="button"
              className="secondary-button compact"
              aria-label="Download official template cache"
              disabled={isTemplateActionDisabled}
              onClick={onCacheTemplates}
            >
              <Download size={14} />
              {isCachingTemplates ? "Caching" : "Download cache"}
            </button>
            <button
              type="button"
              className="secondary-button compact"
              aria-label="Import LaTeX template ZIP"
              disabled={isTemplateActionDisabled}
              onClick={onImportTemplateZip}
            >
              <Upload size={14} />
              {isImportingTemplate ? "Importing" : "Import ZIP"}
            </button>
            <button
              type="button"
              className="secondary-button compact"
              aria-label="Import GitHub template"
              disabled={isTemplateActionDisabled}
              onClick={onImportTemplateFromGitHub}
            >
              <Github size={14} />
              {isImportingGitHubTemplate ? "Importing" : "GitHub"}
            </button>
            <button
              type="button"
              className="secondary-button compact"
              aria-label="Refresh template cache status"
              disabled={isTemplateActionDisabled}
              onClick={onRefreshCache}
            >
              <RefreshCw size={14} />
              {isRefreshingCache ? "Checking" : "Recheck cache"}
            </button>
            <button
              type="button"
              className="icon-button compact"
              aria-label="Close templates"
              disabled={isBusy}
              onClick={onClose}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {error ? (
          <div className="settings-error" role="alert">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="settings-info" role="status">
            {notice}
          </div>
        ) : null}

        <div className="template-controls">
          <label className="template-search-field">
            <span>Search templates</span>
            <input
              type="search"
              value={query}
              placeholder="Try CIKM, SIGCOMM, A*, journal, or 4608"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </label>
          <fieldset className="template-category-field">
            <legend>Category</legend>
            <div className="template-category-filter-strip" aria-label="Template category filters">
              {TEMPLATE_CATEGORY_FILTERS.map((filter) => (
                <button
                  type="button"
                  className={category === filter.id ? "template-category-chip active" : "template-category-chip"}
                  key={filter.id}
                  aria-label={`${filter.label}, ${categoryCounts[filter.id]} templates`}
                  aria-pressed={category === filter.id}
                  onClick={() => {
                    setCategory(filter.id);
                  }}
                >
                  {filter.label}
                  <span>{categoryCounts[filter.id]}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="template-offline-field">
            <span>Offline status</span>
            <select
              value={offlineStatus}
              onChange={(event) => {
                setOfflineStatus(event.target.value as OfflineStatusFilter);
              }}
            >
              <option value="all">All</option>
              <option value="cached">Cached offline</option>
              <option value="stale">Cache stale</option>
              <option value="missing">Cache needed</option>
              <option value="source-only">Official source</option>
              <option value="none">No verified source</option>
            </select>
          </label>
        </div>

        <div className="template-result-summary">
          Showing {visibleTemplates.length} of {filteredTemplates.length} matching templates
          {templates.length !== filteredTemplates.length ? ` from ${templates.length} total` : ""}
          {hiddenTemplateCount > 0 ? ". Refine the search to narrow the list." : ""}
        </div>
        <div className="template-cache-summary" aria-label="Template offline status counts">
          <span>{offlineStatusCounts.cached} cached</span>
          <span>{offlineStatusCounts.stale} stale</span>
          <span>{offlineStatusCounts.missing} need cache</span>
          <span>{offlineStatusCounts["source-only"]} source-only</span>
          <span>{offlineStatusCounts.none} without verified source</span>
        </div>

        {visibleTemplates.length > 0 ? (
          <div className="template-browser">
            <div className="template-grid" aria-label="Project templates">
              {visibleTemplates.map((template) => {
                const cacheEntry = template.officialTemplateSourceId
                  ? cacheEntriesBySourceId.get(template.officialTemplateSourceId)
                  : undefined;
                const badge = officialTemplateBadge(template, cacheEntry);
                const isSelected = selectedTemplate?.id === template.id;

                return (
                  <article className={`template-option${isSelected ? " selected" : ""}`} key={template.id}>
                    <button
                      type="button"
                      className="template-preview-select"
                      aria-label={`Preview ${template.name}`}
                      aria-pressed={isSelected}
                      disabled={isBusy || isImporting}
                      onClick={() => {
                        setSelectedTemplateId(template.id);
                      }}
                    >
                      <span className="template-option-icon" aria-hidden="true">
                        <TemplateCategoryIcon category={template.category} size={18} />
                      </span>
                      <span className="template-option-copy">
                        <strong>{template.name}</strong>
                        <span>{template.description}</span>
                      </span>
                      <span className="template-option-meta">
                        <span>{template.category}</span>
                        {template.rank ? <span>{template.rank}</span> : null}
                        {template.venueAcronym ? <span>{template.venueAcronym}</span> : null}
                        {badge ? (
                          <span className={badge.className} title={badge.title}>
                            {badge.label}
                          </span>
                        ) : null}
                        <span>{template.fileCount} files</span>
                        <span>{template.mainFile}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="primary-button compact"
                      disabled={isBusy || isImporting}
                      aria-label={`Create ${template.name}`}
                      onClick={() => {
                        onCreate(template.id);
                      }}
                    >
                      Create
                    </button>
                  </article>
                );
              })}
            </div>
            <aside className="template-preview" aria-label="Template preview">
              {selectedTemplate ? (
                <>
                  <div className="template-preview-heading">
                    <span className="template-preview-icon" aria-hidden="true">
                      <TemplateCategoryIcon category={selectedTemplate.category} size={18} />
                    </span>
                    <div>
                      <h3>{selectedTemplate.name}</h3>
                      <p>{selectedTemplate.description}</p>
                    </div>
                  </div>
                  <div className="template-preview-meta">
                    <span>{selectedTemplate.category}</span>
                    {selectedTemplate.rank ? <span>{selectedTemplate.rank}</span> : null}
                    {selectedTemplate.venueAcronym ? <span>{selectedTemplate.venueAcronym}</span> : null}
                    {selectedBadge ? (
                      <span className={selectedBadge.className} title={selectedBadge.title}>
                        {selectedBadge.label}
                      </span>
                    ) : null}
                    <span>{selectedTemplate.fileCount} files</span>
                    <span>{selectedTemplate.mainFile}</span>
                  </div>
                  {selectedTemplate.officialTemplateName ? (
                    <dl className="template-preview-details">
                      <div>
                        <dt>Official source</dt>
                        <dd>{selectedTemplate.officialTemplateName}</dd>
                      </div>
                      <div>
                        <dt>License</dt>
                        <dd>{selectedTemplate.officialTemplateLicense ?? "Not specified"}</dd>
                      </div>
                      <div>
                        <dt>Freshness</dt>
                        <dd>
                          {selectedTemplate.officialTemplateFreshness
                            ? `${selectedTemplate.officialTemplateFreshness}${typeof selectedTemplate.officialTemplateAgeDays === "number" ? ` · ${selectedTemplate.officialTemplateAgeDays} days old` : ""}`
                            : "Unknown"}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                  <div className="template-preview-tags" aria-label="Template tags">
                    {selectedTemplate.tags.slice(0, 10).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                  <pre className="template-source-preview" aria-label={`${selectedTemplate.mainFile} preview`}>
                    <code>{selectedTemplate.previewSource ?? "% Preview unavailable for this template."}</code>
                  </pre>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={isBusy || isImporting}
                    onClick={() => {
                      onCreate(selectedTemplate.id);
                    }}
                  >
                    Create from preview
                  </button>
                </>
              ) : null}
            </aside>
          </div>
        ) : (
          <div className="template-empty" role="status">
            No templates match the current filters.
          </div>
        )}
      </section>
    </div>
  );
}
