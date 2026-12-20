import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ErrorBar,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  formatNumber,
  type MechanismComparisonDatum,
  type MetricDisplaySpec,
} from "@/features/results/utils/resultsPresentation";

export interface MechanismComparisonChartProps {
  data: readonly MechanismComparisonDatum[];
  metricSpec: MetricDisplaySpec;
}

interface ChartPoint {
  mechanism: string;
  label: string;
  mean: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  errorOffsets: [number, number] | null;
  ciStatus: string;
  n: number;
  isBenchmark: boolean;
}

function ComparisonTooltipContent({
  active,
  payload,
  metricSpec,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartPoint }>;
  metricSpec: MetricDisplaySpec;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-elevated)] px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-[var(--vl-ink-primary)]">{pt.label}</p>
      <p className="mt-1 font-mono text-[var(--vl-ink-primary)]">
        Mean: {formatNumber(pt.mean, metricSpec.decimals)}{" "}
        <span className="text-[var(--vl-ink-muted)]">{metricSpec.unit}</span>
      </p>
      {pt.errorOffsets && pt.ciLow !== null && pt.ciHigh !== null ? (
        <p className="mt-0.5 font-mono text-[var(--vl-ink-secondary)]">
          95% CI: [{formatNumber(pt.ciLow, metricSpec.decimals)},{" "}
          {formatNumber(pt.ciHigh, metricSpec.decimals)}] (n={pt.n})
        </p>
      ) : (
        <p className="mt-0.5 text-[var(--vl-ink-muted)]">
          95% CI: Unavailable ({pt.ciStatus}, n={pt.n})
        </p>
      )}
    </div>
  );
}

/**
 * Reusable Recharts mechanism comparison chart with native asymmetric ErrorBar CI rendering.
 * Never invents confidence intervals when ciLow/ciHigh are null (e.g. n < 2).
 */
export function MechanismComparisonChart({
  data,
  metricSpec,
}: MechanismComparisonChartProps) {
  const chartData: ChartPoint[] = data.map((d) => ({
    mechanism: d.mechanism,
    label: d.label,
    mean: d.mean,
    ciLow: d.ciLow,
    ciHigh: d.ciHigh,
    errorOffsets: d.errorOffsets,
    ciStatus: d.ciStatus,
    n: d.n,
    isBenchmark: d.isBenchmark,
  }));

  const hasAnyCi = chartData.some((d) => d.errorOffsets !== null);
  const hasAnyData = chartData.some((d) => d.mean !== null);

  if (!hasAnyData) {
    return (
      <div
        data-testid="mechanism-chart-empty"
        className="flex h-64 items-center justify-center rounded-[var(--vl-radius-sm)] border border-dashed border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-4 text-xs text-[var(--vl-ink-muted)]"
      >
        No published {metricSpec.label} observations are available in this run.
      </div>
    );
  }

  return (
    <div className="space-y-2" data-testid="mechanism-comparison-chart">
      <div className="h-[300px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 300 }}>
          <BarChart data={chartData} margin={{ top: 18, right: 20, left: 10, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--vl-divider)" vertical={false} />
            <XAxis
              dataKey="mechanism"
              tick={{ fill: "var(--vl-ink-secondary)", fontSize: 12 }}
              axisLine={{ stroke: "var(--vl-border-strong)" }}
              tickLine={{ stroke: "var(--vl-border)" }}
            />
            <YAxis
              tick={{ fill: "var(--vl-ink-secondary)", fontSize: 11 }}
              axisLine={{ stroke: "var(--vl-border-strong)" }}
              tickLine={{ stroke: "var(--vl-border)" }}
              width={72}
              tickFormatter={(val: number) => formatNumber(val, 1)}
            />
            <RechartsTooltip
              cursor={{ fill: "var(--vl-bg-subtle)", opacity: 0.55 }}
              content={<ComparisonTooltipContent metricSpec={metricSpec} />}
            />
            <Bar
              dataKey="mean"
              name={metricSpec.label}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
              maxBarSize={56}
            >
              {chartData.map((entry) => {
                const fill =
                  entry.mean === null
                    ? "var(--vl-neutral-bg)"
                    : entry.mechanism === "M3-opt"
                      ? "var(--vl-brand-crimson)"
                      : entry.mechanism === "M3-pool"
                        ? "var(--vl-brand-deep)"
                        : entry.mechanism === "M0"
                          ? "var(--vl-ink-muted)"
                          : "var(--vl-ink-secondary)";
                return <Cell key={entry.mechanism} fill={fill} />;
              })}
              {hasAnyCi && (
                <ErrorBar
                  dataKey="errorOffsets"
                  width={6}
                  strokeWidth={2}
                  stroke="var(--vl-ink-primary)"
                />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-[11px] text-[var(--vl-ink-muted)]">
        {hasAnyCi
          ? "Error bars show published 95% confidence intervals ([ci_low, ci_high]) computed over Monte Carlo replicates."
          : "Confidence interval error bars omitted: sample count n < 2 (deterministic finite Ω or single replicate)."}
      </p>
    </div>
  );
}
