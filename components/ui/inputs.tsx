"use client";

import { cn } from "@/lib/utils";

export const Input = ({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    className={cn(
      "focus-ring h-11 w-full rounded-xl border border-line bg-canvas px-3 text-[14px] text-ink placeholder:text-faint",
      className,
    )}
    {...props}
  />
);

export const Textarea = ({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea
    className={cn(
      "focus-ring w-full resize-none rounded-xl border border-line bg-canvas px-3 py-2.5 text-[14px] leading-relaxed text-ink placeholder:text-faint",
      className,
    )}
    {...props}
  />
);

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(
          "focus-ring h-11 w-full appearance-none rounded-xl border border-line bg-canvas pl-3 pr-9 text-[14px] text-ink",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M5 7.5 10 12l5-4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="focus-ring flex h-11 w-12 shrink-0 items-center"
    >
      <span
        className={cn(
          "relative block h-7 w-12 rounded-full border transition-colors",
          checked ? "border-accent/40 bg-accent" : "border-line bg-raised",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-[12px] font-medium text-muted", className)}
      {...props}
    />
  );
}
