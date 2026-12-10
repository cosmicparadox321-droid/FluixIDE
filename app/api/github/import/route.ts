import { NextResponse } from "next/server";
import JSZip from "jszip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const IGNORED_SEGMENTS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".turbo",
  ".cache",
  "dist",
  "build",
  "out",
  "coverage",
  ".venv",
  "venv",
  "__pycache__",
  "vendor",
  "target",
  ".idea",
  ".gradle",
]);

const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "bmp", "tiff",
  "woff", "woff2", "ttf", "otf", "eot",
  "pdf", "zip", "gz", "tgz", "tar", "rar", "7z", "jar", "exe", "dll", "so", "dylib", "bin", "wasm",
  "mp3", "mp4", "mov", "avi", "mkv", "wav", "ogg", "webm",
  "psd", "ai", "sketch", "fig", "lockb",
]);

interface ImportBody {
  repo?: unknown;
  branch?: unknown;
  token?: unknown;
}

function parseRepo(value: string): { owner: string; repo: string } | null {
  let clean = value.trim();
  if (!clean) return null;
  clean = clean.replace(/^https?:\/\/(www\.)?github\.com\//i, "");
  clean = clean.replace(/\.git$/i, "").replace(/\/+$/, "");
  const parts = clean.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repo] = parts;
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;
  return { owner, repo };
}

function githubHeaders(token?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Fluixide",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function branchPath(branch: string): string {
  return branch
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function isBinary(path: string): boolean {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return BINARY_EXTENSIONS.has(ext);
}

function depthName(path: string): string {
  const parts = path.split("/");
  return parts.length > 1 ? parts.slice(1).join("/") : path;
}

export async function POST(request: Request) {
  let body: ImportBody;
  try {
    body = (await request.json()) as ImportBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body.repo !== "string") {
    return NextResponse.json({ error: "Repository is required (owner/name)" }, { status: 400 });
  }
  const parsed = parseRepo(body.repo);
  if (!parsed) {
    return NextResponse.json({ error: "Use a repository in owner/name format" }, { status: 400 });
  }
  const token = typeof body.token === "string" && body.token.trim() ? body.token.trim() : null;
  const branchInput = typeof body.branch === "string" ? body.branch.trim() : "";
  const { owner, repo } = parsed;

  try {
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: githubHeaders(token),
      cache: "no-store",
    });
    if (!repoRes.ok) {
      return NextResponse.json(
        { error: await githubError(repoRes, "Repository not found or not accessible") },
        { status: repoRes.status === 404 ? 404 : repoRes.status },
      );
    }
    const repoInfo = (await repoRes.json()) as {
      default_branch?: string;
      full_name?: string;
      private?: boolean;
      size?: number;
    };
    const branch = branchInput || repoInfo.default_branch || "main";

    if ((repoInfo.size ?? 0) > 80_000) {
      return NextResponse.json(
        { error: "Repository is too large to import (over ~80 MB). Try a smaller repository." },
        { status: 413 },
      );
    }

    const zipRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/zipball/${branchPath(branch)}`,
      {
        headers: githubHeaders(token),
        redirect: "follow",
        cache: "no-store",
      },
    );
    if (!zipRes.ok) {
      return NextResponse.json(
        { error: await githubError(zipRes, `Could not download branch "${branch}"`) },
        { status: zipRes.status === 404 ? 404 : 502 },
      );
    }

    const length = Number(zipRes.headers.get("content-length") ?? 0);
    if (length > 40_000_000) {
      return NextResponse.json({ error: "Repository archive is too large (over 40 MB)." }, { status: 413 });
    }
    const buffer = await zipRes.arrayBuffer();
    if (buffer.byteLength > 40_000_000) {
      return NextResponse.json({ error: "Repository archive is too large (over 40 MB)." }, { status: 413 });
    }

    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);
    const files: Array<{ path: string; content: string }> = [];
    let skippedBinary = 0;
    let skippedLarge = 0;
    let truncated = false;
    const MAX_FILES = 450;
    const MAX_FILE_BYTES = 400_000;
    const MAX_TOTAL_BYTES = 6_000_000;
    let totalBytes = 0;

    for (const entry of entries) {
      if (files.length >= MAX_FILES || totalBytes >= MAX_TOTAL_BYTES) {
        truncated = true;
        break;
      }
      const path = depthName(entry.name);
      if (!path) continue;
      const segments = path.split("/");
      if (segments.some((segment) => IGNORED_SEGMENTS.has(segment))) continue;
      if (path.startsWith(".")) continue;
      if (isBinary(path)) {
        skippedBinary += 1;
        continue;
      }
      const contentBuffer = await entry.async("uint8array");
      if (contentBuffer.byteLength > MAX_FILE_BYTES) {
        skippedLarge += 1;
        continue;
      }
      let content: string;
      try {
        content = new TextDecoder("utf-8", { fatal: false }).decode(contentBuffer);
      } catch {
        continue;
      }
      if (content.includes("\u0000")) {
        skippedBinary += 1;
        continue;
      }
      totalBytes += contentBuffer.byteLength;
      files.push({ path, content });
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "No importable text files were found in this repository." }, { status: 422 });
    }

    files.sort((a, b) => a.path.localeCompare(b.path));
    const warnings: string[] = [];
    if (truncated) warnings.push(`Import capped at ${files.length} files / 6 MB.`);
    if (skippedBinary) warnings.push(`${skippedBinary} binary file(s) skipped.`);
    if (skippedLarge) warnings.push(`${skippedLarge} large file(s) skipped.`);

    return NextResponse.json({
      repo: repoInfo.full_name ?? `${owner}/${repo}`,
      owner,
      name: repo,
      branch,
      private: Boolean(repoInfo.private),
      files,
      warnings,
      truncated,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to import repository" },
      { status: 500 },
    );
  }
}

async function githubError(response: Response, fallback: string): Promise<string> {
  try {
    const json = (await response.json()) as { message?: string };
    if (response.status === 403 || response.status === 429) {
      return json.message
        ? `GitHub rate limit or permission error: ${json.message}`
        : "GitHub rate limit reached. Sign in with GitHub to get a higher limit.";
    }
    if (response.status === 401) return "GitHub token is invalid or expired.";
    return json.message || fallback;
  } catch {
    return fallback;
  }
}
