import {
  Bar,
  BarChart,
  CartesianGrid,
  ErrorBar,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatNumber, type PublishedPoaPosRow } from "@/features/results/utils/resultsPresentation";

export interface PoaPosChartProps {
  rows: readonly PublishedPoaPosRow[];
}

interface PoaChartDatum {
  mechanism: string;
  poa: number | null;
  poaCiLow: number | null;
  poaCiHigh: number | null;
  poaErrorOffsets: [number, number] | null;
  pos: number | null;
  posCiLow: number | null;
  posCiHigh: number | null;
  posErrorOffsets: [number, number] | null;
  ciStatus: string;
  metricKind: string;
  n: number;
  nTotal: number;
}

function PoaTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: PoaChartDatum }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-elevated)] px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-[var(--vl-ink-primary)]">
        {pt.mechanism} ({pt.metricKind})
      </p>
      <p className="mt-1 font-mono text-[var(--vl-ink-primary)]">
        PoA: {formatNumber(pt.poa, 4)}
        {pt.poaErrorOffsets && pt.poaCiLow !== null && pt.poaCiHigh !== null
          ? ` [${formatNumber(pt.poaCiLow, 4)}, ${formatNumber(pt.poaCiHigh, 4)}]`
          : ""}
      </p>
      <p className="font-mono text-[var(--vl-ink-primary)]">
        PoS: {formatNumber(pt.pos, 4)}
        {pt.posErrorOffsets && pt.posCiLow !== null && pt.posCiHigh !== null
          ? ` [${formatNumber(pt.posCiLow, 4)}, ${formatNumber(pt.posCiHigh, 4)}]`
          : ""}
      </p>
      <p className="mt-0.5 text-[var(--vl-ink-muted)]">
        Defined replicates: n={pt.n} / {pt.nTotal} ({pt.ciStatus})
      </p>
    </div>
  );
}

/**
 * Grouped Recharts bar comparison of published PoA and PoS across strategic mechanisms.
 */
export function PoaPosChart({ rows }: PoaPosChartProps) {
  const ratioRows: PoaChartDatum[] = rows.map((r) => ({
    mechanism: r.mechanism,
    poa: r.poa,
    poaCiLow: r.poaCiLow,
    poaCiHigh: r.poaCiHigh,
    poaErrorOffsets: r.poaErrorOffsets,
    pos: r.pos,
    posCiLow: r.posCiLow,
    posCiHigh: r.posCiHigh,
    posErrorOffsets: r.posErrorOffsets,
    ciStatus: r.ciStatus,
    metricKind: r.metricKind,
    n: r.n,
    nTotal: r.nTotal,
  }));

  const hasAnyRatio = ratioRows.some((r) => r.poa !== null || r.pos !== null);
  if (!hasAnyRatio) {
    return (
      <div
        data-testid="poa-chart-unavailable"
        className="flex h-56 items-center justify-center rounded-[var(--vl-radius-sm)] border border-dashed border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-4 text-center text-xs text-[var(--vl-ink-muted)]"
      >
        PoA/PoS ratios are unavailable or undefined for this run (for example zero social-optimum cost or absent pure Nash equilibria). See numeric gap diagnostics below.
      </div>
    );
  }

  const hasPoaCi = ratioRows.some((r) => r.poaErrorOffsets !== null);
  const hasPosCi = ratioRows.some((r) => r.posErrorOffsets !== null);

  return (
    <div className="h-[260px] w-full min-w-0" data-testid="poa-pos-chart">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 260 }}>
        <BarChart data={ratioRows} margin={{ top: 18, right: 20, left: 10, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--vl-divider)" vertical={false} />
          <XAxis
            dataKey="mechanism"
            tick={{ fill: "var(--vl-ink-secondary)", fontSize: 12 }}
            axisLine={{ stroke: "var(--vl-border-strong)" }}
          />
          <YAxis
            domain={[0, "auto"]}
            tick={{ fill: "var(--vl-ink-secondary)", fontSize: 11 }}
            axisLine={{ stroke: "var(--vl-border-strong)" }}
            width={56}
            tickFormatter={(v: number) => formatNumber(v, 2)}
          />
          <ReferenceLine
            y={1}
            stroke="var(--vl-success-fg)"
            strokeDasharray="4 4"
            label={{
              value: "Optimum (1.0)",
              position: "insideTopRight",
              fill: "var(--vl-success-fg)",
              fontSize: 11,
            }}
          />
          <RechartsTooltip
            cursor={{ fill: "var(--vl-bg-subtle)", opacity: 0.55 }}
            content={<PoaTooltipContent />}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="poa"
            name="Price of Anarchy (PoA)"
            fill="var(--vl-brand-crimson)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            maxBarSize={48}
          >
            {hasPoaCi && (
              <ErrorBar dataKey="poaErrorOffsets" width={5} strokeWidth={2} stroke="var(--vl-ink-primary)" />
            )}
          </Bar>
          <Bar
            dataKey="pos"
            name="Price of Stability (PoS)"
            fill="var(--vl-ink-secondary)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            maxBarSize={48}
          >
            {hasPosCi && (
              <ErrorBar dataKey="posErrorOffsets" width={5} strokeWidth={2} stroke="var(--vl-ink-primary)" />
            )}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
