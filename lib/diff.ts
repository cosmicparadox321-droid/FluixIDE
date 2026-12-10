import type { DiffRow, FileRecord, GitChange, ParsedEdit, SearchMatch } from "@/lib/types";

const SEARCH_REPLACE_RE =
  /<{5,9}\s*SEARCH\s*\r?\n([\s\S]*?)\r?\n?\s*={5,9}\s*\r?\n([\s\S]*?)\r?\n?\s*>{5,9}\s*REPLACE/g;

function detectFileHeader(before: string): string | null {
  const tail = before.slice(-320);
  const patterns = [
    /(?:^|\n)\s*(?:FILE|File|file)\s*:\s*`?([^\n`]+?)`?\s*(?:\r?\n|$)/g,
    /(?:^|\n)\s*\*\*File:\*\*\s*`?([^\n`]+?)`?\s*(?:\r?\n|$)/g,
    /```[a-zA-Z0-9]*\s+([\w./-]+\.[a-zA-Z0-9]+)\s*\r?\n[^\n]*$/,
  ];
  for (const re of patterns) {
    const matches = Array.from(tail.matchAll(re));
    const last = matches[matches.length - 1];
    if (last?.[1]) {
      const candidate = last[1].trim().replace(/^["'`]|["'`]$/g, "");
      if (candidate.includes("/") || /\.[a-zA-Z0-9]+$/.test(candidate)) return candidate;
    }
  }
  return null;
}

export function parseEdits(content: string, fallbackPath: string | null): ParsedEdit[] {
  const edits: ParsedEdit[] = [];
  for (const match of content.matchAll(SEARCH_REPLACE_RE)) {
    const before = content.slice(0, match.index ?? 0);
    const search = match[1].replace(/\r\n/g, "\n");
    const replace = match[2].replace(/\r\n/g, "\n");
    edits.push({
      filePath: detectFileHeader(before) ?? fallbackPath,
      search,
      replace,
    });
  }
  return edits;
}

export function applySearchReplace(
  source: string,
  search: string,
  replace: string,
): { content: string; applied: boolean } {
  const normalizedSource = source.replace(/\r\n/g, "\n");
  if (search.length === 0) return { content: source, applied: false };
  if (normalizedSource.includes(search)) {
    return { content: normalizedSource.replace(search, replace), applied: true };
  }
  // Tolerate models dropping a trailing newline on the SEARCH block.
  const looseSearch = search.replace(/\n+$/, "");
  if (looseSearch && normalizedSource.includes(looseSearch)) {
    return { content: normalizedSource.replace(looseSearch, replace), applied: true };
  }
  // Tolerate indentation drift by matching a trimmed variant line by line.
  const searchLines = search.split("\n").map((line) => line.trim());
  const sourceLines = normalizedSource.split("\n");
  if (searchLines.length > 1) {
    for (let i = 0; i <= sourceLines.length - searchLines.length; i += 1) {
      let matches = true;
      for (let j = 0; j < searchLines.length; j += 1) {
        if (sourceLines[i + j].trim() !== searchLines[j]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        const replacementLines = replace.split("\n");
        const next = [
          ...sourceLines.slice(0, i),
          ...replacementLines,
          ...sourceLines.slice(i + searchLines.length),
        ];
        return { content: next.join("\n"), applied: true };
      }
    }
  }
  return { content: source, applied: false };
}

export function countLines(value: string): number {
  return value.split("\n").length;
}

/** Simple LCS line diff; capped for mobile performance. */
export function diffLines(oldContent: string, newContent: string): DiffRow[] {
  const a = oldContent.split("\n");
  const b = newContent.split("\n");
  if (a.length * b.length > 400_000) {
    return [
      ...a.map((text, i) => ({ type: "del" as const, text, oldLine: i + 1 })),
      ...b.map((text, i) => ({ type: "add" as const, text, newLine: i + 1 })),
    ];
  }
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      rows.push({ type: "same", text: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: "del", text: a[i], oldLine: i + 1 });
      i += 1;
    } else {
      rows.push({ type: "add", text: b[j], newLine: j + 1 });
      j += 1;
    }
  }
  while (i < a.length) {
    rows.push({ type: "del", text: a[i], oldLine: i + 1 });
    i += 1;
  }
  while (j < b.length) {
    rows.push({ type: "add", text: b[j], newLine: j + 1 });
    j += 1;
  }
  return rows;
}

