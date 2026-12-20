import { ArrowRight, CheckCircle2, Compass } from "lucide-react";

import type { GameSolveRequest } from "@/api/types";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Select } from "@/design/primitives";
import {
  formatPayoffValue,
  formatStrategyLevel,
  type EnrichedProfileRow,
} from "../utils/gamePresentation";

export interface SelectedProfileInspectorProps {
  selectedRow: EnrichedProfileRow | null;
  players: readonly string[];
  request: GameSolveRequest;
  selectedLabScenarioId: string;
  onChangeLabScenarioId: (scenarioId: string) => void;
  onOpenInScenarioLab: (row: EnrichedProfileRow, scenarioId: string) => void;
}

export function SelectedProfileInspector({
  selectedRow,
  players,
  request,
  selectedLabScenarioId,
  onChangeLabScenarioId,
  onOpenInScenarioLab,
}: SelectedProfileInspectorProps) {
  if (!selectedRow) {
    return (
      <Card variant="elevated" data-testid="selected-profile-inspector">
        <CardHeader>
          <CardTitle>Selected Profile Inspector</CardTitle>
          <CardDescription>
            Click any row in the 27-profile table or any cell in the 3×3 payoff slice to inspect
            unilateral best responses and transfer that exact strategy tuple into Scenario Lab.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const scenarioOptions = request.scenarios.map((s) => ({
    value: s.id,
    label: `${s.name || s.id} (P=${s.probability})`,
  }));

  return (
    <Card variant="elevated" className="min-w-0" data-testid="selected-profile-inspector">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
              <span>
                Selected Profile:{" "}
                <span className="font-mono">{selectedRow.tupleLabel}</span>
              </span>
            </CardTitle>
            {selectedRow.isStrictEquilibrium && (
              <Badge variant="accent" size="sm">
                Strict Nash Equilibrium
              </Badge>
            )}
            {selectedRow.isWeakEquilibrium && (
              <Badge variant="accent" size="sm">
                Weak Nash Equilibrium
              </Badge>
            )}
            {!selectedRow.isNashEquilibrium && selectedRow.isEpsilonFallback && (
              <Badge variant="warning" size="sm">
                Min-Regret Fallback (Not a Nash Equilibrium)
              </Badge>
            )}
            {!selectedRow.isNashEquilibrium && !selectedRow.isEpsilonFallback && (
              <Badge variant="neutral" size="sm">
                Non-Equilibrium Profile
              </Badge>
            )}
          </div>

          <Badge variant="neutral" size="sm">
            Expected Social Cost S̄ = {formatPayoffValue(selectedRow.expectedSocialCost, 2)}
          </Badge>
        </div>

        <CardDescription>
          Per-hospital expected utility EU_i and best-response diagnostics, plus single-scenario
          clearing handoff into Scenario Lab.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {players.map((player, idx) => {
            const br = selectedRow.playerBestResponses[idx];
            const strategy = selectedRow.profile[idx] ?? 0;
            const payoff = selectedRow.payoffs[player];

            return (
              <div
                key={player}
                data-testid={`inspector-player-${player}`}
                className="flex flex-col gap-2 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-[var(--vl-ink-primary)]">
                    {player} · a={formatStrategyLevel(strategy)}
                  </span>
                  {br ? (
                    <Badge variant={br.isBestResponse ? "success" : "warning"} size="sm">
                      {br.isBestResponse ? "Best response" : "Can improve"}
                    </Badge>
                  ) : (
                    <Badge variant="neutral" size="sm">
                      Unavailable
                    </Badge>
                  )}
                </div>

                <p className="font-mono text-sm font-semibold text-[var(--vl-ink-primary)]">
                  EU({player}) = {formatPayoffValue(payoff, 2)}
                </p>

                {!br ? (
                  <p className="text-[var(--vl-ink-muted)]">
                    Best-response diagnostics unavailable for this profile.
                  </p>
                ) : br.profitableAlternatives.length > 0 ? (
                  <p className="text-[var(--vl-ink-secondary)]">
                    Profitable deviation:{" "}
                    <span className="font-mono font-semibold text-[var(--vl-brand-crimson-text)]">
                      {br.profitableAlternatives
                        .map(
                          (d) =>
                            `a=${formatStrategyLevel(d.strategy)} (EU=${formatPayoffValue(d.alternative_payoff, 2)}, +${formatPayoffValue(d.delta, 2)})`,
                        )
                        .join("; ")}
                    </span>
                  </p>
                ) : (
                  <p className="inline-flex items-center gap-1 text-[var(--vl-success-fg)]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {br.isStrictlyBestResponse
                        ? "Strictly beats all unilateral deviations."
                        : "Weak best response (ties or beats all unilateral deviations)."}
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 rounded-[var(--vl-radius-md)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] p-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            {request.scenarios.length > 1 ? (
              <Select
                label={`Scenario to inspect in Scenario Lab (single-scenario /api/clear vs |Ω|=${request.scenarios.length} game ensemble)`}
                value={selectedLabScenarioId}
                options={scenarioOptions}
                onChange={(e) => onChangeLabScenarioId(e.target.value)}
                data-testid="lab-handoff-scenario-select"
              />
            ) : (
              <p className="text-xs text-[var(--vl-ink-secondary)]">
                Transfers exact tuple{" "}
                <strong className="font-mono text-[var(--vl-ink-primary)]">
                  {selectedRow.tupleLabel}
                </strong>
                , mechanism <code className="font-mono">{request.mechanism}</code>, hospitals,
                weights, and scenario <code className="font-mono">{request.scenarios[0]?.id}</code>{" "}
                directly into Scenario Lab.
              </p>
            )}
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            onClick={() => onOpenInScenarioLab(selectedRow, selectedLabScenarioId)}
            data-testid="open-in-scenario-lab-btn"
          >
            Open in Scenario Lab
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
