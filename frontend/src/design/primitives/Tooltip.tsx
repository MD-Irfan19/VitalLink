import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement<{
    "aria-describedby"?: string;
    onKeyDown?: (event: KeyboardEvent) => void;
    onFocus?: (event: FocusEvent) => void;
    onBlur?: (event: FocusEvent) => void;
  }>;
  placement?: "top" | "bottom";
  className?: string;
}

export function Tooltip({
  content,
  children,
  placement = "top",
  className,
}: TooltipProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);

  const handleChildKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      setOpen(false);
    }
    if (isValidElement(children)) {
      children.props.onKeyDown?.(event);
    }
  };

  const handleChildFocus = (event: FocusEvent) => {
    setOpen(true);
    if (isValidElement(children)) {
      children.props.onFocus?.(event);
    }
  };

  const handleChildBlur = (event: FocusEvent) => {
    setOpen(false);
    if (isValidElement(children)) {
      children.props.onBlur?.(event);
    }
  };

  const trigger = cloneElement(children, {
    "aria-describedby": open ? tooltipId : children.props["aria-describedby"],
    onKeyDown: handleChildKeyDown,
    onFocus: handleChildFocus,
    onBlur: handleChildBlur,
  });

  return (
    <span
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {trigger}
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className={cn(
            "pointer-events-none absolute left-1/2 z-40 w-max max-w-64 -translate-x-1/2 rounded-[var(--vl-radius-sm)]",
            "border border-[var(--vl-border-strong)] bg-[var(--vl-brand-ink)] px-2.5 py-1.5 text-xs leading-snug text-[#F4F7F8]",
            "shadow-[var(--vl-shadow-md)]",
            placement === "top" ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
