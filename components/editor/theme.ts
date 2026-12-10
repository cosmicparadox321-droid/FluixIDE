import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { Extension } from "@codemirror/state";
import type { Theme } from "@/lib/types";

const darkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword], color: "#c4a7ff" },
  { tag: [t.name, t.deleted, t.character, t.propertyName, t.macroName], color: "#e6ebf2" },
  { tag: [t.variableName, t.labelName], color: "#d6dde8" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#8fb8ff" },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: "#ffd08a" },
  { tag: [t.typeName, t.className, t.namespace], color: "#7fd8c8" },
  { tag: [t.number, t.integer, t.float, t.bool, t.null], color: "#f2b48c" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#a8d58f" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "#697787", fontStyle: "italic" },
  { tag: [t.tagName], color: "#f08d7e" },
  { tag: [t.attributeName], color: "#e7c77a" },
  { tag: [t.operator], color: "#9fb0c4" },
  { tag: [t.punctuation, t.separator, t.bracket], color: "#8a97a8" },
  { tag: [t.meta, t.annotation, t.processingInstruction], color: "#8b9cb5" },
  { tag: [t.heading], color: "#e6ebf2", fontWeight: "700" },
  { tag: [t.link, t.url], color: "#8fb8ff", textDecoration: "underline" },
  { tag: [t.emphasis], fontStyle: "italic" },
  { tag: [t.strong], fontWeight: "700" },
  { tag: [t.strikethrough], textDecoration: "line-through" },
  { tag: [t.invalid], color: "#ff8a8a" },
]);

const lightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword], color: "#7b4fd6" },
  { tag: [t.name, t.deleted, t.character, t.propertyName, t.macroName], color: "#1a2230" },
  { tag: [t.variableName, t.labelName], color: "#273244" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#245cc4" },
  { tag: [t.definition(t.variableName), t.definition(t.propertyName)], color: "#9a5b00" },
  { tag: [t.typeName, t.className, t.namespace], color: "#0a7a6c" },
  { tag: [t.number, t.integer, t.float, t.bool, t.null], color: "#b45309" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "#2f7a35" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "#7c8898", fontStyle: "italic" },
  { tag: [t.tagName], color: "#c2410c" },
  { tag: [t.attributeName], color: "#946200" },
  { tag: [t.operator], color: "#536174" },
  { tag: [t.punctuation, t.separator, t.bracket], color: "#617085" },
  { tag: [t.meta, t.annotation, t.processingInstruction], color: "#51617a" },
  { tag: [t.heading], color: "#111827", fontWeight: "700" },
  { tag: [t.link, t.url], color: "#245cc4", textDecoration: "underline" },
  { tag: [t.emphasis], fontStyle: "italic" },
  { tag: [t.strong], fontWeight: "700" },
  { tag: [t.strikethrough], textDecoration: "line-through" },
  { tag: [t.invalid], color: "#b91c1c" },
]);

export function createEditorTheme(mode: Theme): Extension[] {
  const dark = mode === "dark";
  const theme = EditorView.theme(
    {
      "&": {
        color: dark ? "#dfe5ee" : "#1a2230",
        backgroundColor: dark ? "#0d1116" : "#ffffff",
        fontSize: "var(--cm-font-size, 14px)",
      },
      ".cm-content": {
        fontFamily:
          'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
        lineHeight: "1.65",
        padding: "12px 0 40vh",
        caretColor: dark ? "#8fb8ff" : "#245cc4",
      },
      ".cm-scroller": {
        overflow: "auto",
        WebkitOverflowScrolling: "touch",
      },
      "&.cm-focused": { outline: "none" },
      ".cm-gutters": {
        backgroundColor: dark ? "#0d1116" : "#ffffff",
        color: dark ? "#4d5a6b" : "#9aa6b5",
        border: "none",
        paddingLeft: "6px",
      },
      ".cm-lineNumbers .cm-gutterElement": {
        minWidth: "28px",
        padding: "0 8px 0 4px",
      },
      ".cm-activeLine": {
        backgroundColor: dark ? "rgba(255,255,255,0.035)" : "rgba(15,23,42,0.035)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "transparent",
        color: dark ? "#9fb0c4" : "#52606f",
      },
      ".cm-selectionBackground, ::selection": {
        backgroundColor: dark ? "rgba(124,150,255,0.28) !important" : "rgba(70,101,232,0.20) !important",
      },
      "&.cm-focused .cm-selectionBackground": {
        backgroundColor: dark ? "rgba(124,150,255,0.32) !important" : "rgba(70,101,232,0.22) !important",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: dark ? "#8fb8ff" : "#245cc4",
        borderLeftWidth: "2px",
      },
      ".cm-matchingBracket": {
        backgroundColor: dark ? "rgba(124,150,255,0.22)" : "rgba(70,101,232,0.14)",
        outline: dark ? "1px solid rgba(124,150,255,0.5)" : "1px solid rgba(70,101,232,0.35)",
      },
      ".cm-nonmatchingBracket": { color: "#ff8a8a" },
      ".cm-tooltip": {
        backgroundColor: dark ? "#171d25" : "#ffffff",
        border: `1px solid ${dark ? "#2a333f" : "#e3e8ef"}`,
        borderRadius: "10px",
        overflow: "hidden",
        boxShadow: "0 16px 48px rgba(0,0,0,0.25)",
      },
      ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
        backgroundColor: dark ? "#263247" : "#eef2ff",
        color: dark ? "#eef2f7" : "#1a2230",
      },
      ".cm-panels": {
        backgroundColor: dark ? "#121820" : "#f5f7fa",
        color: dark ? "#dfe5ee" : "#1a2230",
        border: "none",
      },
      ".cm-search": {
        display: "flex",
        flexWrap: "wrap",
        gap: "6px",
        padding: "8px",
        fontSize: "13px",
      },
      ".cm-search input, .cm-search button": {
        minHeight: "36px",
        borderRadius: "8px",
        border: `1px solid ${dark ? "#2a333f" : "#dde3eb"}`,
        backgroundColor: dark ? "#0d1116" : "#ffffff",
        color: dark ? "#dfe5ee" : "#1a2230",
        padding: "0 8px",
      },
      ".cm-search label": { display: "inline-flex", alignItems: "center", gap: "4px" },
      ".cm-button": { backgroundImage: "none" },
      ".cm-foldPlaceholder": {
        backgroundColor: dark ? "#1d2530" : "#eef1f5",
        border: "none",
        color: dark ? "#9fb0c4" : "#52606f",
      },
      ".cm-placeholder": { color: dark ? "#5b6879" : "#98a3b3" },
    },
    { dark },
  );
  return [theme, syntaxHighlighting(dark ? darkHighlight : lightHighlight)];
}
