"use client";

import {
  cursorCharLeft,
  cursorCharRight,
  cursorLineDown,
  cursorLineUp,
  indentMore,
  redo,
  toggleComment,
  undo,
} from "@codemirror/commands";
import { EditorSelection } from "@codemirror/state";
import type { Command } from "@codemirror/view";
import {
  AlignLeft,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  MessageSquareCode,
  Redo2,
  Undo2,
} from "lucide-react";
import { getEditorView } from "@/lib/editor-bridge";
import { formatSource } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface AccessoryBarProps {
  filePath: string;
  tabSize: number;
  className?: string;
}

const SYMBOLS: Array<{ label: string; insert: string; pair?: [string, string] }> = [
  { label: "Tab", insert: "\t" },
  { label: "{", insert: "{}", pair: ["{", "}"] },
  { label: "}", insert: "}" },
  { label: "(", insert: "()", pair: ["(", ")"] },
  { label: ")", insert: ")" },
  { label: "[", insert: "[]", pair: ["[", "]"] },
  { label: "]", insert: "]" },
  { label: ";", insert: ";" },
  { label: "=", insert: "=" },
  { label: "=>", insert: " => " },
  { label: '"', insert: '""', pair: ['"', '"'] },
  { label: "'", insert: "''", pair: ["'", "'"] },
  { label: "/", insert: "/" },
  { label: "<", insert: "<" },
  { label: ">", insert: ">" },
];

function runCommand(command: Command): void {
  const view = getEditorView();
  if (!view) return;
  command(view);
  view.focus();
}

function insertAtCursor(text: string, pair?: [string, string], tabSize = 2): void {
  const view = getEditorView();
  if (!view) return;
  const sel = view.state.selection.main;
  if (pair) {
    const [open, close] = pair;
    if (sel.empty) {
      view.dispatch({
        changes: { from: sel.from, insert: open + close },
        selection: EditorSelection.cursor(sel.from + open.length),
      });
    } else {
      const selected = view.state.sliceDoc(sel.from, sel.to);
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: open + selected + close },
        selection: EditorSelection.range(
          sel.from + open.length,
          sel.from + open.length + selected.length,
        ),
      });
    }
  } else if (text === "\t") {
    if (!sel.empty) {
      indentMore(view);
    } else {
      const line = view.state.doc.lineAt(sel.from);
      const column = sel.from - line.from;
      const width = tabSize;
      const spaces = width - (column % width) || width;
      view.dispatch({
        changes: { from: sel.from, insert: " ".repeat(spaces) },
        selection: EditorSelection.cursor(sel.from + spaces),
      });
    }
  } else {
    const insert = text === " => " ? "=>" : text;
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert },
      selection: EditorSelection.cursor(sel.from + insert.length),
    });
  }
  view.focus();
}

async function formatActiveFile(filePath: string): Promise<void> {
  const view = getEditorView();
  if (!view) return;
  const result = await formatSource(filePath, view.state.doc.toString());
  if (result.error || result.content === undefined) {
    toast.warning(result.error ?? "Formatting failed.");
    return;
  }
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: result.content },
    selection: EditorSelection.cursor(Math.min(view.state.selection.main.from, result.content.length)),
    userEvent: "format",
  });
  view.focus();
  toast.success("Formatting applied");
}

function ToolButton({
  label,
  onPress,
  children,
  wide,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      className={cn(
        "flex h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center rounded-lg px-2.5 text-[13px] font-medium text-ink/85 transition-colors active:bg-raised",
        wide && "min-w-14",
      )}
    >
      {children}
    </button>
  );
}

export function AccessoryBar({ filePath, tabSize, className }: AccessoryBarProps) {
  return (
    <div
      className={cn(
        "border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl",
        className,
      )}
      role="toolbar"
      aria-label="Code editing toolbar"
    >
      <div className="no-scrollbar flex h-12 items-center gap-0.5 overflow-x-auto px-1.5">
        <div className="flex items-center gap-0.5 border-r border-line pr-1.5">
          <ToolButton label="Undo" onPress={() => runCommand(undo)}>
            <Undo2 className="h-[18px] w-[18px]" />
          </ToolButton>
          <ToolButton label="Redo" onPress={() => runCommand(redo)}>
            <Redo2 className="h-[18px] w-[18px]" />
          </ToolButton>
          <ToolButton label="Toggle comment" onPress={() => runCommand(toggleComment)}>
            <MessageSquareCode className="h-[18px] w-[18px]" />
          </ToolButton>
          <ToolButton label="Format code" onPress={() => void formatActiveFile(filePath)}>
            <AlignLeft className="h-[18px] w-[18px]" />
          </ToolButton>
        </div>
        {SYMBOLS.map((symbol) => (
          <ToolButton
            key={symbol.label}
            label={`Insert ${symbol.label}`}
            onPress={() => insertAtCursor(symbol.insert, symbol.pair, tabSize)}
          >
            <span className={cn("font-mono", symbol.label.length > 1 && "text-xs")}>{symbol.label}</span>
          </ToolButton>
        ))}
        <div className="mx-0.5 h-6 w-px shrink-0 bg-line" />
        <ToolButton label="Move cursor left" onPress={() => runCommand(cursorCharLeft)}>
          <ArrowLeft className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label="Move cursor right" onPress={() => runCommand(cursorCharRight)}>
          <ArrowRight className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label="Move cursor up" onPress={() => runCommand(cursorLineUp)}>
          <ArrowUp className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label="Move cursor down" onPress={() => runCommand(cursorLineDown)}>
          <ArrowDown className="h-[18px] w-[18px]" />
        </ToolButton>
        <span className="w-2 shrink-0" aria-hidden />
      </div>
    </div>
  );
}
