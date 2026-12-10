"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  SendHorizontal,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import type { ChatMessage } from "@/lib/types";
import { useWorkspace } from "@/store/workspace";
import { splitAssistantContent } from "@/lib/ai/format";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { Markdown } from "@/components/ai/markdown";
import { EditReview } from "@/components/ai/edit-review";
import { BrandMark } from "@/components/brand";
import { toast } from "@/lib/toast";
import { basename, cn, timeAgo } from "@/lib/utils";

const QUICK_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: "Explain this file",
    prompt:
      "Explain the active file: what it does, how it fits into the project, and anything risky or unclear.",
  },
  {
    label: "Find and fix bugs",
    prompt:
      "Review the active file for bugs and edge cases. Explain the most important issue briefly, then propose fixes using SEARCH/REPLACE blocks.",
  },
  {
    label: "Improve the UI",
    prompt:
      "Improve the visual polish and mobile ergonomics of this project. Keep the existing aesthetic and return focused SEARCH/REPLACE edits.",
  },
  {
    label: "Write a README",
    prompt:
      "Write a concise, useful README.md for this project. Cover what it is, how to run it, and the project structure.",
  },
  {
    label: "Add dark mode",
    prompt:
      "Add a polished dark mode to this project with a toggle. Match the existing style and keep the changes minimal.",
  },
];

function AssistantBubble({
  message,
  onCopy,
}: {
  message: ChatMessage;
  onCopy: (content: string) => void;
}) {
  const { display, edits } = useMemo(
    () => splitAssistantContent(message.content, message.meta?.activePath ?? null),
    [message],
  );

  return (
    <div className="group flex gap-2.5">
      <BrandMark className="mt-0.5 h-7 w-7 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-[11.5px] font-semibold text-ink">Fluixide</span>
          <span className="text-[10px] text-faint">{timeAgo(message.createdAt)}</span>
          <button
            type="button"
            aria-label="Copy response"
            title="Copy response"
            onClick={() => onCopy(message.content)}
            className="focus-ring ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-faint opacity-70 transition-opacity hover:bg-raised hover:text-ink focus:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
        {message.meta?.error ? (
          <div className="mb-2 flex items-start gap-1.5 rounded-lg border border-warning/25 bg-warning/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-warning">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-words">{message.meta.error}</span>
          </div>
        ) : null}
        {display ? <Markdown>{display}</Markdown> : null}
        <EditReview
          edits={edits}
          fallbackPath={message.meta?.activePath ?? null}
          messageId={message.id}
        />
      </div>
    </div>
  );
}

