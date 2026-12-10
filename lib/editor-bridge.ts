"use client";

import type { EditorView } from "@codemirror/view";

interface EditorBridge {
  view: EditorView | null;
  selectionText: string;
}

const bridge: EditorBridge = { view: null, selectionText: "" };

export function registerEditor(view: EditorView): void {
  bridge.view = view;
  bridge.selectionText = "";
}

export function unregisterEditor(view: EditorView): void {
  if (bridge.view === view) {
    bridge.view = null;
    bridge.selectionText = "";
  }
}

export function getEditorView(): EditorView | null {
  return bridge.view;
}

export function setEditorSelection(text: string): void {
  bridge.selectionText = text;
}

export function getEditorSelection(): string {
  return bridge.selectionText;
}
