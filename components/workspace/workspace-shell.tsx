"use client";

import { useCallback, type CSSProperties } from "react";
import { useWorkspace } from "@/store/workspace";
import { useVisualViewport } from "@/hooks/use-visual-viewport";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Sidebar } from "@/components/sidebar/sidebar";
import { AIChatPanel } from "@/components/ai/chat-panel";
import { PreviewPane } from "@/components/preview/preview-pane";
import { EditorPane } from "@/components/workspace/editor-pane";
import { MobileNav } from "@/components/workspace/mobile-nav";
import { ResizeHandle } from "@/components/workspace/resize-handle";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { toast } from "@/lib/toast";

export function WorkspaceShell() {
  const files = useWorkspace((state) => state.files);
  const sidebarOpen = useWorkspace((state) => state.sidebarOpen);
  const sidebarWidth = useWorkspace((state) => state.sidebarWidth);
  const setSidebarWidth = useWorkspace((state) => state.setSidebarWidth);
  const rightPanel = useWorkspace((state) => state.rightPanel);
  const rightWidth = useWorkspace((state) => state.rightWidth);
  const setRightWidth = useWorkspace((state) => state.setRightWidth);
  const setRightPanel = useWorkspace((state) => state.setRightPanel);
  const mobileView = useWorkspace((state) => state.mobileView);
  const setMobileView = useWorkspace((state) => state.setMobileView);
  const sendMessage = useWorkspace((state) => state.sendMessage);

  const viewport = useVisualViewport();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const shellStyle: CSSProperties | undefined =
    viewport.height > 0
      ? ({
          "--vv-height": `${viewport.height}px`,
          "--vv-top": `${viewport.offsetTop}px`,
        } as CSSProperties)
      : undefined;

  const fixWithAI = useCallback(
    (message: string) => {
      useWorkspace.getState().setRightPanel("ai");
      setMobileView("ai");
      if (useWorkspace.getState().streaming) {
        toast.warning("Wait for the current response to finish, then try again.");
        return;
      }
      void sendMessage(message);
    },
    [sendMessage, setMobileView],
  );

  return (
    <div
      style={shellStyle}
      className="fixed inset-x-0 top-[var(--vv-top,0px)] z-30 flex h-[var(--vv-height,100dvh)] flex-col overflow-hidden bg-canvas lg:static lg:z-auto lg:h-[100dvh]"
    >
      <WorkspaceHeader />

      <main className="flex min-h-0 flex-1 overflow-hidden">
        {!isDesktop ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {mobileView === "files" ? <Sidebar /> : null}
            {mobileView === "code" ? <EditorPane /> : null}
            {mobileView === "ai" ? <AIChatPanel /> : null}
            {mobileView === "run" ? (
              <PreviewPane files={files} onFixWithAI={fixWithAI} />
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            {sidebarOpen ? (
              <>
                <aside
                  style={{ width: sidebarWidth }}
                  className="flex min-h-0 shrink-0 flex-col overflow-hidden border-r border-line bg-surface"
                >
                  <Sidebar />
                </aside>
                <ResizeHandle
                  side="left"
                  label="Resize sidebar"
                  value={sidebarWidth}
                  min={220}
                  max={420}
                  defaultValue={288}
                  onChange={setSidebarWidth}
                />
              </>
            ) : null}

            <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <EditorPane />
            </section>

            {rightPanel ? (
              <>
                <ResizeHandle
                  side="right"
                  label="Resize assistant panel"
                  value={rightWidth}
                  min={300}
                  max={560}
                  defaultValue={380}
                  onChange={setRightWidth}
                />
                <aside
                  style={{ width: rightWidth }}
                  className="flex min-h-0 shrink-0 flex-col overflow-hidden bg-surface"
                >
                  {rightPanel === "ai" ? (
                    <AIChatPanel />
                  ) : (
                    <PreviewPane files={files} onFixWithAI={fixWithAI} />
                  )}
                </aside>
              </>
            ) : null}
          </div>
        )}
      </main>

      {!isDesktop ? <MobileNav hidden={viewport.keyboardOpen} /> : null}
    </div>
  );
}
