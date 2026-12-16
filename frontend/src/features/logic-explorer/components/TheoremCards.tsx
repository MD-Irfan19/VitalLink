import { useId, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, XCircle } from "lucide-react";

import type { CompatTheoremRecord } from "@/api/types";
import { Badge, Card, CardContent } from "@/design/primitives";
import { DOCUMENTED_THEOREM_PROOFS } from "../utils/compatibilityPresentation";

interface TheoremCardItemProps {
  theorem: CompatTheoremRecord;
}

function TheoremCardItem({ theorem }: TheoremCardItemProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const proofMeta = DOCUMENTED_THEOREM_PROOFS[theorem.id];

  return (
    <Card
      variant="default"
      data-testid={`theorem-card-${theorem.id}`}
      className="flex flex-col justify-between"
    >
      <CardContent className="space-y-3 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="accent" size="md">
              <span className="font-mono font-semibold">{theorem.id}</span>
            </Badge>
            <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
              {theorem.name}
            </h3>
          </div>

          {theorem.verified ? (
            <Badge variant="success" size="sm">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>Verified by vitallink_core</span>
            </Badge>
          ) : (
            <Badge variant="danger" size="sm">
              <XCircle className="h-3 w-3" aria-hidden="true" />
              <span>Check failed</span>
            </Badge>
          )}
        </div>

        <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
          {theorem.statement}
        </p>

        <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/65 px-2.5 py-1.5 font-mono text-xs text-[var(--vl-ink-primary)]">
          {proofMeta.formalExpression}
        </div>

        <div>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-[var(--vl-radius-sm)] py-1 text-xs font-medium text-[var(--vl-brand-crimson-text)] hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
          >
            <span>{expanded ? "Hide proof sketch" : "Show proof sketch"}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {expanded && (
            <div
              id={panelId}
              className="mt-2 space-y-1.5 rounded-[var(--vl-radius-md)] border border-[var(--vl-divider)] bg-[var(--vl-bg-subtle)]/50 p-3 text-xs leading-relaxed text-[var(--vl-ink-secondary)]"
            >
              <p>{proofMeta.proofSketch}</p>
              <div className="font-mono text-[11px] text-[var(--vl-ink-muted)]">
                Source: {proofMeta.sourceRef}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export interface TheoremCardsProps {
  theorems: readonly CompatTheoremRecord[];
}

export function TheoremCards({ theorems }: TheoremCardsProps) {
  return (
    <div
      data-testid="theorem-cards-grid"
      className="grid gap-4 md:grid-cols-2"
    >
      {theorems.map((theorem) => (
        <TheoremCardItem key={theorem.id} theorem={theorem} />
      ))}
    </div>
  );
}
