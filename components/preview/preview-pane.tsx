"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eraser,
  Monitor,
  Play,
  RefreshCw,
  Smartphone,
  Sparkles,
  Terminal,
  WifiOff,
} from "lucide-react";
import type { ConsoleEntry, FileRecord } from "@/lib/types";
import { buildPreview } from "@/lib/preview";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn, uid } from "@/lib/utils";

interface PreviewMessage {
  source?: string;
  type?: string;
  level?: string;
  args?: unknown;
  time?: number;
}

interface PreviewPaneProps {
  files: FileRecord[];
  onFixWithAI: (message: string) => void;
}

function normalizeArgs(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item ?? ""));
  if (value === undefined || value === null) return [];
  return [String(value)];
}

export function PreviewPane({ files, onFixWithAI }: PreviewPaneProps) {
  const debouncedFiles = useDebouncedValue(files, 500);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const consoleEndRef = useRef<HTMLDivElement | null>(null);

  const preview = useMemo(() => buildPreview(debouncedFiles), [debouncedFiles]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<PreviewMessage>) => {
      const data = event.data;
      if (!data || data.source !== "fluixide-preview") return;
      if (data.type === "ready") {
        setLoaded(true);
        return;
      }
      if (data.type !== "console") return;
      const level = data.level === "error" ? "error" : data.level === "warn" ? "warn" : "log";
      const entry: ConsoleEntry = {
        id: uid("log"),
        level,
        args: normalizeArgs(data.args),
        time: typeof data.time === "number" ? data.time : Date.now(),
      };
      setEntries((current) => [...current.slice(-199), entry]);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ block: "end" });
  }, [entries.length, consoleOpen]);

  useEffect(() => {
    setLoaded(false);
  }, [preview.html]);

  const clearConsole = useCallback(() => setEntries([]), []);
  const reload = useCallback(() => {
    setEntries([]);
    setLoaded(false);
    setReloadKey((key) => key + 1);
  }, []);

  const errorCount = entries.filter((entry) => entry.level === "error").length;
  const warnCount = entries.filter((entry) => entry.level === "warn").length;

  const fixError = (entry: ConsoleEntry) => {
    const activeFile = files.find((file) => file.path === entry.args[0]?.match(/[\w./-]+\.\w+/)?.[0]);
    const context = activeFile ? ` (` + activeFile.path + `)` : "";
    onFixWithAI(
      `I hit this runtime error in the live preview${context}:\n\n\`\`\`\n${entry.args.join(" ")}\n\`\`\`\n\nExplain the likely cause and propose a fix using SEARCH/REPLACE blocks.`,
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-surface/60 px-2">
        <div className="flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-0.5">
          <button
            type="button"
            aria-label="Desktop preview"
            aria-pressed={device === "desktop"}
            onClick={() => setDevice("desktop")}
            className={cn(
              "focus-ring flex h-11 w-11 items-center justify-center rounded-md transition-colors",
              device === "desktop" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            <Monitor className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Mobile preview"
            aria-pressed={device === "mobile"}
            onClick={() => setDevice("mobile")}
            className={cn(
              "focus-ring flex h-11 w-11 items-center justify-center rounded-md transition-colors",
              device === "mobile" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            <Smartphone className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          aria-label="Reload preview"
          title="Reload preview"
          onClick={reload}
          className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
        <div className="mx-1 flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-[11px] text-muted">
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", loaded ? "bg-success" : "bg-faint")} />
          <span className="truncate font-mono">
            {preview.supported ? preview.entryPath : "no entry point"}
          </span>
          <span className="ml-auto hidden shrink-0 text-[10px] text-faint sm:inline">
            auto-refresh 500ms
          </span>
        </div>
        <button
          type="button"
          onClick={() => setConsoleOpen((open) => !open)}
          aria-expanded={consoleOpen}
          className={cn(
            "focus-ring flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors",
            consoleOpen ? "bg-raised text-ink" : "text-muted hover:bg-raised hover:text-ink",
          )}
        >
          <Terminal className="h-4 w-4" />
          <span className="hidden sm:inline">Console</span>
          {errorCount > 0 ? (
            <span className="rounded-full bg-danger/15 px-1.5 py-0.5 text-[10px] font-semibold text-danger">
              {errorCount}
            </span>
          ) : warnCount > 0 ? (
            <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning">
              {warnCount}
            </span>
          ) : null}
          {consoleOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto bg-raised/30">
          {preview.supported ? (
            <div
              className={cn(
                "relative mx-auto h-full bg-white transition-[max-width] duration-200",
                device === "mobile" && "max-w-[390px] border-x border-line shadow-soft",
              )}
            >
              <iframe
                key={reloadKey}
                title="Fluixide live preview"
                srcDoc={preview.html}
                sandbox="allow-scripts allow-modals"
                referrerPolicy="no-referrer"
                className="h-full min-h-[240px] w-full border-0 bg-white"
              />
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-8 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-muted">
                <Play className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-[16px] font-semibold text-ink">Nothing to preview yet</h2>
              <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
                {preview.reason ??
                  "Add an index.html file to render your project in the sandboxed preview."}
              </p>
              <p className="mt-4 flex items-center gap-1.5 text-[11px] text-faint">
                <WifiOff className="h-3.5 w-3.5" />
                Preview runs sandboxed with no access to your session.
              </p>
            </div>
          )}
        </div>

        {consoleOpen ? (
          <div className="flex h-[38%] min-h-[150px] max-h-[300px] shrink-0 flex-col border-t border-line bg-surface">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
              <Terminal className="h-3.5 w-3.5 text-muted" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                Console
              </span>
              {entries.length > 0 ? (
                <span className="text-[10.5px] text-faint">{entries.length} messages</span>
              ) : null}
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={clearConsole}
                  className="focus-ring flex h-11 items-center gap-1 rounded-md px-2 text-[10.5px] text-muted hover:bg-raised hover:text-ink"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto py-1 code-scroll">
              {entries.length === 0 ? (
                <p className="px-3 py-3 text-[11.5px] text-faint">
                  Console output will appear here. Logs from the sandboxed preview are
                  forwarded securely.
                </p>
              ) : (
                entries.map((entry) => (
                  <div
                    key={entry.id}
                    className={cn(
                      "group flex items-start gap-2 border-b border-line/40 px-3 py-1.5 text-[11.5px] leading-relaxed",
                      entry.level === "error"
                        ? "bg-danger/[0.06]"
                        : entry.level === "warn"
                          ? "bg-warning/[0.06]"
                          : "",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        entry.level === "error"
                          ? "bg-danger"
                          : entry.level === "warn"
                            ? "bg-warning"
                            : "bg-faint",
                      )}
                    />
                    <span
                      className={cn(
                        "min-w-0 flex-1 whitespace-pre-wrap break-words",
                        entry.level === "error" ? "text-danger" : "text-ink/90",
                      )}
                    >
                      {entry.args.join(" ")}
                    </span>
                    {entry.level === "error" ? (
                      <button
                        type="button"
                        onClick={() => fixError(entry)}
                        className="focus-ring -my-0.5 flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-[10px] font-medium text-accent hover:brightness-105"
                      >
                        <Sparkles className="h-3 w-3" />
                        Fix with AI
                      </button>
                    ) : null}
                  </div>
                ))
              )}
              <div ref={consoleEndRef} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
