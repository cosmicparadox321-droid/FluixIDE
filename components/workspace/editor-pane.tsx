"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Code2,
  FilePlus2,
  FolderOpen,
  Pin,
  PinOff,
  Plus,
  X,
} from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { CodeEditor } from "@/components/editor/code-editor";
import { AccessoryBar } from "@/components/editor/accessory-bar";
import { Button } from "@/components/ui/button";
import { getEditorView } from "@/lib/editor-bridge";
import { basename, clamp, cn, languageLabel } from "@/lib/utils";

interface CursorPosition {
  line: number;
  column: number;
}

export function EditorPane() {
  const files = useWorkspace((state) => state.files);
  const activePath = useWorkspace((state) => state.activePath);
  const openTabs = useWorkspace((state) => state.openTabs);
  const dirty = useWorkspace((state) => state.dirty);
  const settings = useWorkspace((state) => state.settings);
  const saveStatus = useWorkspace((state) => state.saveStatus);
  const pinnedPaths = useWorkspace((state) => state.pinnedPaths);
  const openFile = useWorkspace((state) => state.openFile);
  const closeTab = useWorkspace((state) => state.closeTab);
  const updateFile = useWorkspace((state) => state.updateFile);
  const persistFile = useWorkspace((state) => state.persistFile);
  const updateSettings = useWorkspace((state) => state.updateSettings);
  const togglePin = useWorkspace((state) => state.togglePin);
  const setSidebarTab = useWorkspace((state) => state.setSidebarTab);
  const setSidebarOpen = useWorkspace((state) => state.setSidebarOpen);
  const setMobileView = useWorkspace((state) => state.setMobileView);
  const [cursor, setCursor] = useState<CursorPosition>({ line: 1, column: 1 });
  const editorHostRef = useRef<HTMLDivElement | null>(null);

  const activeFile = useMemo(
    () => files.find((file) => file.path === activePath && !file.isFolder) ?? null,
    [files, activePath],
  );

  const tabs = useMemo(
    () =>
      openTabs
        .map((path) => files.find((file) => file.path === path && !file.isFolder))
        .filter((file): file is NonNullable<typeof file> => Boolean(file)),
    [openTabs, files],
  );

  const pinned = activePath ? pinnedPaths.includes(activePath) : false;

  useEffect(() => {
    const host = editorHostRef.current;
    if (!host) return;
    let startDistance = 0;
    let startSize = 14;
    const distance = (touches: TouchList) =>
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      );
    const onStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        startDistance = distance(event.touches);
        startSize = useWorkspace.getState().settings.fontSize;
      }
    };
    const onMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || startDistance <= 0) return;
      event.preventDefault();
      const scale = distance(event.touches) / startDistance;
      const next = Math.round(clamp(startSize * scale, 10, 28));
      const state = useWorkspace.getState();
      if (next !== state.settings.fontSize) state.updateSettings({ fontSize: next });
    };
    const onEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) startDistance = 0;
    };
    host.addEventListener("touchstart", onStart, { passive: true });
    host.addEventListener("touchmove", onMove, { passive: false });
    host.addEventListener("touchend", onEnd, { passive: true });
    host.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      host.removeEventListener("touchstart", onStart);
      host.removeEventListener("touchmove", onMove);
      host.removeEventListener("touchend", onEnd);
      host.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  function openExplorer() {
    setSidebarTab("explorer");
    setSidebarOpen(true);
    setMobileView("files");
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-canvas">
      <div className="flex h-12 shrink-0 items-center border-b border-line bg-surface/60">
        <div
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1.5"
          role="tablist"
          aria-label="Open files"
        >
          {tabs.map((file) => {
            const isActive = file.path === activePath;
            const isDirty = Boolean(dirty[file.path]);
            return (
              <div
                key={file.path}
                className={cn(
                  "flex h-9 shrink-0 items-center rounded-lg border transition-colors",
                  isActive
                    ? "border-line bg-surface text-ink shadow-sm"
                    : "border-transparent text-muted",
                )}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => openFile(file.path)}
                  className="focus-ring flex h-9 min-w-0 items-center gap-1.5 rounded-l-lg pl-2.5 pr-1 text-[12.5px] font-medium"
                  title={file.path}
                >
                  {isDirty ? (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="Unsaved changes" />
                  ) : null}
                  <span className="max-w-[132px] truncate">{basename(file.path)}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Close ${file.path}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    closeTab(file.path);
                  }}
                  className="focus-ring mr-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint transition-colors hover:bg-raised hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            aria-label="Open files"
            title="Open files"
            onClick={openExplorer}
            className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {activePath ? (
          <button
            type="button"
            aria-label={pinned ? "Unpin file from AI context" : "Pin file to AI context"}
            title={pinned ? "Unpin from AI context" : "Pin to AI context"}
            onClick={() => togglePin(activePath)}
            className={cn(
              "focus-ring mx-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
              pinned
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-raised hover:text-ink",
            )}
          >
            {pinned ? <Pin className="h-4 w-4" /> : <PinOff className="h-4 w-4" />}
          </button>
        ) : null}
      </div>

      <div ref={editorHostRef} className="relative flex min-h-0 flex-1 flex-col">
        {activeFile ? (
          <div className="min-h-0 flex-1 overflow-hidden">
            <CodeEditor
              key={activeFile.path}
              filePath={activeFile.path}
              value={activeFile.content}
              theme={settings.theme}
              fontSize={settings.fontSize}
              wordWrap={settings.wordWrap}
              tabSize={settings.tabSize}
              onChange={(value) => updateFile(activeFile.path, value)}
              onSelectionChange={(selection) => {
                const view = getEditorView();
                if (!view) return;
                const line = view.state.doc.lineAt(selection.from);
                setCursor({
                  line: line.number,
                  column: selection.from - line.from + 1,
                });
              }}
              onSave={() => {
                void persistFile(activeFile.path);
              }}
            />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-muted">
              <Code2 className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-ink">
              No file open
            </h2>
            <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-muted">
              Pick a file from the Explorer or start something new. Your changes save
              automatically.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={openExplorer}>
                <FolderOpen className="h-4 w-4" />
                Browse files
              </Button>
              <Button variant="secondary" onClick={openExplorer}>
                <FilePlus2 className="h-4 w-4" />
                New file
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="hidden h-7 shrink-0 items-center gap-4 border-t border-line bg-surface px-3 text-[10.5px] text-muted lg:flex">
        <span className="font-mono">
          Ln {cursor.line}, Col {cursor.column}
        </span>
        {activeFile ? <span>{languageLabel(activeFile.path)}</span> : null}
        <span>Spaces: {settings.tabSize}</span>
        <span>UTF-8</span>
        <span>LF</span>
        <span className="ml-auto flex items-center gap-1.5">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              saveStatus.state === "error"
                ? "bg-danger"
                : saveStatus.state === "saving"
                  ? "animate-pulse bg-warning"
                  : saveStatus.state === "saved"
                    ? "bg-success"
                    : "bg-faint",
            )}
          />
          {saveStatus.state === "saving"
            ? "Saving…"
            : saveStatus.state === "error"
              ? "Save failed"
              : saveStatus.state === "saved"
                ? "Saved"
                : "Auto-save on"}
        </span>
      </div>

      {activeFile ? (
        <div className="lg:hidden">
          <AccessoryBar filePath={activeFile.path} tabSize={settings.tabSize} />
        </div>
      ) : null}
    </div>
  );
}
