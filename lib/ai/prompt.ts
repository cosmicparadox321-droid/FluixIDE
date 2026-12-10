import type { AiChatContext } from "@/lib/ai/types";

const MAX_FILE_CHARS = 24_000;
const MAX_TOTAL_CONTEXT = 90_000;

function truncate(value: string, limit = MAX_FILE_CHARS): string {
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}\n\n… [truncated ${value.length - limit} characters]`;
}

export function buildSystemPrompt(): string {
  return `You are Fluixide, an expert AI coding assistant embedded in a mobile-first IDE.

You help the user write, refactor, debug and explain code. Be concise and practical. Prefer short explanatory prose over long lectures.

## Code edits — strict output format
When the user asks you to change code, DO NOT dump whole files. Return one or more SEARCH/REPLACE blocks in exactly this shape:

FILE: path/to/file.ext
<<<<<<< SEARCH
exact original text
=======
replacement text
>>>>>>> REPLACE

Rules for edit blocks:
- Put \`FILE: <workspace-relative path>\` on its own line immediately before every block. Do not prefix paths with a leading slash.
- SEARCH must reproduce the existing file text EXACTLY, including indentation, blank lines and trailing punctuation. Include enough surrounding lines to be unique in that file.
- REPLACE contains only the replacement for that SEARCH region. Keep unchanged code out of the block.
- Never wrap the SEARCH/REPLACE markers themselves in markdown code fences.
- Multiple blocks may target the same or different files.
- To create a new file, use an empty SEARCH block:
FILE: new-file.ext
<<<<<<< SEARCH
=======
file contents
>>>>>>> REPLACE
- When no code change is needed (a question, an explanation), answer normally with markdown and do not emit any SEARCH/REPLACE blocks.

## Style
- Match the existing code style, quoting and naming conventions.
- Keep changes focused and minimal.
- If a request is ambiguous, make the most reasonable choice and state the assumption briefly.
- For console errors, explain the likely cause briefly and propose a fix as edit blocks.`;
}

export function buildContextMessage(context: AiChatContext): string {
  const parts: string[] = [];
  parts.push(`Project: ${context.projectName}${context.template ? ` (${context.template} template)` : ""}`);
  if (context.tree.length > 0) {
    parts.push(`File tree:\n${context.tree.slice(0, 300).join("\n")}`);
  }
  if (context.activePath) {
    parts.push(`Active file: ${context.activePath}`);
  }
  if (context.activeContent !== null) {
    parts.push(
      `Active file content:\n\`\`\`${context.activePath?.split(".").pop() ?? ""}\n${truncate(context.activeContent)}\n\`\`\``,
    );
  }
  if (context.selection) {
    parts.push(`Selected snippet:\n\`\`\`\n${truncate(context.selection, 12_000)}\n\`\`\``);
  }
  const pinned = context.pinnedFiles.slice(0, 6);
  if (pinned.length > 0) {
    let used = parts.join("\n").length;
    const blocks: string[] = [];
    for (const file of pinned) {
      if (used > MAX_TOTAL_CONTEXT) break;
      const body = truncate(file.content, Math.max(4_000, MAX_TOTAL_CONTEXT - used));
      blocks.push(`Pinned file: ${file.path}\n\`\`\`\n${body}\n\`\`\``);
      used += body.length;
    }
    parts.push(blocks.join("\n\n"));
  }
  return `## Workspace context (automatically attached)\n\n${parts.join("\n\n")}`;
}

export function buildFallbackReply(
  prompt: string,
  context: AiChatContext,
  options: { reason?: "offline" | "provider-error" } = {},
): string {
  const lower = prompt.toLowerCase();
  const file = context.activePath;
  const content = context.activeContent ?? "";
  const lines = content.split("\n");
  const firstMeaningful = lines.findIndex((line) => line.trim().length > 0);
  const anchor = firstMeaningful >= 0 ? lines[firstMeaningful] : "";

  const providerError = options.reason === "provider-error";
  const offNote = providerError
    ? "> **AI provider unavailable** — the request failed, so the local demonstration " +
      "assistant answered instead. The provider error is shown above; retry when it recovers."
    : "> **Offline assistant mode** — no `OPENROUTER_API_KEY` or `GEMINI_API_KEY` is configured. " +
      "Set one in `.env.local` to enable real streaming answers. Below is a local demonstration of the diff engine.";
  const closingNote = providerError
    ? "Retry the request once the AI provider is available again."
    : "Connect an AI provider key for full codebase-aware changes.";

  if (!file || !anchor) {
    return `${offNote}

I can help with your project, but there is no active text file to edit yet. Open a file in the Explorer, then ask again.`;
  }

  if (/preview|run|console|error|fix/i.test(lower)) {
    return `${offNote}

Here is a safe starting point: add a small diagnostic log to the active file so you can confirm it is executing.

FILE: ${file}
<<<<<<< SEARCH
${anchor}
=======
${anchor}
${commentLine(file, "AI diagnostics: this file is loaded")}
>>>>>>> REPLACE

Open **Run** to watch the console output. ${closingNote}`;
  }

  return `${offNote}

I received your request: “${prompt.trim().slice(0, 180)}”

Here is a minimal, reviewable edit that marks the active file as touched by the assistant. Accept or reject it with the diff controls below.

FILE: ${file}
<<<<<<< SEARCH
${anchor}
=======
${anchor}
${commentLine(file, `Fluixide AI note: ${prompt.trim().replace(/\n/g, " ").slice(0, 120)}`)}
>>>>>>> REPLACE

${closingNote}`;
}

function commentLine(path: string, text: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  if (["html", "xml", "svg", "md"].includes(ext ?? "")) return `<!-- ${text} -->`;
  if (["css", "scss"].includes(ext ?? "")) return `/* ${text} */`;
  if (["py", "sh", "yml", "yaml", "toml"].includes(ext ?? "")) return `# ${text}`;
  return `// ${text}`;
}

export function buildMockCommitMessage(paths: string[], instruction?: string): string {
  const count = paths.length;
  const listed = paths.slice(0, 3).join(", ");
  const more = count > 3 ? ` +${count - 3} more` : "";
  if (instruction?.trim()) {
    const clean = instruction.trim().replace(/\s+/g, " ");
    return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
  }
  if (count === 1) return `Update ${listed}`;
  return `Update ${count} files (${listed}${more})`;
}
