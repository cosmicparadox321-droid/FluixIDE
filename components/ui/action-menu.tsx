"use client";

import { useEffect, useRef, useState } from "react";
import { MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MenuItem {
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

export function ActionMenu({
  items,
  label = "More actions",
  align = "right",
  trigger,
  className,
}: {
  items: MenuItem[];
  label?: string;
  align?: "left" | "right";
  trigger?: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className={cn(
          "focus-ring flex h-11 items-center justify-center rounded-xl text-muted transition-colors hover:bg-raised hover:text-ink",
          trigger ? "min-w-11 gap-1 px-1" : "w-11",
        )}
      >
        {trigger ?? <MoreVertical className="h-[18px] w-[18px]" />}
      </button>
      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute top-full z-40 mt-1 min-w-[188px] overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lift",
            align === "right" ? "right-0" : "left-0",
          )}
          onClick={(event) => event.stopPropagation()}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors disabled:opacity-40",
                item.danger
                  ? "text-danger hover:bg-danger/10"
                  : "text-ink hover:bg-raised",
              )}
            >
              {item.icon ? <span className="text-muted">{item.icon}</span> : null}
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
