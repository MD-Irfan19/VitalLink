import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Grid3x3,
} from "lucide-react";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  ToggleGroup,
} from "@/design/primitives";
import {
  buildPayoffSliceGrid,
  formatPayoffValue,
  formatStrategyLevel,
  normalizeNumericKey,
  type EnrichedProfileRow,
} from "../utils/gamePresentation";

export interface PayoffSliceExplorerProps {
  rows: readonly EnrichedProfileRow[];
  players: readonly string[];
  sharingLevels: readonly number[];
  rowHospitalIdx: number;
  colHospitalIdx: number;
  fixedStrategy: number;
  selectedProfileKey: string | null;
  onChangeAxes: (nextRowIdx: number, nextColIdx: number) => void;
  onChangeFixedStrategy: (level: number) => void;
  onSelectProfile: (row: EnrichedProfileRow) => void;
}

export function PayoffSliceExplorer({
  rows,
  players,
  sharingLevels,
  rowHospitalIdx,
  colHospitalIdx,
  fixedStrategy,
  selectedProfileKey,
  onChangeAxes,
  onChangeFixedStrategy,
  onSelectProfile,
}: PayoffSliceExplorerProps) {
  const slice = buildPayoffSliceGrid(
    rows,
    players,
    sharingLevels,
    rowHospitalIdx,
    colHospitalIdx,
    fixedStrategy,
  );

  if (!slice) {
    return (
      <Card variant="default" data-testid="payoff-slice-card">
        <CardHeader>
          <CardTitle>3×3 Payoff-Slice Explorer</CardTitle>
          <CardDescription>
            Requires a 3-hospital strategic game ({players.length} hospitals loaded).
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const hospitalOptions = players.map((id, idx) => ({
    value: String(idx),
    label: id,
  }));

  const strategyOptions = slice.sharingLevels.map((lv) => ({
    value: lv,
    label: formatStrategyLevel(lv),
  }));

  const handleRowChange = (nextIdx: number) => {
    if (nextIdx === colHospitalIdx) {
      onChangeAxes(nextIdx, rowHospitalIdx);
    } else {
      onChangeAxes(nextIdx, colHospitalIdx);
    }
  };

  const handleColChange = (nextIdx: number) => {
    if (nextIdx === rowHospitalIdx) {
      onChangeAxes(colHospitalIdx, nextIdx);
    } else {
      onChangeAxes(rowHospitalIdx, nextIdx);
    }
  };

  return (
    <Card variant="default" className="min-w-0" data-testid="payoff-slice-card">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Grid3x3 className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
            <span>3×3 Payoff-Slice Explorer</span>
          </CardTitle>
          <Badge variant="neutral" size="sm" data-testid="slice-fixed-summary">
            Fixed: {slice.fixedHospitalId} = {formatStrategyLevel(slice.fixedStrategy)}
          </Badge>
        </div>
        <CardDescription>
          Fix one hospital&apos;s commitment and inspect the exact 3×3 sub-game slice from{" "}
          <code className="font-mono">payoff_table</code>. Arrows show strict unilateral payoff
          improvements along each slice axis.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <Select
            label="Row hospital (varies vertically)"
            value={String(rowHospitalIdx)}
            options={hospitalOptions}
            onChange={(e) => handleRowChange(Number(e.target.value))}
            data-testid="slice-row-hospital-select"
          />

          <Select
            label="Column hospital (varies horizontally)"
            value={String(colHospitalIdx)}
            options={hospitalOptions}
            onChange={(e) => handleColChange(Number(e.target.value))}
            data-testid="slice-col-hospital-select"
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-[0.01em] text-[var(--vl-ink-primary)]">
              Fixed hospital (auto-assigned)
            </span>
            <div className="flex h-9 items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-3 font-mono text-sm font-semibold text-[var(--vl-ink-primary)]">
              {slice.fixedHospitalId}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-[0.01em] text-[var(--vl-ink-primary)]">
              Fixed commitment ({slice.fixedHospitalId})
            </span>
            <ToggleGroup
              ariaLabel={`Fixed commitment for ${slice.fixedHospitalId}`}
              options={strategyOptions}
              value={slice.fixedStrategy}
              onValueChange={onChangeFixedStrategy}
              size="sm"
              className="w-full justify-between"
            />
          </div>
        </div>

        {/* 3x3 slice table */}
        <div className="relative overflow-x-auto rounded-[var(--vl-radius-md)] border border-[var(--vl-border)]">
          <table
            data-testid="payoff-slice-grid"
            className="w-full min-w-[34rem] border-collapse text-xs"
          >
            <caption className="sr-only">
              3 by 3 payoff slice for {slice.rowHospitalId} vs {slice.colHospitalId} with{" "}
              {slice.fixedHospitalId} fixed at {formatStrategyLevel(slice.fixedStrategy)}
            </caption>
            <thead>
              <tr className="border-b border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]">
                <th scope="col" className="px-3 py-2 text-left font-semibold text-[var(--vl-ink-secondary)]">
                  {slice.rowHospitalId} ↓ \ {slice.colHospitalId} →
                </th>
                {slice.sharingLevels.map((colLv) => (
                  <th
                    key={colLv}
                    scope="col"
                    className="px-3 py-2 text-center font-mono font-semibold text-[var(--vl-ink-primary)]"
                  >
                    {slice.colHospitalId} = {formatStrategyLevel(colLv)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slice.cells.map((cellRow, rIdx) => {
                const rowLv = slice.sharingLevels[rIdx] ?? 0;
                return (
                  <tr
                    key={rowLv}
                    className="border-b border-[var(--vl-divider)] last:border-b-0"
                  >
                    <th
                      scope="row"
                      className="border-r border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/50 px-3 py-2 text-left font-mono font-semibold text-[var(--vl-ink-primary)] whitespace-nowrap"
                    >
                      {slice.rowHospitalId} = {formatStrategyLevel(rowLv)}
                    </th>

                    {cellRow.map((cell) => {
                      const matched = cell.row;
                      if (!matched) {
                        return (
                          <td key={`${rowLv}-${cell.colStrategy}`} className="p-2 text-center text-[var(--vl-ink-muted)]">
                            —
                          </td>
                        );
                      }

                      const rowKey = normalizeNumericKey(matched.profile);
                      const isSelected = selectedProfileKey === rowKey;

                      return (
                        <td key={rowKey} className="p-1.5 align-stretch">
                          <button
                            type="button"
                            onClick={() => onSelectProfile(matched)}
                            data-testid={`slice-cell-${rowKey}`}
                            aria-pressed={isSelected}
                            className={`flex h-full w-full cursor-pointer flex-col justify-between gap-1.5 rounded-[var(--vl-radius-sm)] border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] ${
                              isSelected
                                ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-accent)] ring-2 ring-[var(--vl-brand-crimson)]"
                                : matched.isNashEquilibrium
                                  ? "border-[var(--vl-brand-crimson)]/45 bg-[var(--vl-bg-accent-subtle)] hover:border-[var(--vl-brand-crimson)]"
                                  : "border-[var(--vl-border)] bg-[var(--vl-bg-surface)] hover:border-[var(--vl-border-strong)]"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-mono text-[11px] font-semibold text-[var(--vl-ink-primary)]">
                                {matched.tupleLabel}
                              </span>
                              <div className="flex items-center gap-1">
                                {matched.isStrictEquilibrium && (
                                  <Badge variant="accent" size="sm">
                                    Strict NE
                                  </Badge>
                                )}
                                {matched.isWeakEquilibrium && (
                                  <Badge variant="accent" size="sm">
                                    Weak NE
                                  </Badge>
                                )}
                                {matched.isEpsilonFallback && !matched.isNashEquilibrium && (
                                  <Badge variant="warning" size="sm">
                                    Fallback
                                  </Badge>
                                )}
                                {matched.isSocialOptimum && (
                                  <Badge variant="success" size="sm">
                                    SO
                                  </Badge>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-[10.5px] tabular-nums">
                              {players.map((p) => (
                                <div key={p} className="whitespace-nowrap">
                                  <span className="text-[var(--vl-ink-muted)]">{p}:</span>{" "}
                                  <span className="font-semibold text-[var(--vl-ink-primary)]">
                                    {formatPayoffValue(matched.payoffs[p], 1)}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <div className="flex items-center justify-between gap-1 border-t border-[var(--vl-divider)] pt-1 font-mono text-[11px]">
                              <span className="text-[var(--vl-ink-secondary)]">
                                S̄={formatPayoffValue(matched.expectedSocialCost, 1)}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[var(--vl-brand-crimson-text)]">
                                {cell.rowPlayerHasImprovementUp && (
                                  <ArrowUp className="h-3 w-3" aria-label={`${slice.rowHospitalId} improves upward`} />
                                )}
                                {cell.rowPlayerHasImprovementDown && (
                                  <ArrowDown className="h-3 w-3" aria-label={`${slice.rowHospitalId} improves downward`} />
                                )}
                                {cell.colPlayerHasImprovementLeft && (
                                  <ArrowLeft className="h-3 w-3" aria-label={`${slice.colHospitalId} improves left`} />
                                )}
                                {cell.colPlayerHasImprovementRight && (
                                  <ArrowRight className="h-3 w-3" aria-label={`${slice.colHospitalId} improves right`} />
                                )}
                                {!cell.rowPlayerHasImprovementUp &&
                                  !cell.rowPlayerHasImprovementDown &&
                                  !cell.colPlayerHasImprovementLeft &&
                                  !cell.colPlayerHasImprovementRight &&
                                  matched.isNashEquilibrium && (
                                    <span className="text-[10px] text-[var(--vl-success-fg)]">NE</span>
                                  )}
                              </span>
                            </div>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-[var(--vl-ink-secondary)]">
          <strong>Slice legend:</strong>{" "}
          {slice.hasBestResponses ? (
            <>
              ↑/↓ indicate backend-reported profitable deviations along{" "}
              <code className="font-mono">{slice.rowHospitalId}</code>; ←/→ indicate profitable
              deviations along <code className="font-mono">{slice.colHospitalId}</code>.
            </>
          ) : (
            <>Best-response deviation arrows unavailable for this response.</>
          )}{" "}
          <code className="font-mono">SO</code> marks the <code className="font-mono">M3-opt</code>{" "}
          social optimum profile.
        </p>
      </CardContent>
    </Card>
  );
}
