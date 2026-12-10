import { NextResponse } from "next/server";
import type { AiChatContext, AiChatMessage, AiChatRequestBody } from "@/lib/ai/types";
import { buildContextMessage, buildFallbackReply, buildSystemPrompt } from "@/lib/ai/prompt";
import { resolveProvider, streamProvider } from "@/lib/ai/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sanitizeMessages(input: unknown): AiChatMessage[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (message): message is AiChatMessage =>
        Boolean(message) &&
        typeof message === "object" &&
        typeof (message as AiChatMessage).content === "string" &&
        ["user", "assistant", "system"].includes((message as AiChatMessage).role),
    )
    .slice(-24)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 30_000),
    }));
}

function defaultContext(): AiChatContext {
  return {
    projectName: "Untitled project",
    activePath: null,
    activeContent: null,
    selection: null,
    pinnedFiles: [],
    tree: [],
  };
}

function sanitizeContext(input: unknown): AiChatContext {
  if (!input || typeof input !== "object") return defaultContext();
  const context = input as Partial<AiChatContext>;
  return {
    projectName: typeof context.projectName === "string" ? context.projectName.slice(0, 120) : "Untitled project",
    template: typeof context.template === "string" ? context.template : undefined,
    activePath: typeof context.activePath === "string" ? context.activePath.slice(0, 400) : null,
    activeContent: typeof context.activeContent === "string" ? context.activeContent.slice(0, 60_000) : null,
    selection: typeof context.selection === "string" ? context.selection.slice(0, 20_000) : null,
    pinnedFiles: Array.isArray(context.pinnedFiles)
      ? context.pinnedFiles
          .filter(
            (file): file is { path: string; content: string } =>
              Boolean(file) && typeof file.path === "string" && typeof file.content === "string",
          )
          .slice(0, 6)
          .map((file) => ({
            path: file.path.slice(0, 400),
            content: typeof file.content === "string" ? file.content.slice(0, 40_000) : "",
          }))
      : [],
    tree: Array.isArray(context.tree)
      ? context.tree.filter((line): line is string => typeof line === "string").slice(0, 500)
      : [],
  };
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

export async function POST(request: Request) {
  let body: Partial<AiChatRequestBody>;
  try {
    body = (await request.json()) as Partial<AiChatRequestBody>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const messages = sanitizeMessages(body.messages);
  const context = sanitizeContext(body.context);
  if (messages.length === 0) {
    return NextResponse.json({ error: "At least one message is required" }, { status: 400 });
  }

  const provider = resolveProvider(body.model);
  const system = `${buildSystemPrompt()}\n\n${buildContextMessage(context)}`;
  const lastUser = [...messages].reverse().find((message) => message.role === "user");
  const fallbackReply = buildFallbackReply(lastUser?.content ?? "", context);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          closed = true;
        }
      };
      const emitFallback = async (reply: string) => {
        const chunks = reply.match(/[\s\S]{1,60}/g) ?? [reply];
        for (const chunk of chunks) {
          if (request.signal.aborted || closed) return;
          send({ text: chunk });
          await new Promise((resolve) => setTimeout(resolve, 12));
        }
      };

      try {
        send({
          meta: {
            provider: provider?.name ?? "offline",
            model: provider?.model ?? "local-fallback",
          },
        });

        if (!provider) {
          await emitFallback(fallbackReply);
        } else {
          let received = false;
          try {
            for await (const text of streamProvider(provider, messages, system, request.signal)) {
              received = true;
              send({ text });
            }
            if (!received) throw new Error("The model returned an empty response.");
          } catch (error) {
            if (request.signal.aborted) return;
            const message = error instanceof Error ? error.message : "Unknown provider error";
            send({ error: message });
            await emitFallback(
              buildFallbackReply(lastUser?.content ?? "", context, {
                reason: "provider-error",
              }),
            );
          }
        }
      } catch (error) {
        if (!closed) {
          send({ error: error instanceof Error ? error.message : "Stream failed" });
        }
      } finally {
        if (!closed) {
          try {
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          } catch {
            // client disconnected
          }
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      }
    },
    cancel() {
      // The request signal aborts the upstream fetch.
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
