"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { useWorkspace, flushPendingSaves } from "@/store/workspace";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { BrandMark, Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function WorkspacePage() {
  const params = useParams<{ projectId: string }>();
  const projectId = Array.isArray(params?.projectId)
    ? params.projectId[0]
    : params?.projectId;

  const loaded = useWorkspace((state) => state.loaded);
  const loading = useWorkspace((state) => state.loading);
  const error = useWorkspace((state) => state.error);
  const project = useWorkspace((state) => state.project);
  const loadProject = useWorkspace((state) => state.loadProject);
  const stopRealtime = useWorkspace((state) => state.stopRealtime);

  useEffect(() => {
    if (!projectId) return;
    void loadProject(projectId);
    return () => {
      flushPendingSaves();
      stopRealtime();
    };
  }, [projectId, loadProject, stopRealtime]);

  useEffect(() => {
    const onHide = () => flushPendingSaves();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  if (error) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-5 py-10">
        <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger/10 text-danger">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-[18px] font-semibold tracking-tight text-ink">
            Could not open project
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{error}</p>
          <div className="mt-5 flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() => projectId && void loadProject(projectId)}
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </Button>
            <Link
              href="/"
              className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-[13px] font-medium text-ink hover:bg-raised"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !loaded || !project) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-canvas">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
          <Wordmark />
          <span className="ml-auto flex items-center gap-1.5 text-[11.5px] text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading workspace…
          </span>
        </header>
        <div className="flex flex-1 items-center justify-center px-5">
          <div className="flex flex-col items-center text-center">
            <BrandMark className="h-14 w-14 rounded-2xl opacity-90" />
            <p className="mt-4 text-[14px] font-medium text-ink">Opening your canvas</p>
            <p className="mt-1 text-[12.5px] text-muted">
              Restoring files, tabs and assistant context.
            </p>
            <div className="mt-5 flex items-center gap-1.5">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent/70"
                  style={{ animationDelay: `${dot * 120}ms` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <WorkspaceShell />;
}
