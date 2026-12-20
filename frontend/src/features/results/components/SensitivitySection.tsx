import { useEffect, useMemo, useState } from "react";
import { Flame } from "lucide-react";

import type { PublishedBundle } from "@/api/types";
import { SensitivityHeatmap } from "@/charts/SensitivityHeatmap";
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
  COMPARISON_METRICS,
  buildSweepHeatmapModel,
  extractSweepRows,
  formatSweepParameterLabel,
  orderMechanisms,
  type MetricDisplaySpec,
} from "../utils/resultsPresentation";

export interface SensitivitySectionProps {
  published: PublishedBundle;
}

const SWEEP_EXTRA_METRIC_SPECS: Readonly<Record<string, MetricDisplaySpec>> = {
  poa: {
    key: "social_cost",
    label: "Price of Anarchy (PoA)",
    shortLabel: "PoA",
    unit: "ratio",
    decimals: 4,
    directionNote: "Lower is better",
    sourceTable: "poa_pos",
  },
  pos: {
    key: "social_cost",
    label: "Price of Stability (PoS)",
    shortLabel: "PoS",
    unit: "ratio",
    decimals: 4,
    directionNote: "Lower is better",
    sourceTable: "poa_pos",
  },
};

function resolveSweepMetricSpec(metric: string): MetricDisplaySpec {
  const fromBase = COMPARISON_METRICS.find((m) => m.key === metric);
  if (fromBase) return fromBase;
  const fromExtra = SWEEP_EXTRA_METRIC_SPECS[metric];
  if (fromExtra) return fromExtra;
  return {
    key: "social_cost",
    label: metric,
    shortLabel: metric,
    unit: "value",
    decimals: 3,
    directionNote: "",
    sourceTable: "summary",
  };
}

