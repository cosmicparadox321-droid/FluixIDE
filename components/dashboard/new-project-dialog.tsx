"use client";

import { useEffect, useState } from "react";
import { FileCode2, FileText, LayoutTemplate, Loader2, Terminal } from "lucide-react";
import type { ProjectTemplate } from "@/lib/types";
import { createProjectFromTemplate } from "@/lib/projects";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/inputs";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const TEMPLATES: Array<{
  key: ProjectTemplate;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  {
    key: "html",
    label: "HTML / CSS / JS",
    hint: "Static site with live preview",
    icon: <LayoutTemplate className="h-[18px] w-[18px]" />,
  },
  {
    key: "python",
    label: "Python",
    hint: "Scripts and modules",
    icon: <Terminal className="h-[18px] w-[18px]" />,
  },
  {
    key: "node",
    label: "Node",
    hint: "ES module package",
    icon: <FileCode2 className="h-[18px] w-[18px]" />,
  },
  {
    key: "blank",
    label: "Blank",
    hint: "Start from a README",
    icon: <FileText className="h-[18px] w-[18px]" />,
  },
];

export function NewProjectDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (projectId: string) => void;
}) {
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<ProjectTemplate>("html");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setTemplate("html");
      setBusy(false);
      setError(null);
    }
  }, [open]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await createProjectFromTemplate(
        name.trim() || "Untitled project",
        template,
      );
      toast.success("Project created");
      onCreated(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the project.");
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New project"
      description="Pick a starter. You can change everything later."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create project
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5 pb-1">
        <div>
          <Label htmlFor="project-name">Project name</Label>
          <Input
            id="project-name"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Untitled project"
            maxLength={80}
          />
        </div>

        <div>
          <Label>Starter template</Label>
          <div className="grid grid-cols-2 gap-2">
            {TEMPLATES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTemplate(item.key)}
                aria-pressed={template === item.key}
                className={cn(
                  "focus-ring flex min-h-[76px] flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors",
                  template === item.key
                    ? "border-accent/60 bg-accent-soft/60"
                    : "border-line bg-canvas hover:bg-raised",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg",
                    template === item.key ? "bg-accent text-white dark:text-[#090c10]" : "bg-raised text-muted",
                  )}
                >
                  {item.icon}
                </span>
                <span className="text-[13px] font-medium leading-tight text-ink">{item.label}</span>
                <span className="text-[11px] leading-tight text-muted">{item.hint}</span>
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[12.5px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
