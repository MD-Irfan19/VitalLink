import type { HTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export type BadgeVariant = "neutral" | "accent" | "info" | "success" | "warning" | "danger";
export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  pulse?: boolean;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    "bg-[var(--vl-neutral-bg)] text-[var(--vl-neutral-fg)] border-[var(--vl-neutral-border)]",
  accent:
    "bg-[var(--vl-bg-accent)] text-[var(--vl-brand-crimson-text)] border-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,transparent)]",
  info: "bg-[var(--vl-info-bg)] text-[var(--vl-info-fg)] border-[var(--vl-info-border)]",
  success:
    "bg-[var(--vl-success-bg)] text-[var(--vl-success-fg)] border-[var(--vl-success-border)]",
  warning:
    "bg-[var(--vl-warning-bg)] text-[var(--vl-warning-fg)] border-[var(--vl-warning-border)]",
  danger:
    "bg-[var(--vl-danger-bg)] text-[var(--vl-danger-fg)] border-[var(--vl-danger-border)]",
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-[11px] leading-4",
  md: "px-2.5 py-0.5 text-xs leading-5",
};

export function Badge({
  variant = "neutral",
  size = "sm",
  dot = false,
  pulse = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--vl-radius-pill)] border font-medium whitespace-nowrap transition-colors duration-[var(--vl-transition-fast)]",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {dot && (
        <span className="relative inline-flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          {pulse && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />
          )}
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current opacity-90" />
        </span>
      )}
      {children}
    </span>
  );
}
