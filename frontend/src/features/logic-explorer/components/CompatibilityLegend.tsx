import { Check, Minus } from "lucide-react";

import { Badge } from "@/design/primitives";

export interface CompatibilityLegendProps {
  truePairCount: number;
  coreVersion: string;
}

export function CompatibilityLegend({
  truePairCount,
  coreVersion,
}: CompatibilityLegendProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--vl-radius-lg)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex items-center gap-1.5 text-[var(--vl-ink-primary)] font-medium">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-[var(--vl-radius-sm)] border border-[color-mix(in_srgb,var(--vl-brand-crimson)_38%,transparent)] bg-[var(--vl-bg-accent)] text-[var(--vl-brand-crimson-text)]"
          >
            <Check className="h-3.5 w-3.5" />
          </span>
          <span>Compatible (Ant(g) ⊆ Ant(r))</span>
        </span>

        <span className="inline-flex items-center gap-1.5 text-[var(--vl-ink-secondary)]">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-muted)]"
          >
            <Minus className="h-3.5 w-3.5" />
          </span>
          <span>Incompatible</span>
        </span>

        <span className="inline-flex items-center gap-1.5 text-[var(--vl-ink-secondary)]">
          <span
            aria-hidden="true"
            className="inline-block h-4 w-4 rounded-[var(--vl-radius-sm)] ring-2 ring-[var(--vl-brand-crimson)] bg-[var(--vl-bg-surface)]"
          />
          <span>Selected pair</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="accent" dot>
          <span className="tabular-nums">{truePairCount} / 64 compatible pairs</span>
        </Badge>
        <Badge variant="neutral">
          <span className="tabular-nums">core v{coreVersion}</span>
        </Badge>
      </div>
    </div>
  );
}
