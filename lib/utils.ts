export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function uid(prefix = ""): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${id}` : id;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function extname(path: string): string {
  const name = path.split("/").pop() ?? "";
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}

export function basename(path: string): string {
  return path.split("/").filter(Boolean).pop() ?? path;
}

export function dirname(path: string): string {
  const parts = path.split("/").filter(Boolean);
  parts.pop();
  return parts.join("/");
}

export function normalizePath(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      out.pop();
      continue;
    }
    out.push(part);
  }
  return out.join("/");
}

export function relativePath(fromFile: string, target: string): string {
  const from = dirname(fromFile).split("/").filter(Boolean);
  const to = target.split("/").filter(Boolean);
  let common = 0;
  while (common < from.length && common < to.length && from[common] === to[common]) {
    common += 1;
  }
  const ups = Array.from({ length: from.length - common }, () => "..");
  return [...ups, ...to.slice(common)].join("/") || ".";
}

export function languageLabel(path: string): string {
  const ext = extname(path);
  const map: Record<string, string> = {
    ts: "TypeScript",
    tsx: "TypeScript React",
    js: "JavaScript",
    jsx: "JavaScript React",
    mjs: "JavaScript",
    cjs: "JavaScript",
    html: "HTML",
    htm: "HTML",
    css: "CSS",
    scss: "SCSS",
    py: "Python",
    json: "JSON",
    md: "Markdown",
    mdx: "Markdown",
    txt: "Text",
    yml: "YAML",
    yaml: "YAML",
    sql: "SQL",
    sh: "Shell",
  };
  return map[ext] ?? (ext ? ext.toUpperCase() : "Text");
}

export function fileIconColor(path: string): string {
  const ext = extname(path);
  switch (ext) {
    case "html":
    case "htm":
      return "#E8743B";
    case "css":
    case "scss":
      return "#5B8DEF";
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return "#E6C15A";
    case "ts":
    case "tsx":
      return "#3D8BD4";
    case "py":
      return "#57A6D9";
    case "json":
      return "#B7A15B";
    case "md":
    case "mdx":
      return "#9AA4B2";
    default:
      return "#8B95A5";
  }
}

export function isTextFile(path: string): boolean {
  const binary = new Set([
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "ico",
    "woff",
    "woff2",
    "ttf",
    "otf",
    "eot",
    "pdf",
    "zip",
    "mp3",
    "mp4",
    "mov",
    "wasm",
    "avif",
  ]);
  return !binary.has(extname(path));
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
