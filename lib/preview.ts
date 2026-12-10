import type { FileRecord } from "@/lib/types";
import { dirname, normalizePath } from "@/lib/utils";

export interface PreviewBuild {
  supported: boolean;
  html: string;
  entryPath: string | null;
  reason?: string;
}

const CONSOLE_BRIDGE = String.raw`
(function () {
  var SOURCE = "fluixide-preview";
  function stringify(value) {
    if (value === undefined) return "undefined";
    if (value === null) return "null";
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return String(value);
    if (typeof value === "function") return "[function " + (value.name || "anonymous") + "]";
    if (value instanceof Error) return value.name + ": " + value.message;
    if (typeof Element !== "undefined" && value instanceof Element) {
      return "<" + value.tagName.toLowerCase() + (value.id ? "#" + value.id : "") + ">";
    }
    try {
      var seen = [];
      var json = JSON.stringify(value, function (key, val) {
        if (typeof val === "object" && val !== null) {
          if (seen.indexOf(val) >= 0) return "[Circular]";
          seen.push(val);
        }
        if (typeof val === "function") return "[function]";
        if (typeof val === "bigint") return String(val);
        return val;
      });
      return json === undefined ? String(value) : json;
    } catch (err) {
      try { return String(value); } catch (e) { return "[unserializable]"; }
    }
  }
  function post(level, args) {
    try {
      window.parent.postMessage({
        source: SOURCE,
        type: "console",
        level: level,
        args: Array.prototype.slice.call(args).map(function (arg) {
          var text = stringify(arg);
          return text.length > 4000 ? text.slice(0, 4000) + "…" : text;
        }),
        time: Date.now()
      }, "*");
    } catch (err) {}
  }
  ["log", "info", "warn", "error", "debug"].forEach(function (kind) {
    var original = console[kind] ? console[kind].bind(console) : function () {};
    console[kind] = function () {
      var level = kind === "info" || kind === "debug" ? "log" : kind;
      post(level, arguments);
      try { original.apply(console, arguments); } catch (err) {}
    };
  });
  window.addEventListener("error", function (event) {
    post("error", [event.message + (event.lineno ? " (line " + event.lineno + ")" : "")]);
  });
  window.addEventListener("unhandledrejection", function (event) {
    post("error", ["Unhandled promise rejection: " + stringify(event.reason)]);
  });
  window.parent.postMessage({ source: SOURCE, type: "ready", time: Date.now() }, "*");
})();
`;

function safeAttr(ref: string): string {
  return ref.trim().replace(/^['"]|['"]$/g, "");
}

function isExternalRef(ref: string): boolean {
  return (
    !ref ||
    ref.startsWith("http://") ||
    ref.startsWith("https://") ||
    ref.startsWith("//") ||
    ref.startsWith("data:") ||
    ref.startsWith("blob:") ||
    ref.startsWith("#") ||
    ref.startsWith("mailto:")
  );
}

export function resolveLocalRef(entryPath: string, ref: string, byPath: Map<string, FileRecord>): FileRecord | null {
  const clean = safeAttr(ref).split("#")[0].split("?")[0];
  if (isExternalRef(clean) || !clean) return null;
  const candidates = clean.startsWith("/")
    ? [normalizePath(clean)]
    : [normalizePath(`${dirname(entryPath)}/${clean}`), normalizePath(clean)];
  for (const candidate of candidates) {
    const file = byPath.get(candidate);
    if (file && !file.isFolder) return file;
  }
  return null;
}

export function buildPreview(files: FileRecord[]): PreviewBuild {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const entry =
    byPath.get("index.html") ??
    files.find((file) => !file.isFolder && /(^|\/)index\.html?$/i.test(file.path)) ??
    files.find((file) => !file.isFolder && /\.html?$/i.test(file.path));

  if (!entry) {
    return {
      supported: false,
      html: "",
      entryPath: null,
      reason: "No HTML entry point found. Add an index.html file to preview this project.",
    };
  }

  let html = entry.content.replace(/\r\n/g, "\n");

  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
    const hrefMatch = tag.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!hrefMatch) return tag;
    const target = resolveLocalRef(entry.path, hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "", byPath);
    if (!target) return tag;
    return `<style data-fluixide-source="${target.path}">\n${target.content.replace(/<\/style/gi, "<\\/style")}\n</style>`;
  });

  html = html.replace(
    /<script\b([^>]*?)src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))([^>]*)>\s*<\/script>/gi,
    (tag, pre: string, dq: string, sq: string, bare: string, post: string) => {
      const target = resolveLocalRef(entry.path, dq ?? sq ?? bare ?? "", byPath);
      if (!target) return tag;
      const attrs = `${pre} ${post}`.replace(/\s+/g, " ").trim();
      const safeCode = target.content.replace(/<\/script/gi, "<\\/script");
      return `<script${attrs ? ` ${attrs}` : ""} data-fluixide-source="${target.path}">\n${safeCode}\n</script>`;
    },
  );

  // If a plain "styles.css" / "script.js" pair exists but the HTML does not
  // reference it, include it so starter projects still render.
  const hasStyle = /<style[\s>]/i.test(html) || /rel\s*=\s*["']?stylesheet/i.test(html);
  const hasScript = /<script[\s>]/i.test(html);
  if (!hasStyle && byPath.has("styles.css")) {
    html = html.replace(/<\/head>/i, `<style>\n${byPath.get("styles.css")!.content}\n</style>\n</head>`);
  }
  if (!hasScript && byPath.has("script.js")) {
    html = html.replace(
      /<\/body>/i,
      `<script>\n${byPath.get("script.js")!.content.replace(/<\/script/gi, "<\\/script")}\n</script>\n</body>`,
    );
  }

  const bridge = `<script data-fluixide-bridge>${CONSOLE_BRIDGE}</script>`;
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (match) => `${match}\n${bridge}`);
  } else if (/<html[^>]*>/i.test(html)) {
    html = html.replace(/<html[^>]*>/i, (match) => `${match}\n<head>${bridge}</head>`);
  } else {
    html = `${bridge}\n${html}`;
  }

  return { supported: true, html, entryPath: entry.path };
}
