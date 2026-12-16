import { CheckCircle2, XCircle } from "lucide-react";

import type { AntigenCode, BloodGroupCode, CompatDerivationRecord } from "@/api/types";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/design/primitives";
import { formatAntigenSet, formatBloodGroupLabel } from "../utils/compatibilityPresentation";

function AntigenSetPills({
  antigens,
  missing = [],
}: {
  antigens: readonly AntigenCode[];
  missing?: readonly AntigenCode[];
}) {
  if (antigens.length === 0) {
    return (
      <span className="inline-flex items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--vl-ink-secondary)]">
        ∅ (no antigens)
      </span>
    );
  }
  const missingSet = new Set(missing);
  return (
    <div className="flex flex-wrap gap-1.5">
      {antigens.map((ant) => {
        const isMissing = missingSet.has(ant);
        return (
          <Badge key={ant} variant={isMissing ? "accent" : "neutral"} size="md">
            <span className="font-mono">{ant}</span>
          </Badge>
        );
      })}
    </div>
  );
}

export interface DerivationPanelProps {
  trace: CompatDerivationRecord | undefined;
  onSelectPreset: (donor: BloodGroupCode, recipient: BloodGroupCode) => void;
}

export function DerivationPanel({ trace, onSelectPreset }: DerivationPanelProps) {
  if (!trace) {
    return (
      <Card>
        <CardContent className="pt-5 text-sm text-[var(--vl-ink-secondary)]">
          Select any cell in the 8×8 matrix to inspect its predicate-logic antigen derivation.
        </CardContent>
      </Card>
    );
  }

  const donorLabel = formatBloodGroupLabel(trace.donor);
  const recipientLabel = formatBloodGroupLabel(trace.recipient);
  const donorSetText = formatAntigenSet(trace.donor_antigens);
  const recipientSetText = formatAntigenSet(trace.recipient_antigens);
  const missingSetText = formatAntigenSet(trace.missing_antigens);

  return (
    <Card variant="elevated" data-testid="derivation-panel" className="min-w-0">
      <CardHeader className="border-b border-[var(--vl-divider)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vl-brand-crimson-text)]">
              Predicate-Logic Derivation Trace
            </div>
            <CardTitle
              data-testid="derivation-active-pair"
              data-donor={trace.donor}
              data-recipient={trace.recipient}
              className="font-mono text-lg"
            >
              {donorLabel} → {recipientLabel}
            </CardTitle>
          </div>
          {trace.compatible ? (
            <Badge variant="success" size="md" data-testid="derivation-status-badge">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Compatible</span>
            </Badge>
          ) : (
            <Badge variant="danger" size="md" data-testid="derivation-status-badge">
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Incompatible</span>
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Step 1 & 2 */}
        <div className="space-y-3">
          <div
            data-testid="derivation-donor-set"
            className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/50 p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs text-[var(--vl-ink-secondary)]">
              <span className="font-semibold text-[var(--vl-ink-primary)]">
                1. Donor antigen set Ant({donorLabel})
              </span>
              <span className="font-mono">{donorSetText}</span>
            </div>
            <AntigenSetPills
              antigens={trace.donor_antigens}
              missing={trace.missing_antigens}
            />
          </div>

          <div
            data-testid="derivation-recipient-set"
            className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/50 p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs text-[var(--vl-ink-secondary)]">
              <span className="font-semibold text-[var(--vl-ink-primary)]">
                2. Recipient antigen set Ant({recipientLabel})
              </span>
              <span className="font-mono">{recipientSetText}</span>
            </div>
            <AntigenSetPills antigens={trace.recipient_antigens} />
          </div>
        </div>

        {/* Step 3: Subset Inclusion Predicate */}
        <div
          data-testid="derivation-predicate"
          className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-3 space-y-1.5"
        >
          <div className="text-xs font-semibold text-[var(--vl-ink-primary)]">
            3. Subset inclusion predicate: Ant(g) ⊆ Ant(r)
          </div>
          <div className="font-mono text-sm text-[var(--vl-ink-primary)]">
            {donorSetText} {trace.compatible ? "⊆" : "⊈"} {recipientSetText}
          </div>
        </div>

        {/* Step 4: Final explanation + Missing Antigens or Substitution Penalty */}
        {trace.compatible ? (
          <div
            data-testid="derivation-outcome"
            className="rounded-[var(--vl-radius-md)] border border-[var(--vl-success-border)] bg-[var(--vl-success-bg)] p-3.5 text-sm text-[var(--vl-success-fg)] space-y-1.5"
          >
            <div className="font-semibold">4. Outcome: Donation permitted</div>
            <p className="text-xs leading-relaxed">
              Every antigen carried by donor {donorLabel} is already present in recipient{" "}
              {recipientLabel} ({donorSetText} ⊆ {recipientSetText}).
            </p>
            <div className="pt-0.5 font-mono text-xs tabular-nums">
              Substitution penalty (κ = 1):{" "}
              <strong>
                {trace.penalty_kappa_1 === 0
                  ? "0 (exact blood-group match)"
                  : `${trace.penalty_kappa_1 ?? 0} (${trace.penalty_kappa_1 ?? 0} extra recipient antigen${(trace.penalty_kappa_1 ?? 0) === 1 ? "" : "s"})`}
              </strong>
            </div>
          </div>
        ) : (
          <div
            data-testid="derivation-outcome"
            className="rounded-[var(--vl-radius-md)] border border-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,transparent)] bg-[var(--vl-bg-accent)] p-3.5 space-y-2"
          >
            <div className="text-sm font-semibold text-[var(--vl-brand-crimson-text)]">
              4. Outcome: Incompatible — Missing recipient antigens {missingSetText}
            </div>
            <p className="text-xs leading-relaxed text-[var(--vl-ink-primary)]">
              Donor {donorLabel} carries antigen(s) absent from recipient {recipientLabel}. Because{" "}
              <span className="font-mono">{donorSetText} ⊈ {recipientSetText}</span>, no transfer
              arc is permitted in the optimization network.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-xs font-medium text-[var(--vl-ink-secondary)]">
                Missing in recipient:
              </span>
              {trace.missing_antigens.map((ant) => (
                <Badge key={ant} variant="danger" size="md">
                  <span className="font-mono">{ant}</span>
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Quick canonical examples */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--vl-divider)] pt-3">
          <span className="text-xs text-[var(--vl-ink-secondary)]">Canonical checks:</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectPreset("O-", "A+")}
          >
            O− → A+ (Compatible)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectPreset("A+", "O-")}
          >
            A+ → O− (Incompatible)
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
