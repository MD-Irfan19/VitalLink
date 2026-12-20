import { AlertTriangle, Info, Scale, ShieldCheck } from "lucide-react";

import type { GameSolveResponse } from "@/api/types";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tooltip } from "@/design/primitives";
import {
  buildEfficiencyDisplayModel,
  formatPayoffValue,
  formatStrategyTuple,
} from "../utils/gamePresentation";

export interface EquilibriumAndEfficiencySummaryProps {
  response: GameSolveResponse;
}

export function EquilibriumAndEfficiencySummary({
  response,
}: EquilibriumAndEfficiencySummaryProps) {
  const effModel = buildEfficiencyDisplayModel(response.efficiency);
  const eff = response.efficiency;
  const fallback = response.epsilon_fallback ?? eff.epsilon_fallback ?? null;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {/* B. Equilibrium Summary */}
      <Card variant="default" className="min-w-0" data-testid="equilibrium-summary-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
              <span>Equilibrium Summary</span>
            </CardTitle>
            <Badge variant={eff.has_pure_equilibrium ? "accent" : "warning"} size="sm">
              {eff.has_pure_equilibrium
                ? `${response.equilibrium_count} Pure Nash Equilibri${response.equilibrium_count === 1 ? "um" : "a"}`
                : "No Pure Nash Equilibrium"}
            </Badge>
          </div>
          <CardDescription>
            Pure-strategy Nash analysis across all {response.payoff_table.length} profiles under{" "}
            <code className="font-mono">{response.mechanism}</code>.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">
                Profiles Evaluated
              </p>
              <p
                data-testid="summary-profile-count"
                className="mt-1 font-mono text-xl font-semibold text-[var(--vl-ink-primary)]"
              >
                {response.payoff_table.length}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">
                Pure NE Count
              </p>
              <p
                data-testid="summary-eq-count"
                className="mt-1 font-mono text-xl font-semibold text-[var(--vl-brand-crimson-text)]"
              >
                {response.equilibrium_count}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">
                Strict NE
              </p>
              <p
                data-testid="summary-strict-count"
                className="mt-1 font-mono text-xl font-semibold text-[var(--vl-ink-primary)]"
              >
                {response.strict_equilibrium_count}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">
                Weak NE
              </p>
              <p
                data-testid="summary-weak-count"
                className="mt-1 font-mono text-xl font-semibold text-[var(--vl-ink-primary)]"
              >
                {response.weak_equilibrium_count}
              </p>
            </div>
          </div>

          {!eff.has_pure_equilibrium && (
            <div
              role="status"
              data-testid="no-pure-ne-banner"
              className="flex items-start gap-2.5 rounded-[var(--vl-radius-sm)] border border-[var(--vl-warning-border)] bg-[var(--vl-warning-bg)] px-3 py-2.5 text-xs text-[var(--vl-warning-fg)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  No pure-strategy Nash equilibrium exists in this game.
                </p>
                {fallback && (
                  <p>
                    Backend reported a minimum-maximum regret fallback at{" "}
                    <span className="font-mono font-semibold">
                      {formatStrategyTuple(fallback.profile)}
                    </span>{" "}
                    (max regret = {formatPayoffValue(fallback.max_regret, 2)}). This fallback is{" "}
                    <strong>not</strong> a Nash equilibrium.
                  </p>
                )}
              </div>
            </div>
          )}

          {response.weak_dominance_zero.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--vl-divider)] pt-2.5 text-xs">
              <span className="font-semibold text-[var(--vl-ink-secondary)]">
                Retain (a_i = 0) check:
              </span>
              {response.weak_dominance_zero.map((wd) => (
                <Badge
                  key={wd.player}
                  variant={wd.weakly_dominant ? "accent" : wd.weakly_best_everywhere ? "info" : "neutral"}
                  size="sm"
                >
                  {wd.player}:{" "}
                  {wd.weakly_dominant
                    ? "Weakly dominant"
                    : wd.weakly_best_everywhere
                      ? "Weak best response everywhere"
                      : "Not dominant"}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* C. PoA & PoS Summary */}
      <Card variant="default" className="min-w-0" data-testid="poa-pos-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
              <span>Price of Anarchy &amp; Stability</span>
            </CardTitle>
            <Badge variant={effModel.poaDefined ? "neutral" : "warning"} size="sm">
              {effModel.statusLabel}
            </Badge>
          </div>
          <CardDescription>
            Compares equilibrium social cost S̄(a) against centralized social optimum{" "}
            <code className="font-mono">M3-opt</code> (PoA = max NE cost / S̄(a^SO); PoS = min NE cost / S̄(a^SO)).
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-[var(--vl-ink-secondary)]">
                  Price of Anarchy (PoA)
                </span>
                <Tooltip content="Worst-case pure Nash equilibrium expected social cost divided by social optimum cost M3-opt. Defined when a pure NE exists and optimal cost > 0.">
                  <button
                    type="button"
                    aria-label="Explain Price of Anarchy"
                    className="cursor-pointer text-[var(--vl-ink-muted)] hover:text-[var(--vl-ink-primary)]"
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
              <p
                data-testid="summary-poa-value"
                className="mt-1 font-mono text-xl font-semibold text-[var(--vl-ink-primary)]"
              >
                {effModel.poaRatioDisplay}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--vl-ink-muted)]">
                {effModel.poaGapDisplay}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-[var(--vl-ink-secondary)]">
                  Price of Stability (PoS)
                </span>
                <Tooltip content="Best-case pure Nash equilibrium expected social cost divided by social optimum cost M3-opt. Measures the minimum efficiency loss compatible with equilibrium stability.">
                  <button
                    type="button"
                    aria-label="Explain Price of Stability"
                    className="cursor-pointer text-[var(--vl-ink-muted)] hover:text-[var(--vl-ink-primary)]"
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
              <p
                data-testid="summary-pos-value"
                className="mt-1 font-mono text-xl font-semibold text-[var(--vl-ink-primary)]"
              >
                {effModel.posRatioDisplay}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--vl-ink-muted)]">
                {effModel.posGapDisplay}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-3 py-2 text-xs">
            <span className="text-[var(--vl-ink-secondary)]">
              <strong className="text-[var(--vl-ink-primary)]">M3-opt:</strong>{" "}
              <span className="font-mono">{formatStrategyTuple(response.m3_opt_profile)}</span>{" "}
              (S̄ = {formatPayoffValue(response.m3_opt_cost, 2)})
            </span>
            <span className="text-[var(--vl-ink-secondary)]">
              <strong className="text-[var(--vl-ink-primary)]">M3-pool:</strong>{" "}
              <span className="font-mono">{formatStrategyTuple(response.m3_pool_profile)}</span>{" "}
              (S̄ = {formatPayoffValue(response.m3_pool_cost, 2)})
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[var(--vl-ink-secondary)]">
            {effModel.explanation}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
