"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Cloud,
  Download,
  FileCode2,
  FileText,
  Github,
  LayoutTemplate,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Sparkles,
  Terminal,
  Trash2,
} from "lucide-react";
import type { Project, ProjectTemplate } from "@/lib/types";
import { listProjects } from "@/lib/repository";
import {
  duplicateProject,
  ensureDemoProject,
  removeProject,
  renameProject,
} from "@/lib/projects";
import { hasSeenDemo } from "@/lib/local-store";
import { useSession } from "@/hooks/use-session";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { ActionMenu } from "@/components/ui/action-menu";
import { Modal } from "@/components/ui/modal";
import { Input, Label } from "@/components/ui/inputs";
import { NewProjectDialog } from "@/components/dashboard/new-project-dialog";
import { ImportRepoDialog } from "@/components/dashboard/import-repo-dialog";
import { toast } from "@/lib/toast";
import { cn, timeAgo } from "@/lib/utils";

const TEMPLATE_META: Record<
  ProjectTemplate,
  { label: string; icon: React.ReactNode; tint: string }
> = {
  html: {
    label: "HTML / CSS / JS",
    icon: <LayoutTemplate className="h-[18px] w-[18px]" />,
    tint: "bg-[#E8743B]/12 text-[#E8743B]",
  },
  python: {
    label: "Python",
    icon: <Terminal className="h-[18px] w-[18px]" />,
    tint: "bg-[#57A6D9]/12 text-[#57A6D9]",
  },
  node: {
    label: "Node",
    icon: <FileCode2 className="h-[18px] w-[18px]" />,
    tint: "bg-[#5FBF7F]/12 text-[#5FBF7F]",
  },
  blank: {
    label: "Blank",
    icon: <FileText className="h-[18px] w-[18px]" />,
    tint: "bg-ink/8 text-muted",
  },
};

