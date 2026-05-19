import { ChevronDown, FilePlus2, FileText, Folder, FolderPlus, ListTree, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import type { DocumentSection } from "@shared/schemas/document";
import type { FileTreeNode, ProjectWorkspace } from "@shared/schemas/project";

interface ProjectTreeProps {
  activeFilePath: string | null;
  documentSections: DocumentSection[];
  fileTree: FileTreeNode[];
  onCreateDirectory: () => void;
  onCreateFile: () => void;
  onDeleteEntry: (filePath: string) => void;
  onRenameEntry: (filePath: string) => void;
  onSelectSection: (section: DocumentSection) => void;
  onSelectFile: (filePath: string) => void;
  project: ProjectWorkspace | null;
}

function filterTreeNodes(nodes: FileTreeNode[], query: string): FileTreeNode[] {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return nodes;
  }

  return nodes.flatMap((node) => {
    const children = node.children ? filterTreeNodes(node.children, normalizedQuery) : undefined;
    const isMatch = `${node.name} ${node.path}`.toLowerCase().includes(normalizedQuery);

    if (!isMatch && (!children || children.length === 0)) {
      return [];
    }

    return [
      {
        ...node,
        ...(children ? { children } : {})
      }
    ];
  });
}

function renderTreeNode(
  node: FileTreeNode,
  activeFilePath: string | null,
  onDeleteEntry: (filePath: string) => void,
  onRenameEntry: (filePath: string) => void,
  onSelectFile: (filePath: string) => void
): ReactElement {
  const isDirectory = node.kind === "directory";
  const isSelected = node.path === activeFilePath;

  return (
    <li key={node.id}>
      <div className="tree-entry">
        <button
          type="button"
          className={isSelected ? "tree-row selected" : "tree-row"}
          aria-current={isSelected ? "true" : undefined}
          disabled={isDirectory}
          onClick={() => {
            if (!isDirectory) {
              onSelectFile(node.path);
            }
          }}
        >
          {isDirectory ? <ChevronDown size={14} /> : <span className="tree-spacer" />}
          {isDirectory ? <Folder size={16} /> : <FileText size={16} />}
          <span>{node.name}</span>
        </button>
        <div className="tree-entry-actions" aria-label={`${node.path} actions`}>
          <button
            type="button"
            className="icon-button compact"
            aria-label={`Rename ${node.path}`}
            onClick={() => {
              onRenameEntry(node.path);
            }}
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            className="icon-button compact danger-icon"
            aria-label={`Delete ${node.path}`}
            onClick={() => {
              onDeleteEntry(node.path);
            }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      {node.children && node.children.length > 0 ? (
        <ul className="tree-list nested">
          {node.children.map((child) =>
            renderTreeNode(child, activeFilePath, onDeleteEntry, onRenameEntry, onSelectFile)
          )}
        </ul>
      ) : null}
    </li>
  );
}

export function ProjectTree({
  activeFilePath,
  documentSections,
  fileTree,
  onCreateDirectory,
  onCreateFile,
  onDeleteEntry,
  onRenameEntry,
  onSelectSection,
  onSelectFile,
  project
}: ProjectTreeProps): ReactElement {
  const [query, setQuery] = useState("");
  const filteredFileTree = useMemo(() => filterTreeNodes(fileTree, query), [fileTree, query]);

  return (
    <aside className="project-tree" aria-label="Project files">
      <div className="panel-heading">
        <h2>Project</h2>
        <div className="panel-actions">
          <button
            type="button"
            className="icon-button compact"
            aria-label="Create project file"
            disabled={!project}
            title="New file"
            onClick={onCreateFile}
          >
            <FilePlus2 size={15} />
          </button>
          <button
            type="button"
            className="icon-button compact"
            aria-label="Create project folder"
            disabled={!project}
            title="New folder"
            onClick={onCreateDirectory}
          >
            <FolderPlus size={15} />
          </button>
        </div>
      </div>

      <div className="project-meta">
        <strong>{project?.name ?? "No project open"}</strong>
        <span>{project?.mainFile ?? "Create or open a local LaTeX project"}</span>
      </div>

      <label className="tree-search-field">
        <Search size={14} />
        <span>Search files</span>
        <input
          type="search"
          value={query}
          disabled={!project}
          placeholder="main, section, bib..."
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </label>

      {filteredFileTree.length > 0 ? (
        <ul className="tree-list">
          {filteredFileTree.map((entry) =>
            renderTreeNode(entry, activeFilePath, onDeleteEntry, onRenameEntry, onSelectFile)
          )}
        </ul>
      ) : (
        <div className="empty-panel">
          {fileTree.length > 0
            ? "No project files match the current search."
            : "Project files will appear here after you create or open a project."}
        </div>
      )}

      <div className="outline-heading">
        <ListTree size={15} />
        <h3>Outline</h3>
      </div>

      {documentSections.length > 0 ? (
        <ul className="outline-list">
          {documentSections.map((section) => (
            <li key={section.id}>
              <button
                type="button"
                className="outline-row"
                style={{ paddingLeft: `${Math.max(0, section.level - 3) * 12 + 8}px` }}
                onClick={() => {
                  onSelectSection(section);
                }}
              >
                <span>{section.title}</span>
                <small>{section.filePath}:{section.line}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-panel">The document outline appears after indexing sections.</div>
      )}
    </aside>
  );
}
