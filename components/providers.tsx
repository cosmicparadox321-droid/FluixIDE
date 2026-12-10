"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/store/workspace";
import { Toaster } from "@/components/ui/toaster";

export function Providers({ children }: { children: React.ReactNode }) {
  const hydrateSettings = useWorkspace((state) => state.hydrateSettings);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    hydrateSettings();
    setReady(true);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      const register = () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // Registration is optional; the app works without offline caching.
        });
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }
  }, [hydrateSettings]);

  return (
    <>
      <div className={ready ? "" : "opacity-100"}>{children}</div>
      <Toaster />
    </>
  );
}
