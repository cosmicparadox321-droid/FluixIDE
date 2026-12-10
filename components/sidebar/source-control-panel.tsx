"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDot,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  Github,
  Loader2,
  RefreshCw,
  Settings2,
  Sparkles,
  Upload,
} from "lucide-react";
import type { DiffRow, GitChange } from "@/lib/types";
import { computeChanges, countLines, diffLines } from "@/lib/diff";
import { buildSnapshot, useWorkspace } from "@/store/workspace";
import { useSession } from "@/hooks/use-session";
import { buildMockCommitMessage } from "@/lib/ai/prompt";
import {
  getStoredGitHubToken,
  resolveGitHubToken,
  setStoredGitHubToken,
} from "@/lib/github-token";
import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/inputs";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/lib/toast";
import { cn, downloadBlob } from "@/lib/utils";

interface CommitResponse {
  commitSha?: string;
  url?: string;
  branch?: string;
  error?: string;
  conflict?: boolean;
  needsAuth?: boolean;
}

interface ImportResponse {
  repo?: string;
  branch?: string;
  files?: Array<{ path: string; content: string }>;
  warnings?: string[];
  error?: string;
}

function DiffViewer({ change }: { change: GitChange }) {
  const rows = useMemo<DiffRow[]>(() => {
    const oldLines = change.oldContent.split("\n");
    const newLines = change.newContent.split("\n");
    if (oldLines.length > 800 || newLines.length > 800) {
      return [
        ...oldLines.slice(0, 800).map((text, i) => ({ type: "del" as const, text, oldLine: i + 1 })),
        ...newLines.slice(0, 800).map((text, i) => ({ type: "add" as const, text, newLine: i + 1 })),
      ];
    }
    return diffLines(change.oldContent, change.newContent);
  }, [change]);

  return (
    <div className="max-h-64 overflow-auto border-t border-line code-scroll">
      {rows.map((row, index) => (
        <div
          key={index}
          className={cn(
            "flex gap-2 whitespace-pre-wrap break-words px-2 py-0.5",
            row.type === "add" ? "diff-add" : row.type === "del" ? "diff-del" : "",
          )}
        >
          <span className="w-8 shrink-0 select-none text-right text-[9.5px] text-faint">
            {row.oldLine ?? ""}
          </span>
          <span className="w-8 shrink-0 select-none text-right text-[9.5px] text-faint">
            {row.newLine ?? ""}
          </span>
          <span
            className={cn(
              "shrink-0 select-none",
              row.type === "add" ? "text-success" : row.type === "del" ? "text-danger" : "text-faint",
            )}
          >
            {row.type === "add" ? "+" : row.type === "del" ? "−" : " "}
          </span>
          <span
            className={cn(
              "min-w-0 flex-1",
              row.type === "add" ? "text-ink/90" : row.type === "del" ? "text-muted" : "text-muted",
            )}
          >
            {row.text || " "}
          </span>
        </div>
      ))}
    </div>
  );
}

