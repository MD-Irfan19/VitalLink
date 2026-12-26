import type {
  HTMLAttributes,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";

import { cn } from "@/lib/cn";

export interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  caption?: string;
  containerClassName?: string;
}

export function Table({
  caption,
  containerClassName,
  className,
  children,
  ...props
}: TableProps) {
  return (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-[var(--vl-radius-lg)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] shadow-[var(--vl-shadow-xs)]",
        containerClassName,
      )}
    >
      <table
        className={cn("w-full border-collapse text-left text-sm text-[var(--vl-ink-primary)]", className)}
        {...props}
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function TableHead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn(
        "border-b border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--vl-ink-secondary)]",
        className,
      )}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={cn("divide-y divide-[var(--vl-divider)]", className)} {...props} />
  );
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "transition-colors duration-[var(--vl-transition-fast)] hover:bg-[var(--vl-bg-accent)]/30",
        className,
      )}
      {...props}
    />
  );
}

export function TableHeaderCell({
  scope = "col",
  className,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope={scope}
      className={cn("px-4 py-3 font-semibold whitespace-nowrap", className)}
      {...props}
    />
  );
}

export function TableCell({
  className,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3.5 align-middle", className)} {...props} />;
}
