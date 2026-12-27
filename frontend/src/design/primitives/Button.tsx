import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--vl-brand-crimson)] text-[var(--vl-ink-on-crimson)] border border-transparent hover:bg-[var(--vl-brand-crimson-hover)] hover:shadow-[0_6px_18px_rgba(180,35,58,0.24)] active:bg-[var(--vl-brand-deep)] shadow-[var(--vl-shadow-xs)]",
  accent:
    "bg-[var(--vl-brand-deep)] text-[var(--vl-ink-on-deep)] border border-transparent hover:bg-[var(--vl-brand-deep-hover)] hover:shadow-[0_6px_18px_rgba(121,29,50,0.26)] shadow-[var(--vl-shadow-xs)]",
  secondary:
    "bg-[var(--vl-bg-surface)] text-[var(--vl-ink-primary)] border border-[var(--vl-border-strong)] hover:bg-[var(--vl-bg-subtle)] hover:border-[var(--vl-brand-crimson)]/50 active:bg-[var(--vl-divider)] shadow-[var(--vl-shadow-xs)]",
  ghost:
    "bg-transparent text-[var(--vl-ink-secondary)] border border-transparent hover:bg-[var(--vl-bg-subtle)] hover:text-[var(--vl-ink-primary)]",
  danger:
    "bg-[var(--vl-danger-bg)] text-[var(--vl-danger-fg)] border border-[var(--vl-danger-border)] hover:opacity-90",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-9 px-3.5 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  pill = false,
  loading = false,
  disabled = false,
  type = "button",
  leftIcon,
  rightIcon,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap font-medium tracking-[-0.005em] select-none cursor-pointer",
        pill ? "rounded-[var(--vl-radius-pill)]" : "rounded-[var(--vl-radius-sm)]",
        "transition-[background-color,border-color,color,box-shadow,transform,opacity,filter] duration-[var(--vl-transition-fast)]",
        "hover:-translate-y-px active:translate-y-0 active:scale-[0.985]",
        "disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 disabled:active:scale-100",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && (
        <span className="shrink-0 inline-flex items-center">{rightIcon}</span>
      )}
    </button>
  );
}
