import type { AiChatMessage } from "@/lib/ai/types";

export type AiProviderName = "openrouter" | "gemini";

export interface ResolvedProvider {
  name: AiProviderName;
  model: string;
  apiKey: string;
}

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export function resolveProvider(requested?: string): ResolvedProvider | null {
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const requestedModel = requested?.trim();

  if (requestedModel?.startsWith("gemini")) {
    if (geminiKey) {
      return {
        name: "gemini",
        model: requestedModel === "gemini-auto" ? process.env.GEMINI_MODEL || "gemini-2.0-flash" : requestedModel,
        apiKey: geminiKey,
      };
    }
    if (openrouterKey) {
      return {
        name: "openrouter",
        model: requestedModel,
        apiKey: openrouterKey,
      };
    }
    return null;
  }

  if (openrouterKey) {
    return {
      name: "openrouter",
      model: requestedModel || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      apiKey: openrouterKey,
    };
  }
  if (geminiKey) {
    return {
      name: "gemini",
      model: requestedModel || process.env.GEMINI_MODEL || "gemini-2.0-flash",
      apiKey: geminiKey,
    };
  }
  return null;
}

function sseLineToText(line: string): { text?: string; done?: boolean; error?: string } | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (!payload) return null;
  if (payload === "[DONE]") return { done: true };
  try {
    const json = JSON.parse(payload) as Record<string, unknown>;
    if (json.error) {
      const error = json.error as { message?: string } | string;
      return { error: typeof error === "string" ? error : error.message ?? "Provider error" };
    }
    const choices = json.choices as
      | Array<{ delta?: { content?: string | null } }>
      | undefined;
    const delta = choices?.[0]?.delta?.content;
    if (typeof delta === "string" && delta.length > 0) return { text: delta };
    const candidates = json.candidates as
      | Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          finishReason?: string;
        }>
      | undefined;
    const parts = candidates?.[0]?.content?.parts;
    if (parts) {
      const text = parts
        .filter((part) => !part.thought)
        .map((part) => part.text ?? "")
        .join("");
      if (text) return { text };
    }
    return null;
  } catch {
    return null;
  }
}

export async function* streamProvider(
  provider: ResolvedProvider,
  messages: AiChatMessage[],
  system: string,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  if (provider.name === "openrouter") {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      signal,
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://fluixide.app",
        "X-Title": "Fluixide",
      },
      body: JSON.stringify({
        model: provider.model,
        stream: true,
        temperature: 0.3,
        max_tokens: 4096,
        messages: [{ role: "system", content: system }, ...messages],
      }),
    });
    if (!response.ok || !response.body) {
      const detail = await safeError(response);
      throw new Error(`OpenRouter ${response.status}: ${detail}`);
    }
    yield* readSseStream(response.body);
    return;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    provider.model,
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(provider.apiKey)}`;
  const contents = toGeminiContents(messages);
  const response = await fetch(url, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
    }),
  });
  if (!response.ok || !response.body) {
    const detail = await safeError(response);
    throw new Error(`Gemini ${response.status}: ${detail}`);
  }
  yield* readSseStream(response.body);
}

async function* readSseStream(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const event = sseLineToText(line);
        if (!event) continue;
        if (event.error) throw new Error(event.error);
        if (event.done) return;
        if (event.text) yield event.text;
      }
    }
    if (buffer) {
      const event = sseLineToText(buffer);
      if (event?.text) yield event.text;
    }
  } finally {
    reader.releaseLock();
  }
}

export async function completeProvider(
  provider: ResolvedProvider,
  messages: AiChatMessage[],
  system: string,
): Promise<string> {
  if (provider.name === "openrouter") {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://fluixide.app",
        "X-Title": "Fluixide",
      },
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.2,
        max_tokens: 200,
        messages: [{ role: "system", content: system }, ...messages],
      }),
    });
    if (!response.ok) throw new Error(await safeError(response));
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() ?? "";
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    provider.model,
  )}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: toGeminiContents(messages),
      generationConfig: { temperature: 0.2, maxOutputTokens: 200 },
    }),
  });
  if (!response.ok) throw new Error(await safeError(response));
  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return (
    json.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim() ?? ""
  );
}

function toGeminiContents(messages: AiChatMessage[]): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const filtered = messages.filter((message) => message.role !== "system");
  const merged: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const message of filtered) {
    const role = message.role === "assistant" ? "model" : "user";
    const last = merged[merged.length - 1];
    if (last && last.role === role) {
      last.parts[0].text += `\n\n${message.content}`;
    } else {
      merged.push({ role, parts: [{ text: message.content }] });
    }
  }
  if (merged.length === 0 || merged[0].role !== "user") {
    merged.unshift({ role: "user", parts: [{ text: "Hello" }] });
  }
  return merged;
}

async function safeError(response: Response): Promise<string> {
  try {
    const text = await response.text();
    try {
      const json = JSON.parse(text) as { error?: { message?: string } | string };
      if (typeof json.error === "string") return json.error.slice(0, 500);
      if (json.error?.message) return json.error.message.slice(0, 500);
    } catch {
      // fall through
    }
    return text.slice(0, 500) || response.statusText;
  } catch {
    return response.statusText;
  }
}
