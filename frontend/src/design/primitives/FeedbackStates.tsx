import type { ReactNode } from "react";
import { AlertTriangle, Clock3, Inbox, Loader2, RefreshCw } from "lucide-react";

import { cn } from "@/lib/cn";
import { Button } from "./Button";

export interface LoadingIndicatorProps {
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

export function LoadingIndicator({
  label = "Loading…",
  size = "md",
  className,
}: LoadingIndicatorProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center gap-2.5 text-sm text-[var(--vl-ink-secondary)]", className)}
    >
      <Loader2
        className={cn("shrink-0 animate-spin text-[var(--vl-brand-crimson-text)]", size === "sm" ? "h-4 w-4" : "h-5 w-5")}
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)]",
        className,
      )}
    />
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--vl-radius-lg)] border border-dashed border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] px-6 py-10 text-center shadow-[var(--vl-shadow-xs)]",
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-secondary)]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-sm font-semibold text-[var(--vl-ink-primary)]">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-[var(--vl-ink-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  details?: string;
  className?: string;
}

export function ErrorState({
  title = "Unable to reach the requested VitalLink resource",
  message,
  onRetry,
  retryLabel = "Retry request",
  details,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-[var(--vl-radius-lg)] border border-[var(--vl-danger-border)] bg-[var(--vl-danger-bg)] p-4 text-[var(--vl-danger-fg)] shadow-[var(--vl-shadow-xs)] sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--vl-danger-border)] bg-[var(--vl-bg-surface)]/75">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="text-sm opacity-95">{message}</p>
          {details && (
            <p className="font-mono text-xs opacity-85">{details}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          pill
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          className="shrink-0 self-start"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

export interface BackendWakingStateProps {
  attemptCount?: number;
  maxRetries?: number;
  onRetry?: () => void;
  className?: string;
}

/**
 * Informative pending state for delayed API responses, communicating uncertainty
 * honestly without prematurely declaring failure before retries exhaust.
 */
export function BackendWakingState({
  attemptCount = 0,
  maxRetries = 3,
  onRetry,
  className,
}: BackendWakingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col gap-3 rounded-[var(--vl-radius-lg)] border border-[var(--vl-warning-border)] bg-[var(--vl-warning-bg)] p-4 text-[var(--vl-warning-fg)] shadow-[var(--vl-shadow-xs)] sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--vl-warning-border)] bg-[var(--vl-bg-surface)]/75">
          <Clock3 className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold">
              VitalLink backend is taking longer than usual to respond
            </h2>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          </div>
          <p className="text-sm leading-relaxed">
            If the API service was sleeping after inactivity, cold startup can take a few
            seconds; it may also be restarting or temporarily slow. Static documentation and
            offline architecture views remain usable while requests complete.
          </p>
          {attemptCount > 0 && (
            <p className="font-mono text-xs tabular-nums opacity-90">
              Safe GET retry {attemptCount} of {maxRetries} in progress…
            </p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          pill
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          className="shrink-0 self-start"
        >
          Retry now
        </Button>
      )}
    </div>
  );
}
