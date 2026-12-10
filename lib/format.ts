import { extname } from "@/lib/utils";

export interface FormatResult {
  content?: string;
  error?: string;
}

export async function formatSource(path: string, content: string): Promise<FormatResult> {
  const ext = extname(path);
  try {
    if (ext === "json") {
      return { content: JSON.stringify(JSON.parse(content), null, 2) + "\n" };
    }
    if (["md", "txt", "py", "yml", "yaml", "toml", "sh", "sql"].includes(ext)) {
      return { error: `Formatting ${ext.toUpperCase()} files is not supported yet.` };
    }
    const mod = await import("js-beautify");
    const beautify = (mod as unknown as { default?: typeof mod }).default ?? mod;
    const options = { indent_size: 2, end_with_newline: true };
    let formatted: string | undefined;
    if (["html", "htm"].includes(ext)) {
      formatted = beautify.html(content, { ...options, wrap_line_length: 110, preserve_newlines: true });
    } else if (["css", "scss"].includes(ext)) {
      formatted = beautify.css(content, options);
    } else if (["js", "jsx", "mjs", "cjs", "ts", "tsx"].includes(ext)) {
      formatted = beautify.js(content, { ...options, brace_style: "collapse" });
    } else {
      return { error: `No formatter available for .${ext || "file"}.` };
    }
    return { content: formatted };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Formatting failed." };
  }
}