export function SourceControlPanel() {
  const project = useWorkspace((state) => state.project);
  const files = useWorkspace((state) => state.files);
  const commitMessage = useWorkspace((state) => state.commitMessage);
  const setCommitMessage = useWorkspace((state) => state.setCommitMessage);
  const markCommitted = useWorkspace((state) => state.markCommitted);
  const setGithubTarget = useWorkspace((state) => state.setGithubTarget);
  const replaceFilesFromGitHub = useWorkspace((state) => state.replaceFilesFromGitHub);
  const settings = useWorkspace((state) => state.settings);
  const { providerToken } = useSession();

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pushing, setPushing] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [pullConfirm, setPullConfirm] = useState(false);
  const [repoValue, setRepoValue] = useState("");
  const [branchValue, setBranchValue] = useState("main");
  const [tokenValue, setTokenValue] = useState("");
  const [storedToken, setStoredToken] = useState<string | null>(null);
  const [lastCommit, setLastCommit] = useState<{ url: string; sha: string } | null>(null);

  useEffect(() => {
    setStoredToken(getStoredGitHubToken());
  }, []);

  const changes = useMemo(
    () => computeChanges(files, project?.snapshot ?? null),
    [files, project?.snapshot],
  );
  const additions = changes.filter((change) => change.status === "added").length;
  const modifications = changes.filter((change) => change.status === "modified").length;
  const deletions = changes.filter((change) => change.status === "deleted").length;
  const hasGithub = Boolean(project?.githubRepo);
  const hasToken = Boolean(providerToken || storedToken);

  useEffect(() => {
    setRepoValue(project?.githubRepo ?? "");
    setBranchValue(project?.githubBranch ?? "main");
  }, [project?.githubRepo, project?.githubBranch]);

  function openTargetDialog() {
    setRepoValue(project?.githubRepo ?? "");
    setBranchValue(project?.githubBranch ?? "main");
    setTokenValue("");
    setTargetOpen(true);
  }

  async function saveTarget(event: React.FormEvent) {
    event.preventDefault();
    const repo = repoValue.trim();
    if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
      toast.error("Use the owner/name repository format.");
      return;
    }
    try {
      if (tokenValue.trim()) {
        setStoredGitHubToken(tokenValue.trim());
        setStoredToken(tokenValue.trim());
      }
      await setGithubTarget(repo, branchValue.trim() || "main");
      setTargetOpen(false);
      toast.success(repo ? `Push target set to ${repo}` : "Repository disconnected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save repository settings");
    }
  }

  async function handleCommit() {
    if (!project || pushing) return;
    if (changes.length === 0) {
      toast.info("Nothing to commit.");
      return;
    }
    const message =
      commitMessage.trim() || buildMockCommitMessage(changes.map((change) => change.path));
    setPushing(true);
    try {
      if (!hasGithub) {
        await markCommitted(buildSnapshot(files));
        setCommitMessage("");
        toast.success("Committed locally. Connect a repository to push to GitHub.");
        return;
      }
      const token = (await resolveGitHubToken()) || "";
      if (!token) {
        toast.error("Add a GitHub token or sign in with GitHub to push.");
        openTargetDialog();
        return;
      }
      const response = await fetch("/api/github/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: project.githubRepo,
          branch: project.githubBranch || "main",
          token,
          message,
          files: changes
            .filter((change) => change.status !== "deleted")
            .map((change) => ({ path: change.path, content: change.newContent })),
          deletions: changes
            .filter((change) => change.status === "deleted")
            .map((change) => change.path),
        }),
      });
      const json = (await response.json()) as CommitResponse;
      if (!response.ok || !json.commitSha) {
        if (json.needsAuth) openTargetDialog();
        throw new Error(json.error ?? "Push failed");
      }
      await markCommitted(
        buildSnapshot(files),
        project.githubRepo ?? undefined,
        json.branch ?? project.githubBranch ?? "main",
      );
      if (json.url) setLastCommit({ url: json.url, sha: json.commitSha.slice(0, 7) });
      toast.success(`Pushed to ${project.githubRepo} · ${json.commitSha.slice(0, 7)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Commit failed");
    } finally {
      setPushing(false);
    }
  }

  async function generateMessage() {
    if (generating || changes.length === 0) {
      if (changes.length === 0) toast.info("No changes to describe.");
      return;
    }
    setGenerating(true);
    try {
      const diffSummary = changes
        .slice(0, 15)
        .map((change) => {
          const oldLines = countLines(change.oldContent);
          const newLines = countLines(change.newContent);
          return `${change.path} — ${change.status} (${oldLines} → ${newLines} lines)`;
        })
        .join("\n");
      const response = await fetch("/api/ai/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paths: changes.map((change) => change.path),
          diffSummary,
          instruction: commitMessage,
          model: settings.aiModel === "auto" ? undefined : settings.aiModel,
        }),
      });
      const json = (await response.json()) as {
        message?: string;
        fallback?: boolean;
        error?: string;
      };
      if (!response.ok || !json.message) throw new Error(json.error ?? "Could not generate a message");
      setCommitMessage(json.message);
      toast.success(json.fallback ? "Commit message generated locally" : "Commit message generated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not generate a message");
    } finally {
      setGenerating(false);
    }
  }

  async function handlePull() {
    if (!project?.githubRepo || pulling) return;
    setPulling(true);
    try {
      const token = await resolveGitHubToken();
      const response = await fetch("/api/github/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: project.githubRepo,
          branch: project.githubBranch || "main",
          token: token ?? undefined,
        }),
      });
      const json = (await response.json()) as ImportResponse;
      if (!response.ok || !json.files || !json.branch) {
        throw new Error(json.error ?? "Pull failed");
      }
      await replaceFilesFromGitHub(json.files, json.branch);
      for (const warning of json.warnings ?? []) toast.warning(warning);
      setPullConfirm(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pull failed");
    } finally {
      setPulling(false);
    }
  }

  function statusBadge(status: GitChange["status"]) {
    return (
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[9.5px] font-bold",
          status === "added"
            ? "bg-success/15 text-success"
            : status === "deleted"
              ? "bg-danger/15 text-danger"
              : "bg-warning/15 text-warning",
        )}
        title={status}
      >
        {status === "added" ? "A" : status === "deleted" ? "D" : "M"}
      </span>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-1 px-3">
        <span className="panel-label flex-1">Source control</span>
        <button
          type="button"
          aria-label="Repository settings"
          title="Repository settings"
          onClick={openTargetDialog}
          className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
        >
          <Settings2 className="h-[17px] w-[17px]" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <div className="mx-2.5 rounded-xl border border-line bg-canvas p-2.5">
          {hasGithub ? (
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-ink">
                <Github className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={openTargetDialog}
                  className="focus-ring flex min-h-11 w-full items-center truncate rounded text-left text-[12px] font-medium text-ink hover:underline"
                  title={project?.githubRepo ?? ""}
                >
                  {project?.githubRepo}
                </button>
                <button
                  type="button"
                  onClick={openTargetDialog}
                  className="focus-ring flex min-h-11 items-center gap-1 rounded px-1 text-[10.5px] text-muted hover:text-ink"
                >
                  <GitBranch className="h-3 w-3" />
                  {project?.githubBranch || "main"}
                  <ChevronDown className="h-3 w-3" />
                </button>
              </div>
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  hasToken ? "bg-success" : "bg-warning",
                )}
                title={hasToken ? "GitHub credentials available" : "Add a token to push"}
              />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-muted">
                <Github className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-ink">No repository connected</p>
                <p className="text-[10.5px] text-faint">Push your work to GitHub</p>
              </div>
              <Button variant="secondary" size="sm" onClick={openTargetDialog}>
                Connect
              </Button>
            </div>
          )}
          {hasGithub ? (
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => setPullConfirm(true)}
                disabled={pulling}
                className="focus-ring flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line text-[11px] font-medium text-muted hover:bg-raised hover:text-ink disabled:opacity-50"
              >
                {pulling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowDownToLine className="h-3.5 w-3.5" />}
                Pull
              </button>
              <button
                type="button"
                onClick={openTargetDialog}
                className="focus-ring flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line text-[11px] font-medium text-muted hover:bg-raised hover:text-ink"
              >
                <GitBranch className="h-3.5 w-3.5" />
                Branch
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-3 px-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Commit message
            </h3>
            <button
              type="button"
              aria-label="Generate commit message with AI"
              title="Generate with AI"
              onClick={() => void generateMessage()}
              disabled={generating || changes.length === 0}
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-accent hover:bg-raised disabled:opacity-40"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            </button>
          </div>
          <Textarea
            rows={2}
            value={commitMessage}
            onChange={(event) => setCommitMessage(event.target.value)}
            placeholder="Describe your changes…"
            className="mt-1.5 min-h-[64px] text-[12.5px]"
            maxLength={500}
          />
          <Button
            variant="primary"
            size="lg"
            className="mt-2 w-full"
            onClick={() => void handleCommit()}
            disabled={pushing || changes.length === 0}
          >
            {pushing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : hasGithub ? (
              <Upload className="h-4 w-4" />
            ) : (
              <GitCommitHorizontal className="h-4 w-4" />
            )}
            {hasGithub ? "Commit & Push" : "Commit locally"}
          </Button>
          {lastCommit ? (
            <a
              href={lastCommit.url}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-success/25 bg-success/10 px-2 text-[11px] font-medium text-success"
            >
              Pushed {lastCommit.sha}
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>

        <div className="mt-4 px-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Changes
            </h3>
            <span className="flex items-center gap-1.5 text-[10px] text-faint">
              {changes.length > 0 ? (
                <>
                  {additions > 0 ? <span className="text-success">{additions}A</span> : null}
                  {modifications > 0 ? <span className="text-warning">{modifications}M</span> : null}
                  {deletions > 0 ? <span className="text-danger">{deletions}D</span> : null}
                </>
              ) : null}
              <button
                type="button"
                title="Refresh changes"
                aria-label="Refresh changes"
                className="focus-ring flex h-11 w-11 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-ink"
                onClick={() => setExpanded(new Set())}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </span>
          </div>

          {changes.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-line px-3 py-6 text-center">
              <Check className="mx-auto h-5 w-5 text-success" />
              <p className="mt-2 text-[12px] font-medium text-ink">Working tree clean</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-faint">
                Edit a file to see changes here before committing.
              </p>
            </div>
          ) : (
            <div className="mt-1.5 space-y-1">
              {changes.map((change) => {
                const isOpen = expanded.has(change.path);
                return (
                  <div
                    key={change.path}
                    className="overflow-hidden rounded-lg border border-line bg-canvas"
                  >
                    <div className="flex min-h-11 items-center gap-1 pr-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpanded((current) => {
                            const next = new Set(current);
                            if (next.has(change.path)) next.delete(change.path);
                            else next.add(change.path);
                            return next;
                          })
                        }
                        aria-expanded={isOpen}
                        className="focus-ring flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-faint" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint" />
                        )}
                        {statusBadge(change.status)}
                        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink">
                          {change.path}
                        </span>
                      </button>
                      <ActionMenu
                        label={`Actions for ${change.path}`}
                        items={[
                          {
                            label: "Open file",
                            icon: <FileCode2 className="h-4 w-4" />,
                            onSelect: () => {
                              const file = files.find((item) => item.path === change.path);
                              if (file) useWorkspace.getState().openFile(file.path);
                            },
                            disabled: change.status === "deleted",
                          },
                          {
                            label: downloadLabel(),
                            icon: <FileCode2 className="h-4 w-4" />,
                            onSelect: () => {
                              downloadBlob(
                                new Blob([change.newContent], { type: "text/plain;charset=utf-8" }),
                                change.path.split("/").pop() ?? "file.txt",
                              );
                            },
                          },
                        ]}
                      />
                    </div>
                    {isOpen ? <DiffViewer change={change} /> : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-start gap-2 px-3 text-[10.5px] leading-relaxed text-faint">
          <CircleDot className="mt-0.5 h-3 w-3 shrink-0" />
          <span>
            {project?.snapshot
              ? "Diffs compare your workspace against the last committed snapshot."
              : "No baseline yet — all files appear as new. Commit once to establish a baseline."}
          </span>
        </div>
      </div>

      <Modal
        open={targetOpen}
        onClose={() => setTargetOpen(false)}
        title="GitHub push target"
        description="Connect a repository and branch. The token stays on this device."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTargetOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveTarget}>
              Save target
            </Button>
          </>
        }
      >
        <form onSubmit={saveTarget} className="space-y-4 pb-1">
          <div>
            <Label htmlFor="target-repo">Repository</Label>
            <Input
              id="target-repo"
              value={repoValue}
              onChange={(event) => setRepoValue(event.target.value)}
              placeholder="owner/repo"
              spellCheck={false}
              autoCapitalize="none"
            />
          </div>
          <div>
            <Label htmlFor="target-branch">Branch</Label>
            <Input
              id="target-branch"
              value={branchValue}
              onChange={(event) => setBranchValue(event.target.value)}
              placeholder="main"
              spellCheck={false}
              autoCapitalize="none"
            />
            <p className="mt-1 text-[10.5px] text-faint">
              Missing branches are created on first push.
            </p>
          </div>
          <div>
            <Label htmlFor="target-token">GitHub token</Label>
            <Input
              id="target-token"
              type="password"
              value={tokenValue}
              onChange={(event) => setTokenValue(event.target.value)}
              placeholder={
                providerToken
                  ? "Connected GitHub account is available"
                  : storedToken
                    ? "Saved token available — enter to replace"
                    : "ghp_… (repo scope)"
              }
              autoComplete="off"
            />
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-[10.5px] leading-relaxed text-faint">
                {providerToken
                  ? "You are signed in with GitHub; a token is optional."
                  : "Needed for pushes and private pull requests."}
              </p>
              {storedToken ? (
                <button
                  type="button"
                  onClick={() => {
                    setStoredGitHubToken("");
                    setStoredToken(null);
                    toast.success("Saved token removed");
                  }}
                  className="focus-ring flex min-h-11 shrink-0 items-center rounded px-2.5 text-[10.5px] text-danger hover:bg-danger/10"
                >
                  Remove saved
                </button>
              ) : null}
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={pullConfirm}
        onClose={() => setPullConfirm(false)}
        title="Pull from GitHub?"
        description="This replaces workspace files with the remote branch contents. Unpushed local changes may be overwritten."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPullConfirm(false)} disabled={pulling}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handlePull()} disabled={pulling}>
              {pulling ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowDownToLine className="h-4 w-4" />}
              Pull changes
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-ink">
          <CircleDot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
          <span>
            {changes.length > 0
              ? `You have ${changes.length} uncommitted change${changes.length === 1 ? "" : "s"}. Consider committing before pulling.`
              : "The working tree is clean. Pulling keeps your workspace in sync."}
          </span>
        </div>
      </Modal>
    </div>
  );
}

function downloadLabel(): string {
  return "Download file";
}
