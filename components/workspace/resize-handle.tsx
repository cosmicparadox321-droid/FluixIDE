"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface ResizeHandleProps {
  side: "left" | "right";
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  onChange: (value: number) => void;
  label: string;
}

/**
 * Pointer-driven vertical divider. "left" handles sit to the right of a pane
 * (drag right to grow it); "right" handles sit to the left of a pane (drag
 * left to grow it).
 */
export function ResizeHandle({
  side,
  value,
  min,
  max,
  defaultValue,
  onChange,
  label,
}: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  function begin(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    cleanupRef.current?.();
    const startX = event.clientX;
    const startWidth = value;

    const move = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientX - startX;
      onChange(
        Math.min(max, Math.max(min, startWidth + (side === "left" ? delta : -delta))),
      );
    };
    const finish = () => {
      setDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      cleanupRef.current = null;
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    setDragging(true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    cleanupRef.current = finish;
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      onPointerDown={begin}
      onDoubleClick={() => onChange(defaultValue)}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        onChange(
          Math.min(
            max,
            Math.max(min, value + (side === "left" ? direction : -direction) * 16),
          ),
        );
      }}
      className={cn(
        "focus-ring group relative z-20 -mx-[3px] w-[7px] shrink-0 cursor-col-resize touch-none select-none",
        dragging && "bg-accent/10",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line transition-colors group-hover:bg-accent/60",
          dragging && "bg-accent",
        )}
      />
    </div>
  );
}
