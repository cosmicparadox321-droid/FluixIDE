"use client";

import { useMemo, useState } from "react";
import {
  Check,
  MessageSquarePlus,
  Pin,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { toast } from "@/lib/toast";
import { basename, cn, timeAgo } from "@/lib/utils";

const QUICK_ACTIONS: Array<{ label: string; prompt: string }> = [
  {
    label: "Explain the active file",
    prompt: "Explain the active file, its role in the project, and any risky parts.",
  },
  {
    label: "Find bugs and edge cases",
    prompt:
      "Review the active file for bugs and edge cases. Explain the main issue briefly and propose focused SEARCH/REPLACE fixes.",
  },
  {
    label: "Improve mobile UX",
    prompt:
      "Review this project's UI for mobile ergonomics and propose focused SEARCH/REPLACE improvements.",
  },
  {
    label: "Write a README",
    prompt: "Write a concise, useful README.md for this project.",
  },
];

export function AIContextPanel() {
  const files = useWorkspace((state) => state.files);
  const activePath = useWorkspace((state) => state.activePath);
  const pinnedPaths = useWorkspace((state) => state.pinnedPaths);
  const threads = useWorkspace((state) => state.threads);
  const messages = useWorkspace((state) => state.messages);
  const activeThreadId = useWorkspace((state) => state.activeThreadId);
  const selectThread = useWorkspace((state) => state.selectThread);
  const createThread = useWorkspace((state) => state.createThread);
  const togglePin = useWorkspace((state) => state.togglePin);
  const sendMessage = useWorkspace((state) => state.sendMessage);
  const streaming = useWorkspace((state) => state.streaming);
  const setMobileView = useWorkspace((state) => state.setMobileView);
  const setRightPanel = useWorkspace((state) => state.setRightPanel);
  const [filter, setFilter] = useState("");

  const contentFiles = useMemo(
    () =>
      files
        .filter((file) => !file.isFolder)
        .filter((file) => file.path.toLowerCase().includes(filter.trim().toLowerCase()))
        .sort((a, b) => {
          const aPinned = pinnedPaths.includes(a.path) ? 0 : 1;
          const bPinned = pinnedPaths.includes(b.path) ? 0 : 1;
          if (aPinned !== bPinned) return aPinned - bPinned;
          return a.path.localeCompare(b.path);
        }),
    [files, filter, pinnedPaths],
  );

  const messageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const message of messages) {
      counts.set(message.threadId, (counts.get(message.threadId) ?? 0) + 1);
    }
    return counts;
  }, [messages]);

  function runPrompt(prompt: string) {
    if (streaming) {
      toast.warning("Wait for the current response to finish.");
      return;
    }
    void sendMessage(prompt);
    setRightPanel("ai");
    setMobileView("ai");
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 px-3">
        <span className="panel-label flex-1">AI context</span>
        {pinnedPaths.length > 0 ? (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
            {pinnedPaths.length} pinned
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <section className="px-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Pinned files
            </h3>
            {pinnedPaths.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  for (const path of [...pinnedPaths]) togglePin(path);
                }}
                className="focus-ring flex h-11 items-center rounded-md px-2.5 text-[10.5px] text-faint hover:bg-raised hover:text-ink"
              >
                Clear all
              </button>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-faint">
            Pinned files are attached to every AI request, alongside the active file.
          </p>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Find a file to pin…"
              aria-label="Find a file to pin"
              className="focus-ring h-11 w-full rounded-lg border border-line bg-canvas pl-8 pr-2 text-[12px] text-ink placeholder:text-faint"
              spellCheck={false}
              autoCapitalize="none"
            />
          </div>
          <div className="mt-1.5 space-y-0.5">
            {contentFiles.length === 0 ? (
              <p className="py-3 text-center text-[11px] text-faint">No files match.</p>
            ) : (
              contentFiles.map((file) => {
                const pinned = pinnedPaths.includes(file.path);
                return (
                  <button
                    key={file.id}
                    type="button"
                    aria-pressed={pinned}
                    onClick={() => togglePin(file.path)}
                    className={cn(
                      "focus-ring flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors",
                      pinned ? "bg-accent-soft/60" : "hover:bg-raised/70",
                    )}
                    title={pinned ? "Unpin from AI context" : "Pin to AI context"}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors",
                        pinned
                          ? "border-accent bg-accent text-white dark:text-[#090c10]"
                          : "border-line bg-canvas text-transparent",
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-[12px]",
                          pinned ? "font-medium text-ink" : "text-muted",
                        )}
                      >
                        {basename(file.path)}
                      </span>
                      <span className="block truncate text-[9.5px] text-faint">{file.path}</span>
                    </span>
                    {file.path === activePath ? (
                      <span className="shrink-0 rounded-sm bg-raised px-1 py-0.5 text-[8.5px] font-medium uppercase text-muted">
                        Active
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="mt-5 px-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
              Threads
            </h3>
            <button
              type="button"
              onClick={() => {
                createThread();
                setRightPanel("ai");
                setMobileView("ai");
              }}
              className="focus-ring flex h-11 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-accent hover:bg-raised"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New
            </button>
          </div>
          <div className="mt-1.5 space-y-0.5">
            {[...threads].reverse().map((thread) => {
              const active = thread.id === activeThreadId;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    selectThread(thread.id);
                    setRightPanel("ai");
                  }}
                  className={cn(
                    "focus-ring flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                    active ? "bg-accent-soft/70" : "hover:bg-raised/70",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      active ? "bg-accent" : "bg-line",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-[12px]", active ? "font-medium text-ink" : "text-muted")}>
                      {thread.title || "New thread"}
                    </span>
                    <span className="block text-[9.5px] text-faint">
                      {messageCounts.get(thread.id) ?? 0} messages · {timeAgo(thread.createdAt)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-5 px-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Quick actions
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed text-faint">
            One tap sends the prompt with your current context.
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => runPrompt(action.prompt)}
                disabled={streaming}
                className="focus-ring flex min-h-11 items-center gap-2 rounded-xl border border-line bg-canvas px-2.5 text-left text-[12px] text-ink transition-colors hover:border-accent/35 hover:bg-raised disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="flex-1">{action.label}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="mt-5 flex items-start gap-2 px-3 text-[10.5px] leading-relaxed text-faint">
          <Pin className="mt-0.5 h-3 w-3 shrink-0" />
          <span>
            Pinned files persist per project. The file tree and active selection are
            included automatically.
          </span>
        </div>
      </div>
    </div>
  );
}