export function SensitivitySection({ published }: SensitivitySectionProps) {
  const allSweeps = useMemo(() => extractSweepRows(published), [published]);

  const available1dParams = useMemo(() => {
    const params = new Set<string>();
    for (const r of allSweeps) {
      if (r.param2 === null) params.add(r.parameter);
    }
    return [...params].sort();
  }, [allSweeps]);

  const available2dPairs = useMemo(() => {
    const seen = new Map<string, { param1: string; param2: string }>();
    for (const r of allSweeps) {
      if (r.param2 !== null && r.value2 !== null) {
        const key = `${r.parameter}|${r.param2}`;
        if (!seen.has(key)) seen.set(key, { param1: r.parameter, param2: r.param2 });
      }
    }
    return [...seen.values()];
  }, [allSweeps]);

  const has2d = available2dPairs.length > 0;
  const has1d = available1dParams.length > 0;

  const [mode, setMode] = useState<"2d_grid" | "1d_oat_vs_mechanism">(() =>
    has2d ? "2d_grid" : "1d_oat_vs_mechanism",
  );
  const [selected1dParam, setSelected1dParam] = useState<string>(() => available1dParams[0] ?? "");
  const [selected2dPairKey, setSelected2dPairKey] = useState<string>(() =>
    available2dPairs[0] ? `${available2dPairs[0].param1}|${available2dPairs[0].param2}` : "",
  );
  const [selected2dMech, setSelected2dMech] = useState<string>("M1");
  const [selectedMetric, setSelectedMetric] = useState<string>("social_cost");

  useEffect(() => {
    if (has2d && !available2dPairs.some((p) => `${p.param1}|${p.param2}` === selected2dPairKey)) {
      const first = available2dPairs[0]!;
      setSelected2dPairKey(`${first.param1}|${first.param2}`);
    }
    if (has1d && !available1dParams.includes(selected1dParam)) {
      setSelected1dParam(available1dParams[0]!);
    }
    if (mode === "2d_grid" && !has2d && has1d) {
      setMode("1d_oat_vs_mechanism");
    } else if (mode === "1d_oat_vs_mechanism" && !has1d && has2d) {
      setMode("2d_grid");
    }
  }, [has1d, has2d, available1dParams, available2dPairs, selected1dParam, selected2dPairKey, mode]);

  const availableMetricsForSelection = useMemo(() => {
    const metrics = new Set<string>();
    if (mode === "2d_grid") {
      const [p1, p2] = selected2dPairKey.split("|");
      for (const r of allSweeps) {
        if (r.parameter === p1 && r.param2 === p2) metrics.add(r.metric);
      }
    } else {
      for (const r of allSweeps) {
        if (r.parameter === selected1dParam && r.param2 === null) metrics.add(r.metric);
      }
    }
    return [...metrics].sort();
  }, [allSweeps, mode, selected2dPairKey, selected1dParam]);

  const effectiveMetric = availableMetricsForSelection.includes(selectedMetric)
    ? selectedMetric
    : availableMetricsForSelection[0] ?? "social_cost";

  const available2dMechanisms = useMemo(() => {
    const [p1, p2] = selected2dPairKey.split("|");
    const mechs = new Set<string>();
    for (const r of allSweeps) {
      if (r.parameter === p1 && r.param2 === p2 && r.metric === effectiveMetric) {
        mechs.add(r.mechanism);
      }
    }
    return orderMechanisms([...mechs]);
  }, [allSweeps, selected2dPairKey, effectiveMetric]);

  const effective2dMech = available2dMechanisms.includes(selected2dMech)
    ? selected2dMech
    : available2dMechanisms[0] ?? "M1";

  const heatmapModel = useMemo(() => {
    if (mode === "2d_grid" && selected2dPairKey.includes("|")) {
      const [p1, p2] = selected2dPairKey.split("|");
      return buildSweepHeatmapModel(allSweeps, {
        mode: "2d_grid",
        parameter: p1!,
        param2: p2!,
        mechanism: effective2dMech,
        metric: effectiveMetric,
        preferredMechanisms: published.mechanisms,
      });
    }
    return buildSweepHeatmapModel(allSweeps, {
      mode: "1d_oat_vs_mechanism",
      parameter: selected1dParam,
      metric: effectiveMetric,
      preferredMechanisms: published.mechanisms,
    });
  }, [
    allSweeps,
    mode,
    selected2dPairKey,
    effective2dMech,
    effectiveMetric,
    selected1dParam,
    published.mechanisms,
  ]);

  const metricSpec = resolveSweepMetricSpec(effectiveMetric);

  return (
    <Card variant="default" data-testid="sensitivity-heatmap-card">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
              <span>E7 Sensitivity Sweep Heatmaps</span>
            </CardTitle>
            <CardDescription>
              CRN-coupled parameter sweeps from <code className="font-mono">sweeps.parquet</code>. Cells display exact published aggregate values without interpolation.
            </CardDescription>
          </div>
          <Badge variant="neutral" size="sm">
            {allSweeps.length} sweep records
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {allSweeps.length === 0 ? (
          <div
            data-testid="sensitivity-empty"
            className="rounded-[var(--vl-radius-sm)] border border-dashed border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-xs text-[var(--vl-ink-muted)]"
          >
            No E7 sensitivity sweep rows are included in this published bundle.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
              {has1d && has2d && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--vl-ink-primary)]">
                    Sweep Layout
                  </span>
                  <ToggleGroup
                    ariaLabel="Sensitivity sweep layout"
                    value={mode}
                    onValueChange={(next) => setMode(next)}
                    options={[
                      { value: "2d_grid" as const, label: "2D Grid" },
                      { value: "1d_oat_vs_mechanism" as const, label: "1D OAT × Mech" },
                    ]}
                    size="sm"
                  />
                </div>
              )}

              {mode === "2d_grid" && has2d ? (
                <>
                  <Select
                    label="2D Parameter Pair"
                    value={selected2dPairKey}
                    onChange={(e) => setSelected2dPairKey(e.target.value)}
                    options={available2dPairs.map((pair) => ({
                      value: `${pair.param1}|${pair.param2}`,
                      label: `${formatSweepParameterLabel(pair.param1)} × ${formatSweepParameterLabel(pair.param2)}`,
                    }))}
                    data-testid="sweep-2d-pair-select"
                  />
                  <Select
                    label="Mechanism"
                    value={effective2dMech}
                    onChange={(e) => setSelected2dMech(e.target.value)}
                    options={available2dMechanisms.map((m) => ({ value: m, label: m }))}
                    data-testid="sweep-2d-mechanism-select"
                  />
                </>
              ) : (
                <Select
                  label="One-at-a-Time Sweep Parameter"
                  value={selected1dParam}
                  onChange={(e) => setSelected1dParam(e.target.value)}
                  options={available1dParams.map((p) => ({
                    value: p,
                    label: formatSweepParameterLabel(p),
                  }))}
                  data-testid="sweep-parameter-select"
                />
              )}

              <Select
                label="Published Metric"
                value={effectiveMetric}
                onChange={(e) => setSelectedMetric(e.target.value)}
                options={availableMetricsForSelection.map((m) => ({
                  value: m,
                  label: resolveSweepMetricSpec(m).label,
                }))}
                data-testid="sweep-metric-select"
              />
            </div>

            {heatmapModel ? (
              <SensitivityHeatmap model={heatmapModel} metricSpec={metricSpec} />
            ) : (
              <div className="rounded-[var(--vl-radius-sm)] border border-dashed border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-xs text-[var(--vl-ink-muted)]">
                No cells match the selected sweep dimensions and metric.
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
