"use client";

import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { python } from "@codemirror/lang-python";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import type { Extension } from "@codemirror/state";
import type { EditorSelection, Theme } from "@/lib/types";
import { extname } from "@/lib/utils";
import { createEditorTheme } from "@/components/editor/theme";
import { registerEditor, unregisterEditor, setEditorSelection } from "@/lib/editor-bridge";

interface CodeEditorProps {
  filePath: string;
  value: string;
  theme: Theme;
  fontSize: number;
  wordWrap: boolean;
  tabSize: number;
  onChange: (value: string) => void;
  onSelectionChange?: (selection: EditorSelection) => void;
  onSave?: () => void;
  onRun?: () => void;
}

function languageFor(path: string): Extension {
  const ext = extname(path);
  switch (ext) {
    case "ts":
      return javascript({ typescript: true });
    case "tsx":
      return javascript({ typescript: true, jsx: true });
    case "js":
    case "mjs":
    case "cjs":
      return javascript();
    case "jsx":
      return javascript({ jsx: true });
    case "html":
    case "htm":
      return html();
    case "css":
    case "scss":
      return css();
    case "py":
      return python();
    case "json":
      return json();
    case "md":
    case "mdx":
      return markdown();
    default:
      return [];
  }
}

function syncDocument(view: EditorView, next: string): void {
  const current = view.state.doc.toString();
  if (current === next) return;
  let start = 0;
  const maxStart = Math.min(current.length, next.length);
  while (start < maxStart && current[start] === next[start]) start += 1;
  let oldEnd = current.length;
  let newEnd = next.length;
  while (oldEnd > start && newEnd > start && current[oldEnd - 1] === next[newEnd - 1]) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  view.dispatch({
    changes: { from: start, to: oldEnd, insert: next.slice(start, newEnd) },
  });
}

export function CodeEditor({
  filePath,
  value,
  theme,
  fontSize,
  wordWrap,
  tabSize,
  onChange,
  onSelectionChange,
  onSave,
  onRun,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSelectionRef = useRef(onSelectionChange);
  const onSaveRef = useRef(onSave);
  const onRunRef = useRef(onRun);
  const valueRef = useRef(value);
  const themeRef = useRef(theme);
  const wrapRef = useRef(wordWrap);
  const tabRef = useRef(tabSize);
  const fontRef = useRef(fontSize);

  onChangeRef.current = onChange;
  onSelectionRef.current = onSelectionChange;
  onSaveRef.current = onSave;
  onRunRef.current = onRun;
  valueRef.current = value;
  themeRef.current = theme;
  wrapRef.current = wordWrap;
  tabRef.current = tabSize;
  fontRef.current = fontSize;

  const themeCompartment = useRef(new Compartment()).current;
  const wrapCompartment = useRef(new Compartment()).current;
  const tabCompartment = useRef(new Compartment()).current;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: valueRef.current,
        extensions: [
          basicSetup,
          themeCompartment.of(createEditorTheme(themeRef.current)),
          wrapCompartment.of(wrapRef.current ? EditorView.lineWrapping : []),
          tabCompartment.of([
            EditorState.tabSize.of(tabRef.current),
            indentUnit.of(" ".repeat(tabRef.current)),
          ]),
          languageFor(filePath),
          EditorView.contentAttributes.of({
            "aria-label": `Code editor: ${filePath}`,
            autocapitalize: "off",
            autocorrect: "off",
            spellcheck: "false",
          }),
          Prec.highest(
            keymap.of([
              {
                key: "Mod-s",
                preventDefault: true,
                run: () => {
                  onSaveRef.current?.();
                  return true;
                },
              },
              {
                key: "Mod-Enter",
                preventDefault: true,
                run: () => {
                  onRunRef.current?.();
                  return true;
                },
              },
            ]),
          ),
          keymap.of([indentWithTab]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged) {
              const sel = update.state.selection.main;
              const text = update.state.sliceDoc(sel.from, sel.to);
              const line = update.state.doc.lineAt(sel.from);
              setEditorSelection(text);
              onSelectionRef.current?.({
                text,
                from: sel.from,
                to: sel.to,
                line: line.number,
                column: sel.from - line.from + 1,
              });
            }
          }),
        ],
      }),
    });

    viewRef.current = view;
    registerEditor(view);

    return () => {
      unregisterEditor(view);
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filePath]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: themeCompartment.reconfigure(createEditorTheme(theme)) });
  }, [theme, themeCompartment]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wrapCompartment.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    });
  }, [wordWrap, wrapCompartment]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: tabCompartment.reconfigure([
        EditorState.tabSize.of(tabSize),
        indentUnit.of(" ".repeat(tabSize)),
      ]),
    });
  }, [tabSize, tabCompartment]);

  useEffect(() => {
    const view = viewRef.current;
    if (view) syncDocument(view, value);
  }, [value]);

  return (
    <div
      ref={hostRef}
      className="h-full w-full overflow-hidden"
      style={{ ["--cm-font-size" as string]: `${fontSize}px` }}
    />
  );
}
