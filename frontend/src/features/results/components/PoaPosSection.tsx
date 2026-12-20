import { Info, Scale } from "lucide-react";

import type { PublishedBundle } from "@/api/types";
import { PoaPosChart } from "@/charts/PoaPosChart";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tooltip,
} from "@/design/primitives";
import { extractPoaPosRows, formatNumber, orderMechanisms } from "../utils/resultsPresentation";

export interface PoaPosSectionProps {
  published: PublishedBundle;
}

export function PoaPosSection({ published }: PoaPosSectionProps) {
  const poaRows = extractPoaPosRows(published);
  const allMechanisms = orderMechanisms(published.mechanisms);
  const strategicSet = new Set(poaRows.map((r) => r.mechanism));
  const nonStrategicMechs = allMechanisms.filter((m) => !strategicSet.has(m));

  return (
    <div className="space-y-5">
      <Card variant="default" data-testid="poa-pos-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
                <span>Price of Anarchy (PoA) & Price of Stability (PoS)</span>
              </CardTitle>
              <CardDescription>
                Published equilibrium efficiency metrics from <code className="font-mono">poa_pos.parquet</code>{" "}
                comparing decentralized strategic Nash outcomes against centralized{" "}
                <code className="font-mono">M3-opt</code>.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--vl-ink-primary)]">
                <span>Price of Anarchy (PoA)</span>
                <Tooltip content="Worst pure-strategy Nash equilibrium expected social cost divided by the M3-opt social optimum cost. PoA = 1.0 implies the worst equilibrium matches optimal social cost.">
                  <button type="button" className="cursor-help text-[var(--vl-ink-muted)]" aria-label="Explain PoA">
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
              <p className="mt-1 text-[var(--vl-ink-secondary)]">
                Measures worst-case efficiency loss among pure-strategy Nash equilibria relative to{" "}
                <code className="font-mono">M3-opt</code>. Undefined if no pure NE exists or optimum social cost is zero.
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--vl-ink-primary)]">
                <span>Price of Stability (PoS)</span>
                <Tooltip content="Best pure-strategy Nash equilibrium expected social cost divided by the M3-opt social optimum cost.">
                  <button type="button" className="cursor-help text-[var(--vl-ink-muted)]" aria-label="Explain PoS">
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
              <p className="mt-1 text-[var(--vl-ink-secondary)]">
                Measures best-case efficiency achievable at any pure-strategy Nash equilibrium relative to{" "}
                <code className="font-mono">M3-opt</code>.
              </p>
            </div>
          </div>

          {poaRows.length === 0 ? (
            <div
              data-testid="poa-pos-empty"
              className="rounded-[var(--vl-radius-sm)] border border-dashed border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-xs text-[var(--vl-ink-muted)]"
            >
              No strategic PoA/PoS rows are published in this experiment bundle (E4/E5 was not executed or no strategic mechanisms were selected).
            </div>
          ) : (
            <>
              <PoaPosChart rows={poaRows} />

              <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
                <Table data-testid="poa-pos-table">
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Mechanism</TableHeaderCell>
                      <TableHeaderCell>Metric Kind</TableHeaderCell>
                      <TableHeaderCell align="right">PoA (95% CI)</TableHeaderCell>
                      <TableHeaderCell align="right">PoS (95% CI)</TableHeaderCell>
                      <TableHeaderCell align="right">Cost Gap (PoA / PoS)</TableHeaderCell>
                      <TableHeaderCell align="right">Coop. Eff.</TableHeaderCell>
                      <TableHeaderCell align="right">Pure NE Rate</TableHeaderCell>
                      <TableHeaderCell>Defined / Total</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {poaRows.map((row) => (
                      <TableRow key={row.mechanism} data-testid={`poa-row-${row.mechanism}`}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {row.mechanism}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              row.metricKind === "ratio"
                                ? "success"
                                : row.metricKind.includes("fallback")
                                  ? "warning"
                                  : "neutral"
                            }
                            size="sm"
                          >
                            {row.metricKind}
                          </Badge>
                        </TableCell>
                        <TableCell align="right" className="font-mono text-xs tabular-nums">
                          {row.poa !== null ? (
                            <span>
                              <strong>{formatNumber(row.poa, 4)}</strong>
                              {row.poaErrorOffsets && row.poaCiLow !== null && row.poaCiHigh !== null
                                ? ` [${formatNumber(row.poaCiLow, 4)}, ${formatNumber(row.poaCiHigh, 4)}]`
                                : ""}
                            </span>
                          ) : (
                            <span className="text-[var(--vl-ink-muted)]">Unavailable</span>
                          )}
                        </TableCell>
                        <TableCell align="right" className="font-mono text-xs tabular-nums">
                          {row.pos !== null ? (
                            <span>
                              <strong>{formatNumber(row.pos, 4)}</strong>
                              {row.posErrorOffsets && row.posCiLow !== null && row.posCiHigh !== null
                                ? ` [${formatNumber(row.posCiLow, 4)}, ${formatNumber(row.posCiHigh, 4)}]`
                                : ""}
                            </span>
                          ) : (
                            <span className="text-[var(--vl-ink-muted)]">Unavailable</span>
                          )}
                        </TableCell>
                        <TableCell align="right" className="font-mono text-xs tabular-nums">
                          {formatNumber(row.absoluteGap, 2)} / {formatNumber(row.posGap, 2)}
                        </TableCell>
                        <TableCell align="right" className="font-mono text-xs tabular-nums">
                          {formatNumber(row.cooperationEfficiency, 4)}
                        </TableCell>
                        <TableCell align="right" className="font-mono text-xs tabular-nums">
                          {row.pureEquilibriumRate !== null
                            ? `${formatNumber(row.pureEquilibriumRate * 100, 1)}% (${formatNumber(row.nEquilibria, 1)} eq)`
                            : "Unavailable"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.n} / {row.nTotal} ({row.ciStatus})
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          {nonStrategicMechs.length > 0 && (
            <p className="text-xs text-[var(--vl-ink-muted)]">
              Not applicable to PoA/PoS: {nonStrategicMechs.join(", ")} (fixed retaining or centralized planning benchmarks have no strategic Nash equilibria).
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
