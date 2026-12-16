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
        "flex flex-col gap-3 border-b border-[var(--vl-divider)] pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
      {...props}
    >
      <div className="min-w-0 space-y-1.5">
        {eyebrow && (
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vl-brand-crimson-text)]">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--vl-ink-primary)] sm:text-[1.75rem] sm:leading-tight">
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
      <div className="min-w-0 space-y-0.5">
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
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--vl-ink-muted)]">
          {label}
        </span>
        <span className="h-px flex-1 bg-[var(--vl-divider)]" />
      </div>
    );
  }
  return <hr className={cn("border-0 border-t border-[var(--vl-divider)]", className)} {...props} />;
}
