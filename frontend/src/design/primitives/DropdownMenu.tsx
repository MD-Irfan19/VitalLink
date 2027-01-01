import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

export interface DropdownMenuOption {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface DropdownMenuProps {
  triggerLabel: ReactNode;
  triggerAriaLabel?: string;
  triggerIcon?: ReactNode;
  options: readonly DropdownMenuOption[];
  align?: "left" | "right";
  className?: string;
  triggerClassName?: string;
}

export function DropdownMenu({
  triggerLabel,
  triggerAriaLabel,
  triggerIcon,
  options,
  align = "right",
  className,
  triggerClassName,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative inline-block text-left", className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerAriaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-2.5 text-xs font-medium text-[var(--vl-ink-primary)]",
          "transition-colors duration-[var(--vl-transition-fast)] hover:bg-[var(--vl-bg-subtle)] hover:border-[var(--vl-border-strong)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]",
          triggerClassName,
        )}
      >
        {triggerIcon && <span className="shrink-0 inline-flex items-center">{triggerIcon}</span>}
        <span className="truncate">{triggerLabel}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-[var(--vl-ink-muted)] transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className={cn(
            "absolute z-40 mt-1.5 min-w-48 rounded-[var(--vl-radius-md)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-elevated)] p-1 shadow-[var(--vl-shadow-md)]",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitemradio"
              aria-checked={Boolean(opt.selected)}
              disabled={opt.disabled}
              onClick={() => {
                opt.onSelect();
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[var(--vl-radius-sm)] px-2.5 py-2 text-left text-xs transition-colors",
                "disabled:cursor-not-allowed disabled:opacity-45",
                opt.selected
                  ? "bg-[var(--vl-bg-accent)]/65 text-[var(--vl-ink-primary)] font-medium"
                  : "text-[var(--vl-ink-secondary)] hover:bg-[var(--vl-bg-surface)] hover:text-[var(--vl-ink-primary)]",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{opt.label}</span>
                  {opt.description && (
                    <span className="truncate text-[10px] text-[var(--vl-ink-muted)]">
                      {opt.description}
                    </span>
                  )}
                </span>
              </span>
              {opt.selected && (
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-[var(--vl-brand-crimson-text)]"
                  aria-hidden="true"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
