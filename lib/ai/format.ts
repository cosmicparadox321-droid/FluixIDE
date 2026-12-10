import { parseEdits } from "@/lib/diff";
import type { ParsedEdit } from "@/lib/types";

export interface AssistantContent {
  display: string;
  edits: ParsedEdit[];
}

export function stripEditBlocks(content: string): string {
  let out = content;
  out = out.replace(
    /(?:^|\n)[ \t]*(?:FILE|File|file)\s*:\s*`?[^\n`]+?`?[ \t]*(?=\r?\n\s*<{5,9}\s*SEARCH)/g,
    "\n",
  );
  out = out.replace(/<{5,9}\s*SEARCH\s*\r?\n[\s\S]*?\r?\n?\s*>{5,9}\s*REPLACE/g, "");
  // Streaming can leave a partial block at the tail.
  out = out.replace(
    /(?:^|\n)[ \t]*(?:FILE|File|file)\s*:\s*`?[^\n`]+`?[ \t]*(?=\r?\n\s*<{5,9}\s*SEARCH)[\s\S]*$/g,
    "",
  );
  out = out.replace(/(?:^|\n)[ \t]*<{5,9}\s*SEARCH[\s\S]*$/g, "");
  out = out.replace(/```[a-zA-Z0-9-]*[ \t]*\r?\n[ \t]*```/g, "");
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export function splitAssistantContent(
  content: string,
  fallbackPath: string | null,
): AssistantContent {
  const edits = parseEdits(content, fallbackPath);
  return {
    display: stripEditBlocks(content),
    edits,
  };
}
