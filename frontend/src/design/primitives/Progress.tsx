import type { HTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export type ProgressTone = "crimson" | "success" | "warning" | "info" | "neutral";

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  tone?: ProgressTone;
  ariaLabel?: string;
}

const TONE_CLASSES: Record<ProgressTone, string> = {
  crimson: "bg-[var(--vl-brand-crimson)]",
  success: "bg-[var(--vl-success-fg)]",
  warning: "bg-[var(--vl-brand-amber)]",
  info: "bg-[var(--vl-brand-blue)]",
  neutral: "bg-[var(--vl-ink-secondary)]",
};

export function Progress({
  value,
  max = 100,
  tone = "crimson",
  ariaLabel,
  className,
  ...props
}: ProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(safeMax, Number.isFinite(value) ? value : 0));
  const percent = (clamped / safeMax) * 100;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clamped * 100) / 100}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-[var(--vl-bg-subtle)] border border-[var(--vl-border)]",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-300 ease-out",
          TONE_CLASSES[tone],
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
