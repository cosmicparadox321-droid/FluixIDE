"use client";

import { useMemo, useState } from "react";
import {
  CaseSensitive,
  ChevronDown,
  ChevronRight,
  Replace,
  Search,
  Regex,
  Loader2,
} from "lucide-react";
import { replaceWorkspace, searchWorkspace } from "@/lib/diff";
import { useWorkspace } from "@/store/workspace";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { jumpToLine } from "@/lib/search-jump";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function SearchPanel() {
  const files = useWorkspace((state) => state.files);
  const openFile = useWorkspace((state) => state.openFile);
  const updateFile = useWorkspace((state) => state.updateFile);
  const persistFile = useWorkspace((state) => state.persistFile);

  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [collapsedFiles, setCollapsedFiles] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [replacing, setReplacing] = useState(false);

  const debouncedQuery = useDebouncedValue(query, 220);
  const options = useMemo(
    () => ({ caseSensitive, regex: useRegex }),
    [caseSensitive, useRegex],
  );

  const result = useMemo(
    () => searchWorkspace(files, debouncedQuery, options),
    [files, debouncedQuery, options],
  );

  const replaceResult = useMemo(() => {
    if (!showReplace || !debouncedQuery) return { updates: [], count: 0 };
    return replaceWorkspace(files, debouncedQuery, replacement, options);
  }, [files, debouncedQuery, replacement, options, showReplace]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof result.matches>();
    for (const match of result.matches) {
      const list = map.get(match.path) ?? [];
      list.push(match);
      map.set(match.path, list);
    }
    return Array.from(map.entries());
  }, [result.matches]);

  function jump(path: string, line: number, column: number) {
    openFile(path);
    jumpToLine(line, column);
  }

  async function performReplaceAll() {
    if (replacing) return;
    setReplacing(true);
    try {
      const { updates, count } = replaceWorkspace(files, debouncedQuery, replacement, options);
      if (count === 0) {
        setConfirmOpen(false);
        return;
      }
      for (const update of updates) updateFile(update.path, update.content);
      await Promise.all(updates.map((update) => persistFile(update.path)));
      toast.success(`Replaced ${count} occurrence${count === 1 ? "" : "s"} across ${updates.length} file${updates.length === 1 ? "" : "s"}`);
      setConfirmOpen(false);
      setShowReplace(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Replace failed");
    } finally {
      setReplacing(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center px-3">
        <span className="panel-label flex-1">Search</span>
      </div>

      <div className="shrink-0 space-y-2 px-2.5 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search workspace…"
            aria-label="Search workspace"
            spellCheck={false}
            autoCapitalize="none"
            className="focus-ring h-11 w-full rounded-lg border border-line bg-canvas pl-8 pr-2 text-[12.5px] text-ink placeholder:text-faint"
          />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Match case"
            aria-pressed={caseSensitive}
            title="Match case"
            onClick={() => setCaseSensitive((value) => !value)}
            className={cn(
              "focus-ring flex h-11 w-11 items-center justify-center rounded-lg border text-[12px] font-medium transition-colors",
              caseSensitive
                ? "border-accent/50 bg-accent-soft text-accent"
                : "border-line bg-canvas text-muted hover:text-ink",
            )}
          >
            <CaseSensitive className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Use regular expression"
            aria-pressed={useRegex}
            title="Use regular expression"
            onClick={() => setUseRegex((value) => !value)}
            className={cn(
              "focus-ring flex h-11 w-11 items-center justify-center rounded-lg border transition-colors",
              useRegex
                ? "border-accent/50 bg-accent-soft text-accent"
                : "border-line bg-canvas text-muted hover:text-ink",
            )}
          >
            <Regex className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => setShowReplace((value) => !value)}
            aria-expanded={showReplace}
            className={cn(
              "focus-ring ml-auto flex h-11 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors",
              showReplace
                ? "border-accent/50 bg-accent-soft text-accent"
                : "border-line bg-canvas text-muted hover:text-ink",
            )}
          >
            <Replace className="h-4 w-4" />
            Replace
            {showReplace ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showReplace ? (
          <div className="space-y-2 rounded-lg border border-line bg-canvas p-2">
            <input
              value={replacement}
              onChange={(event) => setReplacement(event.target.value)}
              placeholder="Replace with…"
              aria-label="Replacement text"
              className="focus-ring h-11 w-full rounded-md border border-line bg-surface px-2.5 font-mono text-[12px] text-ink placeholder:font-sans placeholder:text-faint"
              spellCheck={false}
            />
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 text-[10.5px] text-faint">
                {useRegex ? "Supports $1 capture groups" : `${replaceResult.count} match${replaceResult.count === 1 ? "" : "es"} to replace`}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={replaceResult.count === 0}
                onClick={() => setConfirmOpen(true)}
              >
                Replace all
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-3">
        {!debouncedQuery ? (
          <div className="px-3 py-8 text-center">
            <Search className="mx-auto h-6 w-6 text-faint" />
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Search every file in the workspace. Toggle case sensitivity or use a
              regular expression for precise matches.
            </p>
          </div>
        ) : result.error ? (
          <p className="mx-2 mt-2 rounded-lg border border-danger/25 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger">
            Invalid regex: {result.error}
          </p>
        ) : grouped.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12px] text-muted">
            No matches for “{debouncedQuery}”.
          </p>
        ) : (
          <>
            <p className="px-2 py-1.5 text-[10.5px] text-faint">
              {result.matches.length}
              {result.truncated ? "+" : ""} results in {grouped.length} files
            </p>
            {grouped.map(([path, matches]) => {
              const isCollapsed = collapsedFiles.has(path);
              return (
                <div key={path} className="mb-1">
                  <div className="flex min-h-11 items-center gap-1 rounded-lg px-1 hover:bg-raised/60">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedFiles((current) => {
                          const next = new Set(current);
                          if (next.has(path)) next.delete(path);
                          else next.add(path);
                          return next;
                        })
                      }
                      className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted"
                      aria-label={isCollapsed ? "Expand file results" : "Collapse file results"}
                    >
                      <ChevronRight
                        className={cn("h-3.5 w-3.5 transition-transform", !isCollapsed && "rotate-90")}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const first = matches[0];
                        jump(path, first.line, first.column);
                      }}
                      className="focus-ring flex h-11 min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink">{path}</span>
                      <span className="rounded-full bg-raised px-1.5 py-0.5 text-[9.5px] text-muted">
                        {matches.length}
                      </span>
                    </button>
                  </div>
                  {isCollapsed
                    ? null
                    : matches.map((match, index) => (
                        <button
                          key={`${match.line}-${match.column}-${index}`}
                          type="button"
                          onClick={() => jump(match.path, match.line, match.column)}
                          className="focus-ring flex min-h-11 w-full items-start gap-2 rounded-lg py-1.5 pl-6 pr-2 text-left hover:bg-raised/60"
                        >
                          <span className="w-7 shrink-0 pt-0.5 text-right font-mono text-[10px] text-faint">
                            {match.line}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-mono text-[11px] leading-relaxed text-muted">
                            {match.before}
                            <mark className="rounded-sm bg-accent/25 px-0.5 text-ink">{match.match}</mark>
                            {match.after}
                          </span>
                        </button>
                      ))}
                </div>
              );
            })}
          </>
        )}
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Replace all matches?"
        description={`This will edit ${replaceResult.updates.length} file${
          replaceResult.updates.length === 1 ? "" : "s"
        } and replace ${replaceResult.count} occurrence${
          replaceResult.count === 1 ? "" : "s"
        }.`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={replacing}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void performReplaceAll()} disabled={replacing}>
              {replacing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Replace className="h-4 w-4" />}
              Replace all
            </Button>
          </>
        }
      >
        <p className="pb-1 text-[13px] leading-relaxed text-muted">
          Use the editor&apos;s undo history or source control to inspect the changes
          before committing.
        </p>
      </Modal>
    </div>
  );
}
