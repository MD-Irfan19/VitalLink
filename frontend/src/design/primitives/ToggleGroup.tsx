import { useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

export interface ToggleOption<T extends string | number> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface ToggleGroupProps<T extends string | number> {
  options: readonly ToggleOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  ariaLabel: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function ToggleGroup<T extends string | number>({
  options,
  value,
  defaultValue,
  onValueChange,
  ariaLabel,
  disabled = false,
  size = "md",
  className,
}: ToggleGroupProps<T>) {
  const firstEnabled = options.find((o) => !o.disabled)?.value ?? options[0]?.value;
  const [internalValue, setInternalValue] = useState<T | undefined>(defaultValue ?? firstEnabled);
  const selectedValue = value !== undefined ? value : internalValue;
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectOption = (next: T) => {
    if (disabled) return;
    if (value === undefined) {
      setInternalValue(next);
    }
    onValueChange?.(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (disabled) return;
    const enabledIndices = options
      .map((opt, i) => (opt.disabled ? -1 : i))
      .filter((i) => i >= 0);
    if (enabledIndices.length === 0) return;

    const currentPos = enabledIndices.indexOf(idx);
    let nextOptionIdx: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextOptionIdx = enabledIndices[(currentPos + 1) % enabledIndices.length] ?? null;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextOptionIdx =
        enabledIndices[(currentPos - 1 + enabledIndices.length) % enabledIndices.length] ?? null;
    } else if (event.key === "Home") {
      nextOptionIdx = enabledIndices[0] ?? null;
    } else if (event.key === "End") {
      nextOptionIdx = enabledIndices[enabledIndices.length - 1] ?? null;
    }

    if (nextOptionIdx !== null) {
      event.preventDefault();
      const target = options[nextOptionIdx];
      if (target && !target.disabled) {
        selectOption(target.value);
        optionRefs.current[nextOptionIdx]?.focus();
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-1",
        disabled && "opacity-60",
        className,
      )}
    >
      {options.map((option, idx) => {
        const isChecked = option.value === selectedValue;
        const isOptionDisabled = disabled || Boolean(option.disabled);
        const firstFocusableIdx = options.findIndex((o) => !o.disabled);
        const tabIndex = isOptionDisabled
          ? -1
          : isChecked || (selectedValue === undefined && idx === firstFocusableIdx)
            ? 0
            : -1;

        return (
          <button
            key={String(option.value)}
            ref={(el) => {
              optionRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isChecked}
            disabled={isOptionDisabled}
            tabIndex={tabIndex}
            onClick={() => selectOption(option.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              "rounded-[calc(var(--vl-radius-md)-3px)] font-medium tabular-nums select-none cursor-pointer",
              "transition-[background-color,color,box-shadow,transform] duration-[var(--vl-transition-fast)]",
              "focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--vl-focus-ring)]",
              "disabled:cursor-not-allowed disabled:opacity-45",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs sm:text-sm",
              isChecked
                ? "bg-[var(--vl-brand-crimson)] text-[var(--vl-ink-on-crimson)] shadow-[var(--vl-shadow-xs)]"
                : "text-[var(--vl-ink-secondary)] hover:bg-[var(--vl-bg-surface)]/70 hover:text-[var(--vl-ink-primary)]",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
