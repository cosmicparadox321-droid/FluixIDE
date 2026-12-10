"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  Download,
  FileCode2,
  LayoutDashboard,
  Loader2,
  PanelLeft,
  PanelLeftClose,
  Play,
  Save,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useWorkspace, flushPendingSaves } from "@/store/workspace";
import { ActionMenu } from "@/components/ui/action-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { toast } from "@/lib/toast";
import { basename, cn } from "@/lib/utils";

function SaveIndicator() {
  const saveStatus = useWorkspace((state) => state.saveStatus);
  const dirty = useWorkspace((state) => state.dirty);
  const dirtyCount = Object.values(dirty).filter(Boolean).length;

  const label =
    saveStatus.state === "saving"
      ? "Saving…"
      : saveStatus.state === "error"
        ? "Save failed"
        : dirtyCount > 0
          ? `${dirtyCount} unsaved`
          : saveStatus.state === "saved"
            ? "Saved"
            : "Auto-save";

  return (
    <div
      className={cn(
        "hidden items-center gap-1.5 rounded-lg px-2 text-[11px] sm:flex",
        saveStatus.state === "error" ? "text-danger" : "text-muted",
      )}
      title={label}
    >
      {saveStatus.state === "saving" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            saveStatus.state === "error"
              ? "bg-danger"
              : dirtyCount > 0
                ? "bg-warning"
                : saveStatus.state === "saved"
                  ? "bg-success"
                  : "bg-faint",
          )}
        />
      )}
      <span className="hidden md:inline">{label}</span>
    </div>
  );
}

export function WorkspaceHeader() {
  const router = useRouter();
  const project = useWorkspace((state) => state.project);
  const files = useWorkspace((state) => state.files);
  const activePath = useWorkspace((state) => state.activePath);
  const dirty = useWorkspace((state) => state.dirty);
  const sidebarOpen = useWorkspace((state) => state.sidebarOpen);
  const toggleSidebar = useWorkspace((state) => state.toggleSidebar);
  const rightPanel = useWorkspace((state) => state.rightPanel);
  const setRightPanel = useWorkspace((state) => state.setRightPanel);
  const mobileView = useWorkspace((state) => state.mobileView);
  const setMobileView = useWorkspace((state) => state.setMobileView);
  const setSidebarTab = useWorkspace((state) => state.setSidebarTab);
  const setSidebarOpen = useWorkspace((state) => state.setSidebarOpen);
  const exportZip = useWorkspace((state) => state.exportZip);

  const activeFile = files.find((file) => file.path === activePath && !file.isFolder);
  const dirtyCount = Object.values(dirty).filter(Boolean).length;

  function openSettings() {
    setSidebarTab("settings");
    setSidebarOpen(true);
    setMobileView("files");
  }

  function handleExport() {
    void exportZip()
      .then(() => toast.success("Workspace exported"))
      .catch((error: unknown) =>
        toast.error(error instanceof Error ? error.message : "Export failed"),
      );
  }

  function handleSaveAll() {
    if (dirtyCount === 0) return;
    flushPendingSaves();
    toast.info("Saving changes…");
  }

  const projectMenu = {
    label: `Actions for ${project?.name ?? "project"}`,
    items: [
      {
        label: "Save all changes",
        icon: <Save className="h-4 w-4" />,
        onSelect: handleSaveAll,
        disabled: dirtyCount === 0,
      },
      {
        label: "Export .zip",
        icon: <Download className="h-4 w-4" />,
        onSelect: handleExport,
      },
      {
        label: "Project settings",
        icon: <Settings2 className="h-4 w-4" />,
        onSelect: openSettings,
      },
      {
        label: "All projects",
        icon: <LayoutDashboard className="h-4 w-4" />,
        onSelect: () => router.push("/"),
      },
    ],
  };

  return (
    <header className="flex h-14 shrink-0 items-center gap-0.5 border-b border-line bg-surface/90 px-1.5 backdrop-blur-xl lg:px-2">
      <Link
        href="/"
        aria-label="Back to all projects"
        title="All projects"
        className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-raised hover:text-ink lg:hidden"
      >
        <ChevronLeft className="h-[19px] w-[19px]" />
      </Link>

      <button
        type="button"
        aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        aria-pressed={sidebarOpen}
        title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        onClick={toggleSidebar}
        className="focus-ring hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-raised hover:text-ink lg:flex"
      >
        {sidebarOpen ? (
          <PanelLeftClose className="h-[18px] w-[18px]" />
        ) : (
          <PanelLeft className="h-[18px] w-[18px]" />
        )}
      </button>

      <ActionMenu
        label={projectMenu.label}
        items={projectMenu.items}
        trigger={
          <span className="flex min-w-0 items-center gap-1 pl-0.5">
            <span className="max-w-[104px] truncate text-[13.5px] font-semibold tracking-tight text-ink sm:max-w-[170px] lg:max-w-[240px]">
              {project?.name ?? "Project"}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-faint" />
          </span>
        }
      />

      {activeFile ? (
        <span className="ml-1 hidden h-7 max-w-[160px] min-w-0 items-center gap-1 rounded-full border border-line bg-canvas px-2 text-[10.5px] text-muted min-[360px]:flex lg:max-w-[230px] lg:text-[11px]">
          <FileCode2 className="h-3 w-3 shrink-0 text-faint" />
          <span className="truncate font-mono">{basename(activeFile.path)}</span>
          {dirty[activeFile.path] ? (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="Unsaved" />
          ) : null}
        </span>
      ) : null}

      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <SaveIndicator />
        <ThemeToggle className="hidden lg:flex" />
        <button
          type="button"
          aria-label="Export workspace as .zip"
          title="Export .zip"
          onClick={handleExport}
          className="focus-ring hidden h-11 w-11 items-center justify-center rounded-xl text-muted transition-colors hover:bg-raised hover:text-ink lg:flex"
        >
          <Download className="h-[18px] w-[18px]" />
        </button>

        <div className="flex items-center gap-0.5 lg:hidden">
          <button
            type="button"
            aria-label="Open AI assistant"
            title="AI assistant"
            aria-pressed={mobileView === "ai"}
            onClick={() => setMobileView("ai")}
            className={cn(
              "focus-ring flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
              mobileView === "ai"
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-raised hover:text-ink",
            )}
          >
            <Sparkles className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Open live preview"
            title="Run and preview"
            aria-pressed={mobileView === "run"}
            onClick={() => setMobileView("run")}
            className={cn(
              "focus-ring flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
              mobileView === "run"
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-raised hover:text-ink",
            )}
          >
            <Play className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="hidden items-center gap-0.5 rounded-xl border border-line bg-canvas p-0.5 lg:flex">
          <button
            type="button"
            aria-label="Toggle AI assistant panel"
            aria-pressed={rightPanel === "ai"}
            title="AI assistant"
            onClick={() => setRightPanel(rightPanel === "ai" ? null : "ai")}
            className={cn(
              "focus-ring flex h-11 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors",
              rightPanel === "ai"
                ? "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            <Sparkles className="h-4 w-4" />
            AI
          </button>
          <button
            type="button"
            aria-label="Toggle live preview panel"
            aria-pressed={rightPanel === "preview"}
            title="Run and preview"
            onClick={() => setRightPanel(rightPanel === "preview" ? null : "preview")}
            className={cn(
              "focus-ring flex h-11 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors",
              rightPanel === "preview"
                ? "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            <Play className="h-4 w-4" />
            Run
          </button>
        </div>
      </div>
    </header>
  );
}
