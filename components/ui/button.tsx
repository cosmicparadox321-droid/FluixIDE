"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const buttonStyles = (variant: ButtonVariant = "secondary", size: ButtonSize = "md") =>
  cn(
    "focus-ring inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
    variant === "primary" &&
      "bg-accent text-white shadow-sm hover:brightness-105 active:brightness-95 dark:text-[#090c10]",
    variant === "secondary" &&
      "border border-line bg-surface text-ink hover:bg-raised active:bg-raised",
    variant === "outline" &&
      "border border-line bg-transparent text-ink hover:bg-raised active:bg-raised",
    variant === "ghost" && "text-muted hover:bg-raised hover:text-ink active:bg-raised",
    variant === "danger" && "bg-danger text-white hover:brightness-105 active:brightness-95",
    size === "sm" && "h-11 min-h-11 rounded-lg px-3 text-[13px]",
    size === "md" && "h-11 min-h-11 px-3.5 text-[13.5px]",
    size === "lg" && "h-12 min-h-12 px-5 text-[14.5px]",
    size === "icon" && "h-11 w-11 min-h-11 min-w-11 p-0",
  );

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "secondary", size = "md", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonStyles(variant, size), className)}
      {...props}
    />
  );
});
