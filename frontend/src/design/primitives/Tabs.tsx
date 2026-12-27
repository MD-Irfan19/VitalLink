import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
  disabled?: boolean;
  badge?: ReactNode;
}

export interface TabsProps {
  items: readonly TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  ariaLabel: string;
  className?: string;
}

export function Tabs({
  items,
  value,
  defaultValue,
  onValueChange,
  ariaLabel,
  className,
}: TabsProps) {
  const baseId = useId();
  const enabledItems = items.filter((item) => !item.disabled);
  const initialId = defaultValue ?? enabledItems[0]?.id ?? items[0]?.id ?? "";
  const [internalValue, setInternalValue] = useState(initialId);
  const activeId = value ?? internalValue;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectTab = (nextId: string) => {
    if (value === undefined) {
      setInternalValue(nextId);
    }
    onValueChange?.(nextId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentId: string) => {
    const enabled = items.filter((item) => !item.disabled);
    if (enabled.length === 0) return;

    const currentIndex = enabled.findIndex((item) => item.id === currentId);
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % enabled.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + enabled.length) % enabled.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = enabled.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = enabled[nextIndex];
      if (target) {
        selectTab(target.id);
        tabRefs.current[target.id]?.focus();
      }
    }
  };

  const activeItem = items.find((item) => item.id === activeId) ?? items[0];

  return (
    <div className={cn("flex flex-col gap-3.5", className)}>
      {/* shadcn/ui-inspired segmented pill tablist */}
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex flex-wrap items-center gap-1 rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-1"
      >
        {items.map((item) => {
          const isSelected = activeItem?.id === item.id;
          const tabId = `${baseId}-tab-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => selectTab(item.id)}
              onKeyDown={(e) => handleKeyDown(e, item.id)}
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-[calc(var(--vl-radius-md)-2px)] px-3 py-1.5 text-xs font-medium cursor-pointer sm:text-[13px]",
                "transition-[background-color,color,box-shadow] duration-[var(--vl-transition-fast)]",
                "focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--vl-focus-ring)]",
                "disabled:cursor-not-allowed disabled:opacity-45",
                isSelected
                  ? "bg-[var(--vl-bg-surface)] text-[var(--vl-ink-primary)] shadow-[var(--vl-shadow-xs)] ring-1 ring-[var(--vl-border)]"
                  : "text-[var(--vl-ink-secondary)] hover:bg-[var(--vl-bg-surface)]/50 hover:text-[var(--vl-ink-primary)]",
              )}
            >
              <span>{item.label}</span>
              {item.badge}
            </button>
          );
        })}
      </div>

      {activeItem && (
        <div
          id={`${baseId}-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeItem.id}`}
          tabIndex={0}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] rounded-[var(--vl-radius-sm)]"
        >
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
