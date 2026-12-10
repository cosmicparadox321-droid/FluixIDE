"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Download,
  FolderOpen,
  Info,
  Loader2,
  Moon,
  Smartphone,
  Sun,
  Type,
} from "lucide-react";
import type { Project, ProjectTemplate } from "@/lib/types";
import { listProjects } from "@/lib/repository";
import { useWorkspace } from "@/store/workspace";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Button } from "@/components/ui/button";
import { Label, Select, Switch } from "@/components/ui/inputs";
import { toast } from "@/lib/toast";
import { clamp, cn } from "@/lib/utils";

const TEMPLATE_LABEL: Record<ProjectTemplate, string> = {
  html: "HTML / CSS / JS",
  python: "Python",
  node: "Node",
  blank: "Blank",
};

const AI_MODELS = [
  { value: "auto", label: "Auto — best available" },
  { value: "openai/gpt-4o-mini", label: "OpenAI · GPT-4o mini" },
  { value: "anthropic/claude-3.5-sonnet", label: "Anthropic · Claude 3.5 Sonnet" },
  { value: "gemini-3.8-flash", label: "Google · Gemini 3.8 Flash" },
  { value: "gemini-auto", label: "Google · Gemini (server default)" },
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-line px-3 py-4 last:border-b-0">
      <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-muted">
        {title}
      </h3>
      {description ? (
        <p className="mt-1 text-[11px] leading-relaxed text-faint">{description}</p>
      ) : null}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

export function SettingsPanel() {
  const router = useRouter();
  const project = useWorkspace((state) => state.project);
  const files = useWorkspace((state) => state.files);
  const settings = useWorkspace((state) => state.settings);
  const updateSettings = useWorkspace((state) => state.updateSettings);
  const exportZip = useWorkspace((state) => state.exportZip);
  const setSidebarTab = useWorkspace((state) => state.setSidebarTab);
  const setMobileView = useWorkspace((state) => state.setMobileView);
  const { canInstall, installed, install } = useInstallPrompt();

  const [projects, setProjects] = useState<Project[]>([]);
  const [exporting, setExporting] = useState(false);
  const [loadingProjects, setLoadingProjects] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingProjects(true);
    listProjects()
      .then((items) => {
        if (active) setProjects(items);
      })
      .catch(() => {
        // A project switcher is a convenience; stay on the current project.
      })
      .finally(() => {
        if (active) setLoadingProjects(false);
      });
    return () => {
      active = false;
    };
  }, [project?.id]);

  const fileCount = useMemo(
    () => files.filter((file) => !file.isFolder).length,
    [files],
  );

  const modelOptions = useMemo(() => {
    if (AI_MODELS.some((model) => model.value === settings.aiModel)) return AI_MODELS;
    return [
      ...AI_MODELS,
      { value: settings.aiModel, label: `${settings.aiModel} (saved)` },
    ];
  }, [settings.aiModel]);

  async function handleInstall() {
    const accepted = await install();
    if (accepted) toast.success("Fluixide installed");
    else toast.info("Installation was dismissed. Use your browser menu to install later.");
  }

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    try {
      await exportZip();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  function adjustFont(delta: number) {
    updateSettings({ fontSize: clamp(settings.fontSize + delta, 10, 28) });
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 px-3">
        <span className="panel-label flex-1">Settings</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        <Section
          title="Project"
          description="Switch projects or download the whole workspace."
        >
          <div className="rounded-xl border border-line bg-canvas p-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <FolderOpen className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium text-ink">
                  {project?.name ?? "Loading project…"}
                </p>
                <p className="text-[10.5px] text-faint">
                  {project ? TEMPLATE_LABEL[project.template] : ""}
                  {project ? ` · ${fileCount} file${fileCount === 1 ? "" : "s"}` : ""}
                </p>
              </div>
            </div>

            <div className="mt-2">
              <Label htmlFor="project-switcher">Switch project</Label>
              <Select
                id="project-switcher"
                value={project?.id ?? ""}
                disabled={loadingProjects}
                onChange={(event) => {
                  const id = event.target.value;
                  if (id && id !== project?.id) router.push(`/workspace/${id}`);
                }}
              >
                {project ? <option value={project.id}>{project.name}</option> : null}
                {projects
                  .filter((item) => item.id !== project?.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </Select>
              {loadingProjects ? (
                <p className="mt-1 flex items-center gap-1 text-[10.5px] text-faint">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Loading projects…
                </p>
              ) : null}
            </div>

            <div className="mt-2 flex gap-1.5">
              <Button
                variant="secondary"
                size="md"
                className="flex-1"
                onClick={() => void handleExport()}
                disabled={exporting || !project}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Export .zip
              </Button>
              <Link
                href="/"
                className="focus-ring inline-flex h-11 min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-raised"
              >
                Projects
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Section>

        <Section title="Appearance">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { value: "light" as const, label: "Light", icon: <Sun className="h-4 w-4" /> },
                { value: "dark" as const, label: "Dark", icon: <Moon className="h-4 w-4" /> },
              ]
            ).map((option) => {
              const active = settings.theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateSettings({ theme: option.value })}
                  className={cn(
                    "focus-ring flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[12.5px] font-medium transition-colors",
                    active
                      ? "border-accent/45 bg-accent-soft text-ink"
                      : "border-line bg-canvas text-muted hover:text-ink",
                  )}
                >
                  {option.icon}
                  {option.label}
                  {active ? <Check className="ml-auto h-3.5 w-3.5 text-accent" /> : null}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Editor" description="Preferences apply to every project on this device.">
          <div className="space-y-3.5">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <Label htmlFor="font-size" className="mb-0 flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5" />
                  Font size
                </Label>
                <span className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-[10.5px] text-muted">
                  {settings.fontSize}px
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease font size"
                  onClick={() => adjustFont(-1)}
                  className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-[16px] font-semibold text-muted hover:text-ink"
                >
                  A−
                </button>
                <input
                  id="font-size"
                  type="range"
                  min={10}
                  max={28}
                  step={1}
                  value={settings.fontSize}
                  onChange={(event) =>
                    updateSettings({ fontSize: Number(event.target.value) })
                  }
                  className="h-11 min-w-0 flex-1"
                  aria-label="Editor font size"
                />
                <button
                  type="button"
                  aria-label="Increase font size"
                  onClick={() => adjustFont(1)}
                  className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-[16px] font-semibold text-muted hover:text-ink"
                >
                  A+
                </button>
              </div>
            </div>

            <div>
              <Label>Tab size</Label>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas p-1">
                {[2, 4, 8].map((size) => (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={settings.tabSize === size}
                    onClick={() => updateSettings({ tabSize: size })}
                    className={cn(
                      "focus-ring h-11 rounded-lg text-[12.5px] font-medium transition-colors",
                      settings.tabSize === size
                        ? "bg-surface text-ink shadow-sm"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {size} spaces
                  </button>
                ))}
              </div>
            </div>

            <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-3 py-2">
              <div>
                <p className="text-[12.5px] font-medium text-ink">Word wrap</p>
                <p className="text-[10.5px] text-faint">Wrap long lines to the screen width</p>
              </div>
              <Switch
                checked={settings.wordWrap}
                onChange={(wordWrap) => updateSettings({ wordWrap })}
                label="Word wrap"
              />
            </div>
          </div>
        </Section>

        <Section
          title="AI model"
          description="Requests run on the server with your configured provider key."
        >
          <Select
            value={settings.aiModel}
            onChange={(event) => updateSettings({ aiModel: event.target.value })}
            aria-label="AI model"
          >
            {modelOptions.map((model) => (
              <option key={model.value} value={model.value}>
                {model.label}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-faint">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            Without a server AI key, the assistant returns a local demo response so the
            editor stays usable offline.
          </p>
        </Section>

        <Section title="App">
          <div className="rounded-xl border border-line bg-canvas p-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-muted">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-ink">
                  {installed ? "Installed as an app" : "Install Fluixide"}
                </p>
                <p className="text-[10.5px] leading-relaxed text-faint">
                  {installed
                    ? "Launch it full-screen from your home screen."
                    : "Add it to your home screen for an offline-ready, full-screen IDE."}
                </p>
              </div>
            </div>
            {!installed ? (
              <Button
                variant="secondary"
                size="md"
                className="mt-2 w-full"
                onClick={() => void handleInstall()}
                disabled={!canInstall}
              >
                <Download className="h-4 w-4" />
                {canInstall ? "Install app" : "Use your browser menu to install"}
              </Button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              setSidebarTab("explorer");
              setMobileView("files");
            }}
            className="focus-ring mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-medium text-muted hover:bg-raised hover:text-ink"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Back to Explorer
          </button>
        </Section>

        <p className="px-3 pb-2 text-[10px] leading-relaxed text-faint">
          Fluixide Phase 1 · CodeMirror 6 · Supabase sync · PWA
        </p>
      </div>
    </div>
  );
}
