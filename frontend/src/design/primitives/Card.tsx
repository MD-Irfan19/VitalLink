import type { HTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export type CardVariant = "default" | "subtle" | "elevated" | "accent";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default:
    "bg-[var(--vl-bg-surface)] border border-[var(--vl-border)] shadow-[var(--vl-shadow-xs)]",
  subtle: "bg-[var(--vl-bg-subtle)] border border-[var(--vl-border)]",
  elevated:
    "bg-[var(--vl-bg-elevated)] border border-[var(--vl-border)] shadow-[var(--vl-shadow-sm)]",
  accent:
    "bg-[var(--vl-bg-accent)] border border-[color-mix(in_srgb,var(--vl-brand-crimson)_30%,var(--vl-border))]",
};

export function Card({ variant = "default", interactive = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--vl-radius-lg)] text-[var(--vl-ink-primary)]",
        VARIANT_CLASSES[variant],
        interactive &&
          "transition-[transform,border-color,box-shadow] duration-[var(--vl-transition-base)] hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--vl-brand-crimson)_42%,var(--vl-border))] hover:shadow-[var(--vl-shadow-md)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 px-5 pt-5 pb-3", className)} {...props} />;
}

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: "h2" | "h3" | "h4";
}

export function CardTitle({ as = "h3", className, ...props }: CardTitleProps) {
  const Tag = as;
  return (
    <Tag
      className={cn("text-base font-semibold tracking-[-0.01em] text-[var(--vl-ink-primary)]", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-sm text-[var(--vl-ink-secondary)] leading-relaxed", className)} {...props} />
  );
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-t border-[var(--vl-divider)] px-5 py-3.5",
        className,
      )}
      {...props}
    />
  );
}