function ProjectCard({
  project,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
}: {
  project: Project;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const meta = TEMPLATE_META[project.template] ?? TEMPLATE_META.blank;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent/35">
      <button
        type="button"
        onClick={onOpen}
        className="focus-ring flex min-h-[118px] w-full flex-col items-start gap-3 p-4 pr-14 text-left"
      >
        <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", meta.tint)}>
          {meta.icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14.5px] font-semibold tracking-tight text-ink">
            {project.name}
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-muted">
            {project.githubRepo ? (
              <span className="inline-flex items-center gap-1">
                <Github className="h-3 w-3" />
                {project.githubRepo}
              </span>
            ) : (
              meta.label
            )}
          </span>
        </span>
      </button>
      <div className="absolute right-1.5 top-1.5">
        <ActionMenu
          label={`Actions for ${project.name}`}
          items={[
            { label: "Rename", icon: <Pencil className="h-4 w-4" />, onSelect: onRename },
            { label: "Duplicate", icon: <FileText className="h-4 w-4" />, onSelect: onDuplicate },
            { label: "Delete", icon: <Trash2 className="h-4 w-4" />, onSelect: onDelete, danger: true },
          ]}
        />
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-line px-3">
        <span className="text-[11.5px] text-faint">{timeAgo(project.updatedAt)}</span>
        <button
          type="button"
          onClick={onOpen}
          className="focus-ring flex min-h-11 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-muted transition-colors hover:text-accent"
        >
          Open
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}

function EditorMock() {
  return (
    <div className="relative hidden select-none lg:block" aria-hidden>
      <div className="overflow-hidden rounded-2xl border border-line bg-canvas shadow-soft">
        <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2.5">
          <span className="h-2 w-2 rounded-full bg-ink/15" />
          <span className="h-2 w-2 rounded-full bg-ink/15" />
          <span className="h-2 w-2 rounded-full bg-ink/15" />
          <span className="ml-2 rounded-md bg-raised px-2.5 py-1 font-mono text-[10px] text-muted">
            index.html
          </span>
        </div>
        <div className="space-y-2 px-4 py-5 font-mono text-[10px] leading-relaxed">
          {[
            ["#748CFF", "28%"],
            ["#8B95A3", "44%"],
            ["#7FB08A", "62%"],
            ["#BFA46A", "50%"],
            ["#8B95A3", "34%"],
            ["#748CFF", "58%"],
            ["#7FB08A", "71%"],
            ["#8B95A3", "24%"],
          ].map(([color, width], index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="w-3 text-right text-[9px] text-faint">{index + 1}</span>
              <span className="flex-1">
                <span
                  className="block h-2 rounded-sm opacity-80"
                  style={{ width, background: color }}
                />
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute -bottom-7 -left-6 w-[270px] rounded-xl border border-line bg-surface p-3 shadow-lift">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-ink">
          <Sparkles className="h-3 w-3 text-accent" />
          AI proposed edit
          <span className="ml-auto rounded-full bg-accent-soft px-1.5 py-0.5 text-[8.5px] font-medium text-accent">
            review
          </span>
        </div>
        <div className="mt-2 space-y-1 font-mono text-[9px]">
          <div className="diff-del rounded px-1.5 py-0.5 text-muted">- const theme = &quot;neon&quot;</div>
          <div className="diff-add rounded px-1.5 py-0.5 text-ink">+ const theme = &quot;minimal&quot;</div>
        </div>
        <div className="mt-2 flex gap-1.5">
          <span className="rounded-md bg-accent px-2 py-1 text-[9px] font-medium text-white dark:text-[#090c10]">
            Accept
          </span>
          <span className="rounded-md border border-line px-2 py-1 text-[9px] text-muted">Reject</span>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: sessionLoading, providerToken, configured, signOut } = useSession();
  const { canInstall, install } = useInstallPrompt();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoadingProjects(true);
    setLoadError(null);
    try {
      let items = await listProjects();
      if (!user && items.length === 0 && !hasSeenDemo()) {
        await ensureDemoProject();
        items = await listProjects();
      }
      setProjects(items);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load projects.");
    } finally {
      setLoadingProjects(false);
    }
  }, [user]);

  useEffect(() => {
    if (sessionLoading) return;
    void load();
  }, [sessionLoading, load]);

  const openProject = useCallback(
    (id: string) => {
      router.push(`/workspace/${id}`);
    },
    [router],
  );

  const userLabel = user?.email ?? "Account";
  const initial = (user?.user_metadata?.name as string | undefined)?.trim()?.[0]?.toUpperCase()
    ?? userLabel[0]?.toUpperCase()
    ?? "U";

  const sortedProjects = useMemo(
    () => [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [projects],
  );

  async function handleRename(event: React.FormEvent) {
    event.preventDefault();
    if (!renameTarget || renameBusy) return;
    setRenameBusy(true);
    try {
      const updated = await renameProject(renameTarget, renameValue);
      setProjects((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      setRenameTarget(null);
      toast.success("Project renamed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Rename failed");
    } finally {
      setRenameBusy(false);
    }
  }

  async function handleDuplicate(project: Project) {
    try {
      await duplicateProject(project);
      toast.success("Project duplicated");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Duplicate failed");
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await removeProject(deleteTarget.id);
      setProjects((items) => items.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success("Project deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      toast.success("Signed out");
      setProjects([]);
      void load();
    } catch {
      toast.error("Could not sign out");
    }
  }

  async function handleInstall() {
    const accepted = await install();
    if (accepted) toast.success("Fluixide installed");
  }

  return (
    <div className="min-h-[100dvh] overflow-y-auto bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" className="focus-ring flex h-11 items-center rounded-lg pr-2" aria-label="Fluixide home">
            <Wordmark />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            {canInstall ? (
              <Button variant="ghost" size="md" onClick={handleInstall} className="hidden sm:inline-flex">
                <Download className="h-4 w-4" />
                Install app
              </Button>
            ) : null}
            <ThemeToggle />
            {sessionLoading ? null : user ? (
              <>
                <span className="ml-1 hidden max-w-[180px] truncate text-[12.5px] text-muted md:block">
                  {userLabel}
                </span>
                <ActionMenu
                  label="Account menu"
                  trigger={
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">
                      {initial}
                    </span>
                  }
                  items={[
                    {
                      label: "Sign out",
                      icon: <LogOut className="h-4 w-4" />,
                      onSelect: handleSignOut,
                    },
                  ]}
                />
              </>
            ) : (
              <Link
                href="/login"
                className="focus-ring ml-1 inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-3.5 text-[13px] font-medium text-white transition-colors hover:brightness-105 dark:text-[#090c10]"
              >
                <LogIn className="h-4 w-4" />
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
        <section className="relative overflow-hidden rounded-[24px] border border-line bg-surface">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(70% 80% at 10% 0%, rgb(var(--accent) / 0.10), transparent 60%), radial-gradient(50% 60% at 100% 100%, rgb(var(--accent) / 0.06), transparent 70%)",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.035]"
            style={{
              backgroundImage:
                "linear-gradient(rgb(var(--ink)) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--ink)) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />
          <div className="relative grid gap-10 p-6 sm:p-9 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:p-11">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/70 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {configured && !user ? "Guest workspace" : "AI-native cloud IDE"}
              </span>
              <h1 className="mt-4 text-[34px] font-semibold leading-[1.05] tracking-[-0.045em] text-ink sm:text-[44px]">
                Write code anywhere.
                <br />
                <span className="text-accent">Ship it in a tap.</span>
              </h1>
              <p className="mt-4 max-w-md text-[14px] leading-relaxed text-muted sm:text-[15px]">
                A touch-first IDE with AI diffs, live preview and one-tap GitHub
                commits. Built to feel natural on a phone, powerful on a desktop.
              </p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Button variant="primary" size="lg" onClick={() => setNewOpen(true)}>
                  <Plus className="h-[18px] w-[18px]" />
                  New project
                </Button>
                <Button variant="secondary" size="lg" onClick={() => setImportOpen(true)}>
                  <Github className="h-[18px] w-[18px]" />
                  Import repository
                </Button>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[11.5px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-accent" /> One-tap AI diffs
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-accent" /> Realtime sync
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Download className="h-3.5 w-3.5 text-accent" /> Installable PWA
                </span>
              </div>
            </div>
            <EditorMock />
          </div>
        </section>

        {configured && !user && !sessionLoading ? (
          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-line bg-surface px-4 py-3 sm:flex-row sm:items-center">
            <Cloud className="hidden h-4 w-4 shrink-0 text-accent sm:block" />
            <p className="flex-1 text-[12.5px] leading-relaxed text-muted">
              You&apos;re in local guest mode. Sign in to sync projects across devices and
              push to GitHub.
            </p>
            <Link
              href="/login"
              className="focus-ring inline-flex h-10 items-center justify-center gap-1.5 self-start rounded-lg border border-line px-3 text-[12.5px] font-medium text-ink hover:bg-raised"
            >
              Sign in
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}

        <section className="mt-9">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">
                {user ? "Your projects" : "Projects on this device"}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-muted">
                {loadingProjects
                  ? "Loading…"
                  : `${sortedProjects.length} ${sortedProjects.length === 1 ? "project" : "projects"}${
                      user ? " · synced with Supabase" : " · stored locally"
                    }`}
              </p>
            </div>
            <Button variant="secondary" size="md" onClick={() => setNewOpen(true)} className="hidden sm:inline-flex">
              <Plus className="h-4 w-4" />
              New project
            </Button>
          </div>

          {loadError ? (
            <div className="mt-4 rounded-xl border border-danger/25 bg-danger/10 px-4 py-3 text-[13px] text-danger">
              {loadError}
              <button type="button" onClick={() => void load()} className="ml-2 font-medium underline">
                Retry
              </button>
            </div>
          ) : null}

          {loadingProjects || sessionLoading ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-[170px] animate-pulse rounded-2xl border border-line bg-surface" />
              ))}
            </div>
          ) : sortedProjects.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Sparkles className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-[16px] font-semibold text-ink">Your canvas is empty</h3>
              <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">
                Create a starter project or import a repository to start shipping from
                anywhere.
              </p>
              <div className="mt-5 flex gap-2">
                <Button variant="primary" onClick={() => setNewOpen(true)}>
                  <Plus className="h-4 w-4" /> New project
                </Button>
                <Button variant="secondary" onClick={() => setImportOpen(true)}>
                  <Github className="h-4 w-4" /> Import
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sortedProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onOpen={() => openProject(project.id)}
                  onRename={() => {
                    setRenameTarget(project);
                    setRenameValue(project.name);
                  }}
                  onDuplicate={() => void handleDuplicate(project)}
                  onDelete={() => setDeleteTarget(project)}
                />
              ))}
              <button
                type="button"
                onClick={() => setNewOpen(true)}
                className="focus-ring flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface/50 p-4 text-muted transition-colors hover:border-accent/40 hover:bg-surface hover:text-ink"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-raised">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-[13px] font-medium">New project</span>
              </button>
            </div>
          )}
        </section>

        <footer className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-line pt-6 text-[11.5px] text-faint sm:flex-row">
          <Wordmark className="opacity-80" />
          <p>
            {configured
              ? "Supabase sync · CodeMirror 6 · AI diff engine"
              : "Local-only mode · set Supabase env vars to enable sync"}
          </p>
        </footer>
      </main>

      <NewProjectDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          setNewOpen(false);
          openProject(id);
        }}
      />
      <ImportRepoDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        providerToken={providerToken}
        onImported={(id) => {
          setImportOpen(false);
          openProject(id);
        }}
      />

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename project"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenameTarget(null)} disabled={renameBusy}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleRename} disabled={renameBusy}>
              {renameBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </>
        }
      >
        <form onSubmit={handleRename} className="pb-1">
          <Label htmlFor="rename-project">Project name</Label>
          <Input
            id="rename-project"
            autoFocus
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            maxLength={80}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete project?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" and all of its files will be permanently deleted.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)} disabled={deleteBusy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleteBusy}>
              {deleteBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete project
            </Button>
          </>
        }
      >
        <p className="pb-1 text-[13px] leading-relaxed text-muted">
          This action cannot be undone. Export a .zip copy first if you want to keep the
          code.
        </p>
      </Modal>
    </div>
  );
}
