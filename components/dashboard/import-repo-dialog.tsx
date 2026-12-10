"use client";

import { useEffect, useState } from "react";
import { Github, Loader2 } from "lucide-react";
import { createProjectFromImport, guessTemplate } from "@/lib/projects";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/inputs";
import { toast } from "@/lib/toast";

interface ImportResponse {
  repo?: string;
  branch?: string;
  files?: Array<{ path: string; content: string }>;
  warnings?: string[];
  error?: string;
}

export function ImportRepoDialog({
  open,
  onClose,
  onImported,
  providerToken,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (projectId: string) => void;
  providerToken: string | null;
}) {
  const [repo, setRepo] = useState("");
  const [branch, setBranch] = useState("");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRepo("");
      setBranch("");
      setToken("");
      setError(null);
      setBusy(false);
      setShowToken(false);
    }
  }, [open]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!repo.trim()) {
      setError("Enter a repository as owner/name or paste a GitHub URL.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/github/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repo.trim(),
          branch: branch.trim() || undefined,
          token: token.trim() || providerToken || undefined,
        }),
      });
      const json = (await response.json()) as ImportResponse;
      if (!response.ok || !json.files || !json.repo || !json.branch) {
        throw new Error(json.error ?? "Import failed.");
      }
      const projectId = await createProjectFromImport({
        name: json.repo.split("/").pop() ?? "Imported project",
        repo: json.repo,
        branch: json.branch,
        template: guessTemplate(json.files),
        files: json.files,
      });
      for (const warning of json.warnings ?? []) toast.warning(warning);
      toast.success(`Imported ${json.repo} · ${json.files.length} files`);
      onImported(projectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title="Import from GitHub"
      description="Pull a public or private repository into a new workspace."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Github className="h-4 w-4" />}
            {busy ? "Importing…" : "Import repository"}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4 pb-1">
        <div>
          <Label htmlFor="repo">Repository</Label>
          <Input
            id="repo"
            autoFocus
            autoCapitalize="none"
            spellCheck={false}
            value={repo}
            onChange={(event) => setRepo(event.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            disabled={busy}
          />
        </div>
        <div>
          <Label htmlFor="branch">Branch (optional)</Label>
          <Input
            id="branch"
            autoCapitalize="none"
            spellCheck={false}
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
            placeholder="Default branch"
            disabled={busy}
          />
        </div>

        <div className="rounded-xl border border-line bg-canvas px-3 py-2.5 text-[12px] leading-relaxed text-muted">
          <div className="flex items-center justify-between gap-2">
            <span>
              {providerToken
                ? "GitHub account connected — private repositories are available."
                : "Public repos import without a token. Add a fine-grained token for private repos."}
            </span>
            <button
              type="button"
              onClick={() => setShowToken((value) => !value)}
              className="focus-ring min-h-11 shrink-0 rounded-lg px-3 text-[12px] font-medium text-accent hover:bg-raised"
            >
              {showToken ? "Hide" : "Use token"}
            </button>
          </div>
          {showToken ? (
            <div className="mt-2.5">
              <Label htmlFor="gh-token" className="mb-1">
                GitHub token
              </Label>
              <Input
                id="gh-token"
                type="password"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder={providerToken ? "Using connected GitHub account" : "ghp_… or github_pat_…"}
                disabled={busy}
                autoComplete="off"
              />
              <p className="mt-1.5 text-[11px] text-faint">
                Sent only to the import route for this request; not stored.
              </p>
            </div>
          ) : null}
        </div>

        {busy ? (
          <p className="rounded-lg border border-line bg-raised px-3 py-2 text-[12px] text-muted">
            Downloading repository archive and preparing files. Large repos can take a moment.
          </p>
        ) : null}
        {error ? (
          <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[12.5px] leading-relaxed text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
