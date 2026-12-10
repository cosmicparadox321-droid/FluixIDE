import { NextResponse } from "next/server";
import { buildMockCommitMessage } from "@/lib/ai/prompt";
import { completeProvider, resolveProvider } from "@/lib/ai/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CommitBody {
  paths?: unknown;
  diffSummary?: unknown;
  instruction?: unknown;
  model?: unknown;
}

function sanitizeMessage(value: string): string {
  return value
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

export async function POST(request: Request) {
  let body: CommitBody;
  try {
    body = (await request.json()) as CommitBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const paths = Array.isArray(body.paths)
    ? body.paths.filter((p): p is string => typeof p === "string").slice(0, 40)
    : [];
  if (paths.length === 0) {
    return NextResponse.json({ error: "No changed files provided" }, { status: 400 });
  }
  const diffSummary =
    typeof body.diffSummary === "string" ? body.diffSummary.slice(0, 12_000) : "";
  const instruction = typeof body.instruction === "string" ? body.instruction.slice(0, 500) : "";
  const model = typeof body.model === "string" ? body.model : undefined;
  const fallbackMessage = buildMockCommitMessage(paths, instruction);

  const provider = resolveProvider(model);
  if (!provider) {
    return NextResponse.json({ message: fallbackMessage, fallback: true });
  }

  try {
    const raw = await completeProvider(
      provider,
      [
        {
          role: "user",
          content: `Changed files:\n${paths.map((path) => `- ${path}`).join("\n")}\n\n${
            diffSummary ? `Diff summary:\n${diffSummary}\n\n` : ""
          }${instruction ? `User note: ${instruction}\n\n` : ""}Write one concise git commit message (max 72 characters). Use imperative mood, no quotes, no trailing period.`,
        },
      ],
      "You write precise, conventional git commit messages. Respond with the commit message only — no quotes, no markdown, no explanation, one line.",
    );
    const message = sanitizeMessage(raw) || fallbackMessage;
    return NextResponse.json({ message, fallback: false });
  } catch (error) {
    return NextResponse.json({
      message: fallbackMessage,
      fallback: true,
      warning: error instanceof Error ? error.message : "AI request failed",
    });
  }
}