function UserBubble({ message }: { message: ChatMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[88%]">
        <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
          {message.content}
        </div>
        {message.meta?.activePath ? (
          <div className="mt-1 flex justify-end gap-1 text-[10px] text-faint">
            <Paperclip className="h-3 w-3" />
            {basename(message.meta.activePath)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function AIChatPanel() {
  const project = useWorkspace((state) => state.project);
  const files = useWorkspace((state) => state.files);
  const activePath = useWorkspace((state) => state.activePath);
  const pinnedPaths = useWorkspace((state) => state.pinnedPaths);
  const messages = useWorkspace((state) => state.messages);
  const threads = useWorkspace((state) => state.threads);
  const activeThreadId = useWorkspace((state) => state.activeThreadId);
  const streaming = useWorkspace((state) => state.streaming);
  const streamDraft = useWorkspace((state) => state.streamDraft);
  const streamError = useWorkspace((state) => state.streamError);
  const aiProvider = useWorkspace((state) => state.aiProvider);
  const sendMessage = useWorkspace((state) => state.sendMessage);
  const stopStreaming = useWorkspace((state) => state.stopStreaming);
  const clearStreamError = useWorkspace((state) => state.clearStreamError);
  const createThread = useWorkspace((state) => state.createThread);
  const selectThread = useWorkspace((state) => state.selectThread);

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const voiceBaseRef = useRef("");

  const threadMessages = useMemo(
    () => messages.filter((message) => message.threadId === activeThreadId),
    [messages, activeThreadId],
  );

  const draftDisplay = useMemo(() => {
    if (!streamDraft) return "";
    return splitAssistantContent(streamDraft, activePath).display;
  }, [streamDraft, activePath]);

  const activeFile = files.find((file) => file.path === activePath && !file.isFolder);
  const currentThread = threads.find((thread) => thread.id === activeThreadId);

  const { supported: voiceSupported, listening, toggle: toggleVoice, stop: stopVoice } =
    useSpeechRecognition({
      onTranscript: (transcript) => {
        const base = voiceBaseRef.current;
        setInput(`${base}${base && transcript ? " " : ""}${transcript}`);
      },
      onError: (message) => toast.error(message),
    });

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: streaming ? "auto" : "smooth" });
  }, [threadMessages.length, streamDraft, streaming, activeThreadId]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    return () => stopVoice();
  }, [stopVoice]);

  function submit() {
    const value = input.trim();
    if (!value || streaming) return;
    setInput("");
    if (listening) stopVoice();
    void sendMessage(value);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      (!coarse || event.metaKey || event.ctrlKey)
    ) {
      event.preventDefault();
      submit();
    }
  }

  function handleMic() {
    if (!voiceSupported) {
      toast.warning("Voice input is not supported in this browser. Try Chrome or Safari.");
      return;
    }
    if (!listening) {
      voiceBaseRef.current = input.trimEnd();
    }
    toggleVoice();
  }

  async function handleCopy(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Clipboard access was blocked.");
    }
  }

  const providerLabel = aiProvider
    ? aiProvider === "offline"
      ? "Offline fallback"
      : aiProvider.split(" · ")[0]
    : "Ready";

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3">
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Sparkles className="h-4 w-4" />
          {streaming ? (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-accent" />
          ) : null}
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold tracking-tight text-ink">Assistant</p>
          <p
            className={cn(
              "flex items-center gap-1 truncate text-[10px]",
              aiProvider === "offline" ? "text-warning" : "text-muted",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                aiProvider === "offline" ? "bg-warning" : streaming ? "animate-pulse bg-accent" : "bg-success",
              )}
            />
            {streaming ? "Responding…" : providerLabel}
          </p>
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          <select
            aria-label="Chat thread"
            value={activeThreadId}
            onChange={(event) => selectThread(event.target.value)}
            className="focus-ring h-11 max-w-[132px] min-w-0 flex-shrink rounded-lg border border-line bg-canvas px-2 text-[11.5px] text-muted sm:max-w-[168px]"
          >
            {threads.map((thread) => (
              <option key={thread.id} value={thread.id}>
                {thread.title.slice(0, 32) || "New thread"}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="New chat thread"
            title="New thread"
            onClick={() => {
              createThread();
              setInput("");
            }}
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
          >
            <Plus className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line bg-canvas/50 px-3 text-[10px] text-faint">
        <Paperclip className="h-3 w-3 shrink-0" />
        <span className="truncate">
          {activeFile ? basename(activeFile.path) : "No active file"}
        </span>
        <span className="shrink-0">·</span>
        <span className="shrink-0">
          {pinnedPaths.length} pinned
        </span>
        <span className="ml-auto hidden shrink-0 sm:inline">
          {currentThread ? `${threadMessages.length} messages` : ""}
        </span>
      </div>

      {streamError ? (
        <div className="flex shrink-0 items-start gap-2 border-b border-warning/25 bg-warning/10 px-3 py-2 text-[11px] leading-relaxed text-ink">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
          <span className="min-w-0 flex-1">
            Provider error: <span className="break-words">{streamError}</span>
          </span>
          <button
            type="button"
            aria-label="Dismiss provider error"
            onClick={clearStreamError}
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-raised"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-2xl flex-col gap-5 px-3 py-4">
          {threadMessages.length === 0 && !streaming ? (
            <div className="flex flex-col items-center py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-canvas text-accent">
                <Sparkles className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-ink">
                What should we build?
              </h2>
              <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-muted">
                {activeFile
                  ? `The active file is attached automatically, along with your pinned context.`
                  : "Open a file to attach it automatically, or ask a project-level question."}
              </p>
              <div className="mt-5 flex w-full flex-col gap-2">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setInput("");
                      void sendMessage(item.prompt);
                    }}
                    className="focus-ring flex min-h-11 w-full items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-left text-[12.5px] text-ink transition-colors hover:border-accent/35 hover:bg-raised"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
                    <span className="flex-1">{item.label}</span>
                    <span className="text-[10px] text-faint">AI</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            threadMessages.map((message) =>
              message.role === "user" ? (
                <UserBubble key={message.id} message={message} />
              ) : (
                <AssistantBubble key={message.id} message={message} onCopy={handleCopy} />
              ),
            )
          )}

          {streaming ? (
            <div className="flex gap-2.5">
              <BrandMark className="mt-0.5 h-7 w-7 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-[11.5px] font-semibold text-ink">Fluixide</span>
                  <span className="flex items-center gap-1 text-[10px] text-accent">
                    <span className="h-1 w-1 animate-pulse rounded-full bg-accent" />
                    responding
                  </span>
                </div>
                {draftDisplay ? (
                  <div className="relative">
                    <Markdown>{draftDisplay}</Markdown>
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-accent align-middle" />
                  </div>
                ) : (
                  <div className="flex items-center gap-1 py-1" aria-label="Thinking">
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted"
                        style={{ animationDelay: `${dot * 120}ms` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
          <div ref={endRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-line bg-surface p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:p-3">
        <div className="mx-auto max-w-2xl">
          <div
            className={cn(
              "rounded-2xl border border-line bg-canvas transition-colors focus-within:border-accent/50",
              listening && "border-accent/60 ring-2 ring-accent/20",
            )}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value.slice(0, 12_000))}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder={
                listening
                  ? "Listening… speak your request"
                  : activeFile
                    ? `Ask about ${basename(activeFile.path)} or request a change…`
                    : "Ask for a feature, a fix, or an explanation…"
              }
              className="block max-h-40 min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-[13.5px] leading-relaxed text-ink outline-none placeholder:text-faint"
              aria-label="Message the AI assistant"
            />
            <div className="flex items-center gap-1 px-1.5 pb-1.5">
              <button
                type="button"
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                title={voiceSupported ? "Voice input" : "Voice input is not supported here"}
                onClick={handleMic}
                className={cn(
                  "focus-ring flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
                  listening
                    ? "bg-accent text-white dark:text-[#090c10]"
                    : "text-muted hover:bg-raised hover:text-ink",
                )}
              >
                {voiceSupported ? (
                  <Mic className={cn("h-[18px] w-[18px]", listening && "animate-pulse")} />
                ) : (
                  <MicOff className="h-[18px] w-[18px]" />
                )}
              </button>
              <span className="min-w-0 flex-1 truncate px-1 text-[10px] text-faint">
                {listening
                  ? "Tap the mic again to stop"
                  : "Enter sends · Shift+Enter for a new line"}
              </span>
              {streaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="Stop response"
                  className="focus-ring flex h-11 items-center gap-1.5 rounded-xl bg-raised px-3 text-[12px] font-medium text-ink hover:brightness-95"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  onClick={submit}
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="focus-ring flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white transition-all disabled:opacity-35 dark:text-[#090c10]"
                >
                  <SendHorizontal className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[10px] text-faint">
            <Check className="h-3 w-3" />
            Code changes require your review — nothing is applied automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