export function computeChanges(
  files: FileRecord[],
  snapshot: Record<string, string> | null,
): GitChange[] {
  const base = snapshot ?? {};
  const changes: GitChange[] = [];
  const seen = new Set<string>();
  for (const file of files) {
    if (file.isFolder) continue;
    seen.add(file.path);
    const old = base[file.path];
    if (old === undefined) {
      changes.push({ path: file.path, status: "added", oldContent: "", newContent: file.content });
    } else if (old !== file.content) {
      changes.push({
        path: file.path,
        status: "modified",
        oldContent: old,
        newContent: file.content,
      });
    }
  }
  for (const path of Object.keys(base)) {
    if (!seen.has(path)) {
      changes.push({ path, status: "deleted", oldContent: base[path], newContent: "" });
    }
  }
  return changes.sort((x, y) => x.path.localeCompare(y.path));
}

export interface SearchOptions {
  caseSensitive: boolean;
  regex: boolean;
}

export function searchWorkspace(
  files: FileRecord[],
  query: string,
  options: SearchOptions,
): { matches: SearchMatch[]; error: string | null; truncated: boolean } {
  if (!query) return { matches: [], error: null, truncated: false };
  let matcher: RegExp;
  try {
    const escaped = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    matcher = new RegExp(escaped, options.caseSensitive ? "g" : "gi");
  } catch (err) {
    return { matches: [], error: err instanceof Error ? err.message : "Invalid pattern", truncated: false };
  }
  const matches: SearchMatch[] = [];
  let truncated = false;
  const MAX = 250;
  outer: for (const file of files) {
    if (file.isFolder) continue;
    const lines = file.content.split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i];
      matcher.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = matcher.exec(lineText)) !== null) {
        if (match[0].length === 0) {
          matcher.lastIndex += 1;
          continue;
        }
        matches.push({
          path: file.path,
          line: i + 1,
          column: match.index + 1,
          lineText,
          before: lineText.slice(0, match.index),
          match: match[0],
          after: lineText.slice(match.index + match[0].length),
        });
        if (matches.length >= MAX) {
          truncated = true;
          break outer;
        }
        if (!matcher.global) break;
      }
    }
  }
  return { matches, error: null, truncated };
}

export function replaceWorkspace(
  files: FileRecord[],
  query: string,
  replacement: string,
  options: SearchOptions,
): { updates: Array<{ path: string; content: string }>; count: number } {
  if (!query) return { updates: [], count: 0 };
  let matcher: RegExp;
  try {
    const escaped = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    matcher = new RegExp(escaped, options.caseSensitive ? "g" : "gi");
  } catch {
    return { updates: [], count: 0 };
  }
  const updates: Array<{ path: string; content: string }> = [];
  let count = 0;
  for (const file of files) {
    if (file.isFolder) continue;
    let hits = 0;
    const content = file.content.replace(matcher, (...args) => {
      hits += 1;
      return options.regex ? expandReplacement(replacement, args) : replacement;
    });
    if (hits > 0) {
      updates.push({ path: file.path, content });
      count += hits;
    }
  }
  return { updates, count };
}

function expandReplacement(replacement: string, args: unknown[]): string {
  return replacement.replace(/\$(\$|&|1|2|3|4|5|6|7|8|9)/g, (token, group: string) => {
    if (group === "$") return "$";
    if (group === "&") return String(args[0] ?? "");
    const idx = Number(group);
    return String(args[idx] ?? "");
  });
}
