import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const API = "https://api.github.com";

interface CommitFile {
  path: string;
  content: string;
}
interface CommitBody {
  repo?: unknown;
  branch?: unknown;
  token?: unknown;
  message?: unknown;
  files?: unknown;
  deletions?: unknown;
}

function parseRepo(value: string): { owner: string; repo: string } | null {
  let clean = value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "");
  clean = clean.replace(/\.git$/i, "").replace(/\/+$/, "");
  const parts = clean.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repo] = parts;
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;
  return { owner, repo };
}

function headers(token: string): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "Fluixide",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function branchPath(branch: string): string {
  return branch
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function safePath(path: string): boolean {
  return (
    typeof path === "string" &&
    path.length > 0 &&
    path.length < 500 &&
    !path.startsWith("/") &&
    !path.includes("..") &&
    !path.includes("\\")
  );
}

async function gh<T>(url: string, init: RequestInit, context: string): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const detail = await readError(response);
    throw new GitHubRequestError(context, response.status, detail);
  }
  return (await response.json()) as T;
}

async function readError(response: Response): Promise<string> {
  try {
    const json = (await response.json()) as { message?: string; documentation_url?: string };
    return json.message || response.statusText;
  } catch {
    return response.statusText;
  }
}

class GitHubRequestError extends Error {
  status: number;
  constructor(context: string, status: number, detail: string) {
    super(`${context}: ${detail}`);
    this.status = status;
  }
}

export async function POST(request: Request) {
  let body: CommitBody;
  try {
    body = (await request.json()) as CommitBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const repoValue = typeof body.repo === "string" ? body.repo : "";
  const parsed = parseRepo(repoValue);
  if (!parsed) {
    return NextResponse.json({ error: "A GitHub repository (owner/name) is required to push." }, { status: 400 });
  }
  const token = typeof body.token === "string" && body.token.trim() ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json(
      {
        error:
          "GitHub access token is missing. Sign in with GitHub, or connect a token to push changes.",
        needsAuth: true,
      },
      { status: 401 },
    );
  }
  const message = typeof body.message === "string" && body.message.trim()
    ? body.message.trim().slice(0, 500)
    : "Update project files";
  const branchInput = typeof body.branch === "string" ? body.branch.trim() : "";
  const files: CommitFile[] = Array.isArray(body.files)
    ? body.files
        .filter(
          (file): file is CommitFile =>
            Boolean(file) &&
            typeof (file as CommitFile).path === "string" &&
            typeof (file as CommitFile).content === "string" &&
            safePath((file as CommitFile).path),
        )
        .slice(0, 200)
    : [];
  const deletions: string[] = Array.isArray(body.deletions)
    ? body.deletions.filter((path): path is string => typeof path === "string" && safePath(path)).slice(0, 200)
    : [];

  if (files.length === 0 && deletions.length === 0) {
    return NextResponse.json({ error: "No changes to commit." }, { status: 400 });
  }

  const { owner, repo } = parsed;
  const base = `${API}/repos/${owner}/${repo}`;

  try {
    const repoInfo = await gh<{ default_branch?: string }>(base, {
      headers: headers(token),
      cache: "no-store",
    }, "Read repository");
    const branch = branchInput || repoInfo.default_branch || "main";
    const refUrl = `${base}/git/ref/heads/${branchPath(branch)}`;

    let parentSha: string | null = null;
    let baseTree: string | null = null;
    let isNewBranch = false;

    try {
      const ref = await gh<{ object: { sha: string } }>(refUrl, {
        headers: headers(token),
        cache: "no-store",
      }, "Read branch");
      parentSha = ref.object.sha;
      const parent = await gh<{ tree: { sha: string } }>(`${base}/git/commits/${parentSha}`, {
        headers: headers(token),
        cache: "no-store",
      }, "Read parent commit");
      baseTree = parent.tree.sha;
    } catch (error) {
      if (!(error instanceof GitHubRequestError) || error.status !== 404) throw error;
      if (branch === repoInfo.default_branch) {
        throw new Error(`Branch "${branch}" was not found in ${owner}/${repo}.`);
      }
      const defaultBranch = repoInfo.default_branch || "main";
      const defaultRef = await gh<{ object: { sha: string } }>(
        `${base}/git/ref/heads/${branchPath(defaultBranch)}`,
        { headers: headers(token), cache: "no-store" },
        "Read default branch",
      );
      parentSha = defaultRef.object.sha;
      const parent = await gh<{ tree: { sha: string } }>(`${base}/git/commits/${parentSha}`, {
        headers: headers(token),
        cache: "no-store",
      }, "Read parent commit");
      baseTree = parent.tree.sha;
      isNewBranch = true;
    }

    const blobShas = await Promise.all(
      files.map(async (file) => {
        const blob = await gh<{ sha: string }>(`${base}/git/blobs`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify({ content: file.content, encoding: "utf-8" }),
        }, `Create blob for ${file.path}`);
        return { path: file.path, sha: blob.sha };
      }),
    );

    const treeEntries: Array<Record<string, unknown>> = [
      ...blobShas.map((blob) => ({
        path: blob.path,
        mode: "100644",
        type: "blob",
        sha: blob.sha,
      })),
      ...deletions.map((path) => ({
        path,
        mode: "100644",
        type: "blob",
        sha: null,
      })),
    ];

    const tree = await gh<{ sha: string }>(`${base}/git/trees`, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify({ base_tree: baseTree, tree: treeEntries }),
    }, "Create tree");

    if (!parentSha) throw new Error("Unable to resolve the parent commit.");
    const commit = await gh<{ sha: string; html_url?: string }>(`${base}/git/commits`, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify({ message, tree: tree.sha, parents: [parentSha] }),
    }, "Create commit");

    if (isNewBranch) {
      await gh(`${base}/git/refs`, {
        method: "POST",
        headers: headers(token),
        body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }),
      }, "Create branch");
    } else {
      try {
        await gh(refUrl, {
          method: "PATCH",
          headers: headers(token),
          body: JSON.stringify({ sha: commit.sha, force: false }),
        }, "Update branch");
      } catch (error) {
        if (error instanceof GitHubRequestError && (error.status === 409 || error.status === 422)) {
          return NextResponse.json(
            {
              error:
                "Push rejected because the remote branch has newer commits. Pull the latest changes, then try again.",
              conflict: true,
            },
            { status: 409 },
          );
        }
        throw error;
      }
    }

    return NextResponse.json({
      commitSha: commit.sha,
      url: commit.html_url ?? `https://github.com/${owner}/${repo}/commit/${commit.sha}`,
      branch,
      newBranch: isNewBranch,
    });
  } catch (error) {
    const status = error instanceof GitHubRequestError ? error.status : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "GitHub commit failed" },
      { status: status >= 400 && status < 600 ? status : 500 },
    );
  }
}
