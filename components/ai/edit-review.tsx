"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileCode2,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { ParsedEdit } from "@/lib/types";
import { useWorkspace } from "@/store/workspace";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ReviewState = "accepted" | "rejected";

function CodeBlock({
  text,
  tone,
}: {
  text: string;
  tone: "add" | "del";
}) {
  const lines = text.split("\n");
  const trimmed = text.endsWith("\n") ? lines.slice(0, -1) : lines;
  return (
    <div className={cn("code-scroll whitespace-pre-wrap break-words", tone === "add" ? "diff-add" : "diff-del")}>
      {trimmed.length === 0 ? (
        <div className={cn("px-2 py-1 text-faint", tone === "add" ? "diff-add" : "diff-del")}>
          {tone === "add" ? "(deletes these lines)" : "(empty)"}
        </div>
      ) : (
        trimmed.map((line, index) => (
          <div
            key={index}
            className={cn(
              "flex gap-2 px-2 py-0.5",
              tone === "add" ? "text-ink/90" : "text-muted",
            )}
          >
            <span className={cn("select-none", tone === "add" ? "text-success" : "text-danger")}>
              {tone === "add" ? "+" : "−"}
            </span>
            <span className="min-w-0 flex-1">{line || " "}</span>
          </div>
        ))
      )}
    </div>
  );
}

export function EditReview({
  edits,
  fallbackPath,
  messageId,
}: {
  edits: ParsedEdit[];
  fallbackPath: string | null;
  messageId: string;
}) {
  const applyEdit = useWorkspace((state) => state.applyEdit);
  const [states, setStates] = useState<Record<number, ReviewState>>({});
  const [applying, setApplying] = useState<Record<number, boolean>>({});
  const [acceptingAll, setAcceptingAll] = useState(false);

  if (edits.length === 0) return null;

  const resolvedCount = Object.keys(states).length;
  const pending = edits
    .map((edit, index) => ({ edit, index }))
    .filter(({ index }) => !states[index]);

  async function accept(index: number): Promise<boolean> {
    const edit = edits[index];
    const path = edit.filePath ?? fallbackPath;
    if (!path) {
      toast.error("The assistant did not specify a target file for this edit.");
      return false;
    }
    setApplying((current) => ({ ...current, [index]: true }));
    try {
      const ok = await applyEdit(path, edit.search, edit.replace);
      if (!ok) {
        toast.error(
          edit.search.trim()
            ? "That search text no longer matches the file. Ask the assistant to refresh the edit."
            : "Could not create the file.",
        );
        return false;
      }
      setStates((current) => ({ ...current, [index]: "accepted" }));
      toast.success(`Applied edit to ${path}`);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not apply the edit.");
      return false;
    } finally {
      setApplying((current) => {
        const next = { ...current };
        delete next[index];
        return next;
      });
    }
  }

  async function acceptAll() {
    setAcceptingAll(true);
    let applied = 0;
    let failed = 0;
    for (const { index } of pending) {
      if (states[index]) continue;
      const ok = await accept(index);
      if (ok) applied += 1;
      else failed += 1;
    }
    setAcceptingAll(false);
    if (applied > 0 && failed === 0) toast.success(`Applied ${applied} edit${applied === 1 ? "" : "s"}`);
    if (failed > 0) toast.warning(`${applied} applied, ${failed} could not be applied`);
  }

  return (
    <div className="mt-3 space-y-2">
      {edits.length > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            {resolvedCount}/{edits.length} edits reviewed
          </span>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void acceptAll()}
            disabled={acceptingAll || pending.length === 0}
          >
            {acceptingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Accept all
          </Button>
        </div>
      ) : null}

      {edits.map((edit, index) => {
        const path = edit.filePath ?? fallbackPath;
        const state = states[index];
        const isNewFile = edit.search.trim().length === 0;
        const isDelete = edit.replace.length === 0;
        return (
          <div
            key={`${messageId}-${index}`}
            className={cn(
              "overflow-hidden rounded-xl border bg-canvas transition-opacity",
              state === "accepted"
                ? "border-success/40"
                : state === "rejected"
                  ? "border-line opacity-60"
                  : "border-line",
            )}
          >
            <div className="flex min-h-10 items-center gap-2 border-b border-line bg-surface px-2.5 py-1.5">
              <FileCode2 className="h-3.5 w-3.5 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink">
                {path ?? "unspecified file"}
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide",
                  isNewFile
                    ? "bg-success/15 text-success"
                    : isDelete
                      ? "bg-danger/15 text-danger"
                      : "bg-accent-soft text-accent",
                )}
              >
                {isNewFile ? "New file" : isDelete ? "Delete" : "Edit"}
              </span>
              {state === "accepted" ? (
                <span className="flex items-center gap-1 text-[10.5px] font-medium text-success">
                  <Check className="h-3.5 w-3.5" /> Applied
                </span>
              ) : state === "rejected" ? (
                <span className="text-[10.5px] font-medium text-muted">Rejected</span>
              ) : null}
            </div>

            <div className="max-h-56 overflow-y-auto">
              {!isNewFile ? <CodeBlock text={edit.search} tone="del" /> : null}
              <CodeBlock text={edit.replace} tone="add" />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-line bg-surface px-2.5 py-2">
              {state === "accepted" ? (
                <span className="flex items-center gap-1 text-[11.5px] text-success">
                  <Check className="h-4 w-4" />
                  Changes applied
                </span>
              ) : state === "rejected" ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setStates((current) => {
                      const next = { ...current };
                      delete next[index];
                      return next;
                    })
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Review again
                </Button>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setStates((current) => ({ ...current, [index]: "rejected" }))}
                    disabled={Boolean(applying[index]) || acceptingAll}
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void accept(index)}
                    disabled={Boolean(applying[index]) || acceptingAll || !path}
                  >
                    {applying[index] ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Accept
                  </Button>
                </>
              )}
            </div>
          </div>
        );
      })}

      {edits.length > 1 ? (
        <button
          type="button"
          onClick={() => setStates({})}
          className="focus-ring mx-auto flex h-11 items-center gap-1 rounded-md px-2 text-[10.5px] text-faint hover:text-ink"
        >
          {resolvedCount > 0 ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          Reset review state
        </button>
      ) : null}
    </div>
  );
}
