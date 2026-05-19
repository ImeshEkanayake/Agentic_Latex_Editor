import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GitStatus } from "@shared/schemas/git";
import { GitPanel } from "./GitPanel";

const repositoryStatus: GitStatus = {
  rootPath: "/tmp/paper",
  isGitAvailable: true,
  isRepository: true,
  branch: "main",
  ahead: 1,
  behind: 0,
  hasConflicts: false,
  files: [
    {
      path: "main.tex",
      previousPath: null,
      indexStatus: "",
      workingTreeStatus: "M",
      kind: "modified"
    }
  ],
  remotes: [{ name: "origin", url: "https://github.com/example/paper.git" }],
  history: [
    {
      hash: "a".repeat(40),
      shortHash: "aaaaaaaaaa",
      author: "Ada",
      date: "2026-05-19",
      subject: "Initial paper draft"
    }
  ],
  message: null
};

function renderGitPanel(overrides: Partial<Parameters<typeof GitPanel>[0]> = {}) {
  return render(
    <GitPanel
      activeFilePath="main.tex"
      error={null}
      gitDiff={null}
      gitStatus={repositoryStatus}
      isBusy={false}
      notice={null}
      onBranch={vi.fn()}
      onClose={vi.fn()}
      onCommit={vi.fn()}
      onInitialize={vi.fn()}
      onPull={vi.fn()}
      onPush={vi.fn()}
      onRefresh={vi.fn()}
      onRestore={vi.fn()}
      onSelectDiff={vi.fn()}
      onSetRemote={vi.fn()}
      {...overrides}
    />
  );
}

describe("GitPanel", () => {
  it("initializes Git when the project is not a repository", () => {
    const onInitialize = vi.fn();

    renderGitPanel({
      gitStatus: {
        ...repositoryStatus,
        isRepository: false,
        branch: null,
        files: [],
        history: [],
        remotes: []
      },
      onInitialize
    });

    fireEvent.click(screen.getByRole("button", { name: "Initialize Git" }));

    expect(onInitialize).toHaveBeenCalledTimes(1);
  });

  it("selects diffs, commits changes, connects a remote, and restores history", () => {
    const onCommit = vi.fn();
    const onRestore = vi.fn();
    const onSelectDiff = vi.fn();
    const onSetRemote = vi.fn();

    renderGitPanel({
      onCommit,
      onRestore,
      onSelectDiff,
      onSetRemote
    });

    const changedFileButton = screen.getByText("main.tex").closest("button");
    expect(changedFileButton).not.toBeNull();
    fireEvent.click(changedFileButton!);
    fireEvent.change(screen.getByRole("textbox", { name: "Commit message" }), {
      target: { value: "Save revision" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Commit Changes" }));
    fireEvent.change(screen.getByRole("textbox", { name: "GitHub remote URL" }), {
      target: { value: "https://github.com/example/revision.git" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Connect GitHub" }));
    fireEvent.click(screen.getByRole("button", { name: "Restore File" }));

    expect(onSelectDiff).toHaveBeenCalledWith("main.tex");
    expect(onCommit).toHaveBeenCalledWith("Save revision");
    expect(onSetRemote).toHaveBeenCalledWith("https://github.com/example/revision.git");
    expect(onRestore).toHaveBeenCalledWith("a".repeat(40), "main.tex");
  });
});
