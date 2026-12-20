import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";

import type { PublishedBundle } from "@/api/types";
import { MechanismComparisonChart } from "@/charts/MechanismComparisonChart";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/design/primitives";
import {
  COMPARISON_METRICS,
  buildMechanismComparisonSeries,
  extractScenarioMetricRows,
  formatNumber,
  formatPercent,
  type SummaryMetricKey,
} from "../utils/resultsPresentation";

export interface MechanismComparisonSectionProps {
  published: PublishedBundle;
}

export function MechanismComparisonSection({ published }: MechanismComparisonSectionProps) {
  const [selectedMetric, setSelectedMetric] = useState<SummaryMetricKey>("social_cost");

  const metricSpec = useMemo(
    () => COMPARISON_METRICS.find((m) => m.key === selectedMetric) ?? COMPARISON_METRICS[0]!,
    [selectedMetric],
  );

  const series = useMemo(
    () => buildMechanismComparisonSeries(published, selectedMetric),
    [published, selectedMetric],
  );

  const scenarioRows = useMemo(() => extractScenarioMetricRows(published), [published]);

  return (
    <div className="space-y-5">
      <Card variant="default" data-testid="mechanism-comparison-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
                <span>Access Mechanism Comparison</span>
              </CardTitle>
              <CardDescription>
                Published aggregate metrics from <code className="font-mono">{metricSpec.sourceTable}.parquet</code> across mechanisms represented in this bundle ({metricSpec.directionNote}).
              </CardDescription>
            </div>

            <div className="w-full sm:w-72">
              <Select
                label="Published Metric"
                value={selectedMetric}
                onChange={(e) => setSelectedMetric(e.target.value as SummaryMetricKey)}
                options={COMPARISON_METRICS.map((m) => ({
                  value: m.key,
                  label: `${m.label} (${m.unit})`,
                }))}
                data-testid="mechanism-metric-select"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <MechanismComparisonChart data={series} metricSpec={metricSpec} />

          <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
            <Table data-testid="mechanism-comparison-table">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Mechanism</TableHeaderCell>
                  <TableHeaderCell align="right">Mean ({metricSpec.unit})</TableHeaderCell>
                  <TableHeaderCell align="right">95% Confidence Interval</TableHeaderCell>
                  <TableHeaderCell align="right">Sample Std (s)</TableHeaderCell>
                  <TableHeaderCell align="right">Sample Count (n)</TableHeaderCell>
                  <TableHeaderCell>CI Status</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {series.map((row) => (
                  <TableRow
                    key={row.mechanism}
                    data-testid={`mech-row-${row.mechanism}`}
                    className={
                      row.mechanism === "M3-opt"
                        ? "bg-[var(--vl-bg-accent-subtle)]"
                        : undefined
                    }
                  >
                    <TableCell className="font-mono text-xs font-semibold">
                      {row.label}
                    </TableCell>
                    <TableCell align="right" className="font-mono text-xs font-semibold tabular-nums">
                      {row.isAvailable ? formatNumber(row.mean, metricSpec.decimals) : "Unavailable"}
                    </TableCell>
                    <TableCell align="right" className="font-mono text-xs tabular-nums">
                      {row.hasConfidenceInterval && row.ciLow !== null && row.ciHigh !== null
                        ? `[${formatNumber(row.ciLow, metricSpec.decimals)}, ${formatNumber(row.ciHigh, metricSpec.decimals)}]`
                        : "Unavailable"}
                    </TableCell>
                    <TableCell align="right" className="font-mono text-xs tabular-nums">
                      {row.std !== null ? formatNumber(row.std, metricSpec.decimals) : "Unavailable"}
                    </TableCell>
                    <TableCell align="right" className="font-mono text-xs tabular-nums">
                      {row.n}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={row.hasConfidenceInterval ? "success" : "neutral"}
                        size="sm"
                      >
                        {row.ciStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {scenarioRows.length > 0 && (
        <Card variant="default" data-testid="scenario-metrics-breakdown-card">
          <CardHeader>
            <CardTitle>Per-Scenario Published Breakdown</CardTitle>
            <CardDescription>
              Published <code className="font-mono">metrics.parquet</code> point-estimate means across
              the {published.n_scenarios} configured scenarios.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Scenario</TableHeaderCell>
                    <TableHeaderCell>Mechanism</TableHeaderCell>
                    <TableHeaderCell align="right">DFR (%)</TableHeaderCell>
                    <TableHeaderCell align="right">Unmet</TableHeaderCell>
                    <TableHeaderCell align="right">Transport</TableHeaderCell>
                    <TableHeaderCell align="right">Sub Cost</TableHeaderCell>
                    <TableHeaderCell align="right">Retained</TableHeaderCell>
                    <TableHeaderCell align="right">Future Exp.</TableHeaderCell>
                    <TableHeaderCell align="right">Social Cost</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {scenarioRows.map((row) => (
                    <TableRow key={`${row.scenarioId}-${row.mechanism}`}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {row.scenarioId}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{row.mechanism}</TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {formatPercent(row.dfr, 2)}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {formatNumber(row.unmet, 2)}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {formatNumber(row.tc, 2)}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {formatNumber(row.sc, 2)}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {formatNumber(row.retained, 2)}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {formatNumber(row.futureExposure, 2)}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs font-semibold tabular-nums">
                        {formatNumber(row.socialCost, 2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
