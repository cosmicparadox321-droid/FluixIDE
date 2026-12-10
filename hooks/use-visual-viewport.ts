"use client";

import { useEffect, useRef, useState } from "react";

export interface VisualViewportState {
  height: number;
  offsetTop: number;
  keyboardHeight: number;
  keyboardOpen: boolean;
}

export function useVisualViewport(): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>({
    height: 0,
    offsetTop: 0,
    keyboardHeight: 0,
    keyboardOpen: false,
  });
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    const measure = () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => {
        const viewport = window.visualViewport;
        if (!viewport) {
          setState({
            height: window.innerHeight,
            offsetTop: 0,
            keyboardHeight: 0,
            keyboardOpen: false,
          });
          return;
        }
        const height = viewport.height;
        const offsetTop = viewport.offsetTop;
        const kb = Math.max(0, window.innerHeight - height - offsetTop);
        const keyboardOpen = kb > 100;
        setState((prev) => {
          if (
            Math.abs(prev.height - height) < 1 &&
            Math.abs(prev.offsetTop - offsetTop) < 1 &&
            prev.keyboardOpen === keyboardOpen
          ) {
            return prev;
          }
          return {
            height,
            offsetTop,
            keyboardHeight: keyboardOpen ? kb : 0,
            keyboardOpen,
          };
        });
      });
    };

    measure();
    if (vv) {
      vv.addEventListener("resize", measure);
      vv.addEventListener("scroll", measure);
    }
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);

    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      if (vv) {
        vv.removeEventListener("resize", measure);
        vv.removeEventListener("scroll", measure);
      }
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, []);

  return state;
}
