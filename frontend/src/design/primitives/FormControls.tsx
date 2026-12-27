import { useId, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className,
  disabled,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-xs font-semibold tracking-[0.01em] text-[var(--vl-ink-primary)]"
      >
        {label}
      </label>
      <input
        id={inputId}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-9.5 w-full rounded-[var(--vl-radius-md)] border bg-[var(--vl-bg-surface)] px-3 text-sm text-[var(--vl-ink-primary)] shadow-[var(--vl-shadow-xs)]",
          "placeholder:text-[var(--vl-ink-muted)]",
          "transition-[border-color,box-shadow,background-color] duration-[var(--vl-transition-fast)]",
          "focus-visible:border-[var(--vl-brand-crimson)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--vl-focus-ring)]",
          "disabled:cursor-not-allowed disabled:bg-[var(--vl-bg-subtle)] disabled:opacity-60",
          error
            ? "border-[var(--vl-danger-border)]"
            : "border-[var(--vl-border-strong)] hover:border-[var(--vl-brand-crimson)]/70",
          className,
        )}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--vl-ink-secondary)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--vl-danger-fg)]">
          {error}
        </p>
      )}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: readonly SelectOption[];
  hint?: string;
  error?: string;
}

export function Select({
  label,
  options,
  hint,
  error,
  id,
  className,
  disabled,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = `${selectId}-hint`;
  const errorId = `${selectId}-error`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={selectId}
        className="text-xs font-semibold tracking-[0.01em] text-[var(--vl-ink-primary)]"
      >
        {label}
      </label>
      <select
        id={selectId}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-9.5 w-full rounded-[var(--vl-radius-md)] border bg-[var(--vl-bg-surface)] px-3 text-sm text-[var(--vl-ink-primary)] shadow-[var(--vl-shadow-xs)]",
          "transition-[border-color,box-shadow,background-color] duration-[var(--vl-transition-fast)]",
          "focus-visible:border-[var(--vl-brand-crimson)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--vl-focus-ring)]",
          "disabled:cursor-not-allowed disabled:bg-[var(--vl-bg-subtle)] disabled:opacity-60",
          error
            ? "border-[var(--vl-danger-border)]"
            : "border-[var(--vl-border-strong)] hover:border-[var(--vl-brand-crimson)]/70",
          className,
        )}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--vl-ink-secondary)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--vl-danger-fg)]">
          {error}
        </p>
      )}
    </div>
  );
}
