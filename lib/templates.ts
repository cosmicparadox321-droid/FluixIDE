import type { FileRecord, ProjectTemplate } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";

interface TemplateFile {
  path: string;
  content: string;
}

export const TEMPLATE_LABELS: Record<ProjectTemplate, { label: string; hint: string }> = {
  html: { label: "HTML / CSS / JS", hint: "Static web app with live preview" },
  python: { label: "Python", hint: "Scripts and modules" },
  node: { label: "Node", hint: "Node.js package" },
  blank: { label: "Blank", hint: "Start from an empty project" },
};

const README = `# Your project

Built with **Fluixide** — a mobile-first, AI-native IDE.

## Getting started
- Open the **Explorer** to add or organize files.
- Edit code with the touch accessory bar above the keyboard.
- Ask the **AI** assistant for changes; review the inline diff, then accept.
- Hit **Run** to preview the app and inspect console output.

## Notes
This project lives on your device while you are in guest mode. Sign in with
Supabase credentials configured by the operator to sync across devices.
`;

const HTML_TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hello, Fluixide</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="card">
      <p class="eyebrow">Live preview</p>
      <h1>Hello, Fluixide <span class="spark">✦</span></h1>
      <p class="lede">
        Edit <code>index.html</code>, <code>styles.css</code> or
        <code>script.js</code> and watch this canvas update.
      </p>
      <button id="tap" class="tap" type="button">Tap me</button>
      <p id="count" class="count" aria-live="polite">0 taps</p>
    </main>
    <script src="script.js"></script>
  </body>
</html>
`;

const STYLES_TEMPLATE = `:root {
  color-scheme: dark;
  --bg: #0b0e12;
  --card: #12161c;
  --ink: #eef2f7;
  --muted: #8e99a8;
  --accent: #7c96ff;
  --line: #242b34;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: radial-gradient(circle at 20% 0%, #18202b 0%, var(--bg) 55%);
  color: var(--ink);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.card {
  width: min(520px, 100%);
  padding: 40px 32px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: linear-gradient(180deg, #161b22, var(--card));
  box-shadow: 0 24px 80px rgb(0 0 0 / 0.35);
  text-align: center;
}

.eyebrow {
  margin: 0 0 12px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}

h1 {
  margin: 0;
  font-size: clamp(28px, 6vw, 40px);
  letter-spacing: -0.03em;
}

.spark { color: var(--accent); }

.lede {
  margin: 16px auto 28px;
  max-width: 40ch;
  line-height: 1.6;
  color: var(--muted);
}

code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.9em;
  color: var(--ink);
}

.tap {
  min-height: 48px;
  min-width: 160px;
  padding: 0 24px;
  border: 0;
  border-radius: 999px;
  background: var(--accent);
  color: #0b0e12;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
  transition: transform 150ms ease, filter 150ms ease;
}

.tap:active { transform: scale(0.97); filter: brightness(0.92); }

.count {
  margin: 16px 0 0;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
`;

const SCRIPT_TEMPLATE = `const button = document.getElementById("tap");
const counter = document.getElementById("count");
let taps = 0;

button.addEventListener("click", () => {
  taps += 1;
  counter.textContent = taps + (taps === 1 ? " tap" : " taps");
  console.log("Tapped", taps, { at: new Date().toISOString() });
});
`;

const PYTHON_TEMPLATE = `"""Fluixide Python starter."""


def greet(name: str) -> str:
    return f"Hello, {name}!"


if __name__ == "__main__":
    print(greet("Fluixide"))
`;

const NODE_PACKAGE = `{
  "name": "fluixide-node-app",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "main": "index.js",
  "scripts": {
    "start": "node index.js"
  }
}
`;

const NODE_INDEX = `import { greet } from "./lib/greet.js";

console.log(greet("Fluixide"));
`;

const NODE_GREET = `export function greet(name) {
  return \`Hello, \${name}!\`;
}
`;

export function templateFiles(template: ProjectTemplate): TemplateFile[] {
  switch (template) {
    case "html":
      return [
        { path: "index.html", content: HTML_TEMPLATE },
        { path: "styles.css", content: STYLES_TEMPLATE },
        { path: "script.js", content: SCRIPT_TEMPLATE },
        { path: "README.md", content: README },
      ];
    case "python":
      return [
        { path: "main.py", content: PYTHON_TEMPLATE },
        { path: "requirements.txt", content: "# Add dependencies here\n" },
        { path: "README.md", content: README },
      ];
    case "node":
      return [
        { path: "package.json", content: NODE_PACKAGE },
        { path: "index.js", content: NODE_INDEX },
        { path: "lib/greet.js", content: NODE_GREET },
        { path: "README.md", content: README },
      ];
    case "blank":
    default:
      return [{ path: "README.md", content: README }];
  }
}

export function buildTemplateRecords(projectId: string, template: ProjectTemplate): FileRecord[] {
  return templateFiles(template).map((file) => ({
    id: uid("file"),
    projectId,
    path: file.path,
    content: file.content,
    isFolder: false,
    updatedAt: nowIso(),
  }));
}

export function templateSnapshot(template: ProjectTemplate): Record<string, string> {
  const snapshot: Record<string, string> = {};
  for (const file of templateFiles(template)) snapshot[file.path] = file.content;
  return snapshot;
}
