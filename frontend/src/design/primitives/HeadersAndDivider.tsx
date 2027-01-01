import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "relative flex flex-col gap-3.5 border-b border-[var(--vl-divider)] pb-5 sm:flex-row sm:items-end sm:justify-between",
        "after:pointer-events-none after:absolute after:bottom-[-1px] after:left-0 after:h-[2px] after:w-16 after:rounded-full after:bg-[var(--vl-brand-crimson)]",
        className,
      )}
      {...props}
    >
      <div className="min-w-0 space-y-2">
        {eyebrow && (
          <div className="inline-flex items-center gap-1.5 rounded-[var(--vl-radius-pill)] border border-[color-mix(in_srgb,var(--vl-brand-crimson)_28%,var(--vl-border))] bg-[var(--vl-bg-accent)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vl-brand-crimson-text)]">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--vl-ink-primary)] sm:text-[1.85rem] sm:leading-tight">
          {title}
        </h1>
        {description && (
          <p className="max-w-3xl text-sm text-[var(--vl-ink-secondary)] leading-relaxed sm:text-[0.9375rem]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export interface SectionHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function SectionHeader({
  title,
  description,
  actions,
  className,
  ...props
}: SectionHeaderProps) {
  return (
    <div
      className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between", className)}
      {...props}
    >
      <div className="min-w-0 space-y-0.5 border-l-2 border-[var(--vl-brand-crimson)]/75 pl-3">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-[var(--vl-ink-primary)]">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-[var(--vl-ink-secondary)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface DividerProps extends HTMLAttributes<HTMLHRElement> {
  label?: string;
}

export function Divider({ label, className, ...props }: DividerProps) {
  if (label) {
    return (
      <div className={cn("flex items-center gap-3", className)} role="separator">
        <span className="h-px flex-1 bg-[var(--vl-divider)]" />
        <span className="rounded-[var(--vl-radius-pill)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--vl-ink-muted)]">
          {label}
        </span>
        <span className="h-px flex-1 bg-[var(--vl-divider)]" />
      </div>
    );
  }
  return <hr className={cn("border-0 border-t border-[var(--vl-divider)]", className)} {...props} />;
}

export interface SeparatorProps extends HTMLAttributes<HTMLDivElement> {
  orientation?: "horizontal" | "vertical";
}

export function Separator({
  orientation = "horizontal",
  className,
  ...props
}: SeparatorProps) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        "shrink-0 bg-[var(--vl-border)]",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className,
      )}
      {...props}
    />
  );
}
