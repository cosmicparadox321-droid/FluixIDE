"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[calc(64px+env(safe-area-inset-top))] z-[120] flex flex-col items-center gap-2 px-4 lg:top-auto lg:bottom-6"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "animate-toast-in pointer-events-auto flex min-h-11 w-full max-w-md items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-[13px] shadow-lift backdrop-blur-xl",
            toast.tone === "error"
              ? "border-danger/30 bg-surface text-danger"
              : toast.tone === "success"
                ? "border-success/30 bg-surface text-ink"
                : toast.tone === "warning"
                  ? "border-warning/35 bg-surface text-ink"
                  : "border-line bg-surface text-ink",
          )}
          role={toast.tone === "error" ? "alert" : "status"}
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
          ) : toast.tone === "error" ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : toast.tone === "warning" ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-accent" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
