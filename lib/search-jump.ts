"use client";

import { EditorSelection } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { getEditorView } from "@/lib/editor-bridge";
import { clamp } from "@/lib/utils";

export function jumpToLine(line: number, column = 1): void {
  let attempts = 0;
  const attempt = () => {
    const view = getEditorView();
    if (!view) {
      attempts += 1;
      if (attempts < 30) window.setTimeout(attempt, 60);
      return;
    }
    const doc = view.state.doc;
    const targetLine = doc.line(clamp(line, 1, doc.lines));
    const pos = clamp(
      targetLine.from + Math.max(0, column - 1),
      targetLine.from,
      targetLine.to,
    );
    view.dispatch({
      selection: EditorSelection.cursor(pos),
      effects: EditorView.scrollIntoView(pos, { y: "center" }),
    });
    view.focus();
  };
  window.setTimeout(attempt, 40);
}
