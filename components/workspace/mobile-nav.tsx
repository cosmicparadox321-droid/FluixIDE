"use client";

import { Code2, FolderTree, Play, Sparkles } from "lucide-react";
import type { MobileView } from "@/lib/types";
import { useWorkspace } from "@/store/workspace";
import { cn } from "@/lib/utils";

const ITEMS: Array<{
  id: MobileView;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: "files", label: "Files", icon: <FolderTree className="h-[19px] w-[19px]" /> },
  { id: "code", label: "Code", icon: <Code2 className="h-[19px] w-[19px]" /> },
  { id: "ai", label: "AI", icon: <Sparkles className="h-[19px] w-[19px]" /> },
  { id: "run", label: "Run", icon: <Play className="h-[19px] w-[19px]" /> },
];

export function MobileNav({ hidden = false }: { hidden?: boolean }) {
  const mobileView = useWorkspace((state) => state.mobileView);
  const setMobileView = useWorkspace((state) => state.setMobileView);

  return (
    <nav
      className={cn(
        "shrink-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden",
        hidden && "hidden",
      )}
      aria-label="Workspace views"
    >
      <div className="flex h-14 items-stretch gap-0.5 px-1.5" role="tablist">
        {ITEMS.map((item) => {
          const active = mobileView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileView(item.id)}
              className={cn(
                "focus-ring relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition-colors",
                active
                  ? "text-accent"
                  : "text-muted hover:text-ink",
              )}
            >
              <span
                className={cn(
                  "flex h-7 min-w-12 items-center justify-center rounded-full px-2 transition-colors",
                  active && "bg-accent-soft",
                )}
              >
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
