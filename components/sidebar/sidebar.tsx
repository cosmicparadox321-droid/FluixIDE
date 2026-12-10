"use client";

import { FolderTree, GitBranch, Search, Settings2, Sparkles } from "lucide-react";
import type { SidebarTab } from "@/lib/types";
import { useWorkspace } from "@/store/workspace";
import { cn } from "@/lib/utils";
import { ExplorerPanel } from "@/components/sidebar/explorer-panel";
import { SearchPanel } from "@/components/sidebar/search-panel";
import { SourceControlPanel } from "@/components/sidebar/source-control-panel";
import { AIContextPanel } from "@/components/sidebar/ai-context-panel";
import { SettingsPanel } from "@/components/sidebar/settings-panel";

const TABS: Array<{
  id: SidebarTab;
  label: string;
  short: string;
  icon: React.ReactNode;
}> = [
  { id: "explorer", label: "Explorer", short: "Files", icon: <FolderTree className="h-[18px] w-[18px]" /> },
  { id: "search", label: "Search", short: "Search", icon: <Search className="h-[18px] w-[18px]" /> },
  { id: "source", label: "Source Control", short: "Git", icon: <GitBranch className="h-[18px] w-[18px]" /> },
  { id: "ai", label: "AI Context", short: "AI", icon: <Sparkles className="h-[18px] w-[18px]" /> },
  { id: "settings", label: "Settings", short: "Settings", icon: <Settings2 className="h-[18px] w-[18px]" /> },
];

export function Sidebar() {
  const sidebarTab = useWorkspace((state) => state.sidebarTab);
  const setSidebarTab = useWorkspace((state) => state.setSidebarTab);

  return (
    <div className="flex h-full min-h-0 bg-surface">
      <nav
        className="hidden w-[54px] shrink-0 flex-col items-center gap-1 border-r border-line bg-canvas/70 py-2 lg:flex"
        role="tablist"
        aria-label="Workspace panels"
        aria-orientation="vertical"
      >
        {TABS.map((tab) => {
          const active = sidebarTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={tab.label}
              title={tab.label}
              onClick={() => setSidebarTab(tab.id)}
              className={cn(
                "focus-ring relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
                active
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-raised hover:text-ink",
              )}
            >
              {active ? (
                <span
                  aria-hidden
                  className="absolute -left-[7px] h-5 w-[2.5px] rounded-full bg-accent"
                />
              ) : null}
              {tab.icon}
            </button>
          );
        })}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <div
          className="flex h-12 shrink-0 items-center gap-0.5 border-b border-line px-1 lg:hidden"
          role="tablist"
          aria-label="Workspace panels"
        >
          {TABS.map((tab) => {
            const active = sidebarTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSidebarTab(tab.id)}
                className={cn(
                  "focus-ring flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-[9px] font-medium transition-colors",
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-muted hover:bg-raised hover:text-ink",
                )}
              >
                {tab.icon}
                <span className="truncate">{tab.short}</span>
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1">
          {sidebarTab === "explorer" ? <ExplorerPanel /> : null}
          {sidebarTab === "search" ? <SearchPanel /> : null}
          {sidebarTab === "source" ? <SourceControlPanel /> : null}
          {sidebarTab === "ai" ? <AIContextPanel /> : null}
          {sidebarTab === "settings" ? <SettingsPanel /> : null}
        </div>
      </div>
    </div>
  );
}
