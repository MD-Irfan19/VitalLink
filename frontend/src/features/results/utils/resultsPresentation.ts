import type {
  ExperimentDetailResponse,
  ExperimentSummaryRecord,
  MechanismCode,
  PublishedBundle,
  RunManifest,
} from "@/api/types";

export const SUPPORTED_BUNDLE_SCHEMA_VERSION = "1.0.0";
export const SUPPORTED_MANIFEST_SCHEMA_VERSION = "1.0.0";

export type SummaryMetricKey =
  | "social_cost"
  | "demand_fulfillment_rate"
  | "unmet_demand"
  | "transport_cost"
  | "substitution_cost"
  | "retained_inventory"
  | "future_exposure"
  | "cooperation_efficiency";

export interface MetricDisplaySpec {
  key: SummaryMetricKey;
  label: string;
  shortLabel: string;
  unit: string;
  decimals: number;
  directionNote: string;
  sourceTable: "summary" | "poa_pos";
}

export const MECHANISM_ORDER: readonly MechanismCode[] = [
  "M0",
  "M1",
  "M2",
  "M3-pool",
  "M3-opt",
];

export const MECHANISM_LABELS: Readonly<Record<string, string>> = {
  M0: "M0 · Retain All",
  M1: "M1 · Open Access",
  M2: "M2 · Reciprocity",
  "M3-pool": "M3-pool · Centralized",
  "M3-opt": "M3-opt · Social Optimum",
};

export const COMPARISON_METRICS: readonly MetricDisplaySpec[] = [
  {
    key: "social_cost",
    label: "Expected Social Cost",
    shortLabel: "Social Cost",
    unit: "cost units",
    decimals: 2,
    directionNote: "Lower is better",
    sourceTable: "summary",
  },
  {
    key: "demand_fulfillment_rate",
    label: "Demand Fulfillment Rate",
    shortLabel: "Fulfillment (%)",
    unit: "%",
    decimals: 2,
    directionNote: "Higher is better",
    sourceTable: "summary",
  },
  {
    key: "unmet_demand",
    label: "Unmet Demand",
    shortLabel: "Unmet Units",
    unit: "units",
    decimals: 2,
    directionNote: "Lower is better",
    sourceTable: "summary",
  },
  {
    key: "transport_cost",
    label: "Transport Cost",
    shortLabel: "Transport Cost",
    unit: "cost units",
    decimals: 2,
    directionNote: "Lower transfer burden",
    sourceTable: "summary",
  },
  {
    key: "substitution_cost",
    label: "Substitution Cost",
    shortLabel: "Sub Cost",
    unit: "cost units",
    decimals: 2,
    directionNote: "Lower compatibility penalty",
    sourceTable: "summary",
  },
  {
    key: "retained_inventory",
    label: "Retained Inventory",
    shortLabel: "Retained Units",
    unit: "units",
    decimals: 2,
    directionNote: "End-of-period reserve buffer",
    sourceTable: "summary",
  },
  {
    key: "future_exposure",
    label: "Future Exposure",
    shortLabel: "Future Exposure",
    unit: "expected unmet",
    decimals: 2,
    directionNote: "Lower expected next-period risk",
    sourceTable: "summary",
  },
  {
    key: "cooperation_efficiency",
    label: "Cooperation Efficiency (CE)",
    shortLabel: "Cooperation Eff.",
    unit: "ratio",
    decimals: 4,
    directionNote: "1.0 achieves centralized social optimum",
    sourceTable: "poa_pos",
  },
];

export type BundleCompatibilityLevel = "compatible" | "minor_warning" | "incompatible";

export interface BundleCompatibilityReport {
  level: BundleCompatibilityLevel;
  publishedVersion: string | null;
  manifestVersion: string | null;
  supportedVersion: string;
  title: string;
  message: string;
  canRenderMetrics: boolean;
}

function parseSemver(raw: unknown): { major: number; minor: number; patch: number } | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(trimmed);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

/**
 * Validate manifest and published bundle schema versions against SUPPORTED_BUNDLE_SCHEMA_VERSION.
 * Rejects malformed or major-mismatched versions without crashing or silently guessing fields.
 */
export function assessBundleCompatibility(
  detail: Partial<Pick<ExperimentDetailResponse, "manifest" | "published">> | null | undefined,
): BundleCompatibilityReport {
  const pubVerRaw = detail?.published?.schema_version;
  const manVerRaw = detail?.manifest?.schema_version;
  const pubVer = typeof pubVerRaw === "string" ? pubVerRaw : null;
  const manVer = typeof manVerRaw === "string" ? manVerRaw : null;

  const expected = parseSemver(SUPPORTED_BUNDLE_SCHEMA_VERSION)!;
  const pubSemver = parseSemver(pubVer);
  const manSemver = parseSemver(manVer);

  if (!pubSemver || !manSemver) {
    return {
      level: "incompatible",
      publishedVersion: pubVer,
      manifestVersion: manVer,
      supportedVersion: SUPPORTED_BUNDLE_SCHEMA_VERSION,
      title: "Malformed or Missing Bundle Schema Version",
      message: `Expected semantic version "${SUPPORTED_BUNDLE_SCHEMA_VERSION}" on both manifest and published bundle, but found manifest="${manVer ?? "missing"}" and published="${pubVer ?? "missing"}". Unsupported metrics are suppressed.`,
      canRenderMetrics: false,
    };
  }

  if (pubSemver.major !== expected.major || manSemver.major !== expected.major) {
    return {
      level: "incompatible",
      publishedVersion: pubVer,
      manifestVersion: manVer,
      supportedVersion: SUPPORTED_BUNDLE_SCHEMA_VERSION,
      title: "Incompatible Published Bundle Version",
      message: `Selected bundle uses manifest schema "${manVer}" and published schema "${pubVer}", whereas this application supports major schema "${expected.major}.x" (built for ${SUPPORTED_BUNDLE_SCHEMA_VERSION}). Unknown fields are ignored and unverified result charts are withheld.`,
      canRenderMetrics: false,
    };
  }

  if (pubSemver.minor > expected.minor || manSemver.minor > expected.minor) {
    return {
      level: "minor_warning",
      publishedVersion: pubVer,
      manifestVersion: manVer,
      supportedVersion: SUPPORTED_BUNDLE_SCHEMA_VERSION,
      title: "Newer Minor Bundle Version Detected",
      message: `Bundle schemas (${manVer} / ${pubVer}) are newer minor revisions than ${SUPPORTED_BUNDLE_SCHEMA_VERSION}. Verified common fields are shown; unrecognized fields are ignored.`,
      canRenderMetrics: true,
    };
  }

  return {
    level: "compatible",
    publishedVersion: pubVer,
    manifestVersion: manVer,
    supportedVersion: SUPPORTED_BUNDLE_SCHEMA_VERSION,
    title: "Schema Verified",
    message: `Manifest and published bundle match schema ${SUPPORTED_BUNDLE_SCHEMA_VERSION}.`,
    canRenderMetrics: true,
  };
}

export function asFiniteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

export function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

export function formatNumber(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Unavailable";
  if (Number.isInteger(value)) return value.toLocaleString("en-US");
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatPercent(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Unavailable";
  return `${formatNumber(value, decimals)}%`;
}

export interface PublishedSummaryRow {
  mechanism: string;
  metric: string;
  mean: number | null;
  std: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  n: number;
  ciStatus: string;
}

export interface MechanismComparisonDatum {
  mechanism: string;
  label: string;
  mean: number | null;
  std: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  /** Recharts ErrorBar expects [mean - ci_low, ci_high - mean] offsets from bar height. */
  errorOffsets: [number, number] | null;
  n: number;
  ciStatus: string;
  isAvailable: boolean;
  hasConfidenceInterval: boolean;
  isBenchmark: boolean;
}

export interface PublishedScenarioMetricRow {
  mechanism: string;
  scenarioId: string;
  dfr: number | null;
  dfrCiLow: number | null;
  dfrCiHigh: number | null;
  unmet: number | null;
  unmetCiLow: number | null;
  unmetCiHigh: number | null;
  tc: number | null;
  tcCiLow: number | null;
  tcCiHigh: number | null;
  sc: number | null;
  retained: number | null;
  futureExposure: number | null;
  socialCost: number | null;
  socialCostCiLow: number | null;
  socialCostCiHigh: number | null;
  n: number;
  ciStatus: string;
}

export interface PublishedPoaPosRow {
  mechanism: string;
  metricKind: string;
  poa: number | null;
  poaStd: number | null;
  poaCiLow: number | null;
  poaCiHigh: number | null;
  poaErrorOffsets: [number, number] | null;
  pos: number | null;
  posStd: number | null;
  posCiLow: number | null;
  posCiHigh: number | null;
  posErrorOffsets: [number, number] | null;
  absoluteGap: number | null;
  posGap: number | null;
  cooperationEfficiency: number | null;
  cooperationEfficiencyCiLow: number | null;
  cooperationEfficiencyCiHigh: number | null;
  nEquilibria: number | null;
  pureEquilibriumRate: number | null;
  n: number;
  nTotal: number;
  ciStatus: string;
}

export interface PublishedSweepRow {
  parameter: string;
  value: number;
  param2: string | null;
  value2: number | null;
  mechanism: string;
  metric: string;
  mean: number | null;
  std: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  n: number;
  ciStatus: string;
  crnDigest: string | null;
}

function buildRechartsOffsets(
  mean: number | null,
  ciLow: number | null,
  ciHigh: number | null,
  ciStatus: string,
  n: number,
): [number, number] | null {
  if (
    mean === null ||
    ciLow === null ||
    ciHigh === null ||
    ciStatus !== "estimated" ||
    n < 2 ||
    ciHigh < ciLow
  ) {
    return null;
  }
  return [Math.max(0, mean - ciLow), Math.max(0, ciHigh - mean)];
}

export function extractSummaryRows(published: PublishedBundle): PublishedSummaryRow[] {
  if (!Array.isArray(published.summary)) return [];
  const rows: PublishedSummaryRow[] = [];
  for (const raw of published.summary) {
    if (!raw || typeof raw !== "object") continue;
    const mechanism = asNonEmptyString(raw.mechanism);
    const metric = asNonEmptyString(raw.metric);
    if (!mechanism || !metric) continue;
    rows.push({
      mechanism,
      metric,
      mean: asFiniteNumber(raw.mean),
      std: asFiniteNumber(raw.std),
      ciLow: asFiniteNumber(raw.ci_low),
      ciHigh: asFiniteNumber(raw.ci_high),
      n: asFiniteNumber(raw.n) ?? 0,
      ciStatus: asNonEmptyString(raw.ci_status) ?? "unavailable",
    });
  }
  return rows;
}

export function extractScenarioMetricRows(
  published: PublishedBundle,
): PublishedScenarioMetricRow[] {
  if (!Array.isArray(published.metrics)) return [];
  const rows: PublishedScenarioMetricRow[] = [];
  for (const raw of published.metrics) {
    if (!raw || typeof raw !== "object") continue;
    const mechanism = asNonEmptyString(raw.mechanism);
    const scenarioId = asNonEmptyString(raw.scenario_id);
    if (!mechanism || !scenarioId) continue;
    rows.push({
      mechanism,
      scenarioId,
      dfr: asFiniteNumber(raw.dfr),
      dfrCiLow: asFiniteNumber(raw.dfr_ci_low),
      dfrCiHigh: asFiniteNumber(raw.dfr_ci_high),
      unmet: asFiniteNumber(raw.unmet),
      unmetCiLow: asFiniteNumber(raw.unmet_ci_low),
      unmetCiHigh: asFiniteNumber(raw.unmet_ci_high),
      tc: asFiniteNumber(raw.tc),
      tcCiLow: asFiniteNumber(raw.tc_ci_low),
      tcCiHigh: asFiniteNumber(raw.tc_ci_high),
      sc: asFiniteNumber(raw.sc),
      retained: asFiniteNumber(raw.retained),
      futureExposure: asFiniteNumber(raw.future_exposure),
      socialCost: asFiniteNumber(raw.social_cost),
      socialCostCiLow: asFiniteNumber(raw.social_cost_ci_low),
      socialCostCiHigh: asFiniteNumber(raw.social_cost_ci_high),
      n: asFiniteNumber(raw.n) ?? 0,
      ciStatus: asNonEmptyString(raw.ci_status) ?? "unavailable",
    });
  }
  return rows;
}

export function extractPoaPosRows(published: PublishedBundle): PublishedPoaPosRow[] {
  if (!Array.isArray(published.poa_pos)) return [];
  const rows: PublishedPoaPosRow[] = [];
  for (const raw of published.poa_pos) {
    if (!raw || typeof raw !== "object") continue;
    const mechanism = asNonEmptyString(raw.mechanism);
    if (!mechanism) continue;
    const n = asFiniteNumber(raw.n) ?? 0;
    const ciStatus = asNonEmptyString(raw.ci_status) ?? "unavailable";
    const poa = asFiniteNumber(raw.poa);
    const poaCiLow = asFiniteNumber(raw.poa_ci_low);
    const poaCiHigh = asFiniteNumber(raw.poa_ci_high);
    const pos = asFiniteNumber(raw.pos);
    const posCiLow = asFiniteNumber(raw.pos_ci_low);
    const posCiHigh = asFiniteNumber(raw.pos_ci_high);
    rows.push({
      mechanism,
      metricKind: asNonEmptyString(raw.metric_kind) ?? "unavailable",
      poa,
      poaStd: asFiniteNumber(raw.poa_std),
      poaCiLow,
      poaCiHigh,
      poaErrorOffsets: buildRechartsOffsets(poa, poaCiLow, poaCiHigh, ciStatus, n),
      pos,
      posStd: asFiniteNumber(raw.pos_std),
      posCiLow,
      posCiHigh,
      posErrorOffsets: buildRechartsOffsets(pos, posCiLow, posCiHigh, ciStatus, n),
      absoluteGap: asFiniteNumber(raw.absolute_gap),
      posGap: asFiniteNumber(raw.pos_gap),
      cooperationEfficiency: asFiniteNumber(raw.cooperation_efficiency),
      cooperationEfficiencyCiLow: asFiniteNumber(raw.cooperation_efficiency_ci_low),
      cooperationEfficiencyCiHigh: asFiniteNumber(raw.cooperation_efficiency_ci_high),
      nEquilibria: asFiniteNumber(raw.n_equilibria),
      pureEquilibriumRate: asFiniteNumber(raw.pure_equilibrium_rate),
      n,
      nTotal: asFiniteNumber(raw.n_total) ?? n,
      ciStatus,
    });
  }
  return rows;
}

export function extractSweepRows(published: PublishedBundle): PublishedSweepRow[] {
  if (!Array.isArray(published.sweeps)) return [];
  const rows: PublishedSweepRow[] = [];
  for (const raw of published.sweeps) {
    if (!raw || typeof raw !== "object") continue;
    const parameter = asNonEmptyString(raw.parameter);
    const value = asFiniteNumber(raw.value);
    const mechanism = asNonEmptyString(raw.mechanism);
    const metric = asNonEmptyString(raw.metric);
    if (!parameter || value === null || !mechanism || !metric) continue;
    rows.push({
      parameter,
      value,
      param2: asNonEmptyString(raw.param2),
      value2: asFiniteNumber(raw.value2),
      mechanism,
      metric,
      mean: asFiniteNumber(raw.mean),
      std: asFiniteNumber(raw.std),
      ciLow: asFiniteNumber(raw.ci_low),
      ciHigh: asFiniteNumber(raw.ci_high),
      n: asFiniteNumber(raw.n) ?? 0,
      ciStatus: asNonEmptyString(raw.ci_status) ?? "unavailable",
      crnDigest: asNonEmptyString(raw.crn_digest),
    });
  }
  return rows;
}

export function orderMechanisms(mechanisms: readonly string[]): string[] {
  const rank = new Map<string, number>();
  MECHANISM_ORDER.forEach((m, idx) => rank.set(m, idx));
  return [...mechanisms].sort((a, b) => {
    const ra = rank.get(a) ?? 99;
    const rb = rank.get(b) ?? 99;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
}

export function buildMechanismComparisonSeries(
  published: PublishedBundle,
  metricKey: SummaryMetricKey,
): MechanismComparisonDatum[] {
  const summaryRows = extractSummaryRows(published);
  const poaRows = extractPoaPosRows(published);

  const presentSet = new Set<string>(
    Array.isArray(published.mechanisms) ? published.mechanisms : [],
  );
  for (const r of summaryRows) presentSet.add(r.mechanism);
  for (const r of poaRows) presentSet.add(r.mechanism);

  const orderedMechs = orderMechanisms([...presentSet]);

  if (metricKey === "cooperation_efficiency") {
    const byMech = new Map<string, PublishedPoaPosRow>();
    for (const r of poaRows) byMech.set(r.mechanism, r);
    return orderedMechs.map((mech) => {
      const row = byMech.get(mech);
      const mean = row?.cooperationEfficiency ?? null;
      const ciLow = row?.cooperationEfficiencyCiLow ?? null;
      const ciHigh = row?.cooperationEfficiencyCiHigh ?? null;
      const n = row?.n ?? 0;
      const ciStatus = row?.ciStatus ?? "unavailable";
      const errorOffsets = buildRechartsOffsets(mean, ciLow, ciHigh, ciStatus, n);
      return {
        mechanism: mech,
        label: MECHANISM_LABELS[mech] ?? mech,
        mean,
        std: null,
        ciLow,
        ciHigh,
        errorOffsets,
        n,
        ciStatus: row ? ciStatus : "not_in_poa_pos_table",
        isAvailable: mean !== null,
        hasConfidenceInterval: errorOffsets !== null,
        isBenchmark: mech === "M3-opt" || mech === "M3-pool",
      };
    });
  }

  const rowByMech = new Map<string, PublishedSummaryRow>();
  for (const r of summaryRows) {
    if (r.metric === metricKey) {
      rowByMech.set(r.mechanism, r);
    }
  }

  return orderedMechs.map((mech) => {
    const row = rowByMech.get(mech);
    const mean = row?.mean ?? null;
    const ciLow = row?.ciLow ?? null;
    const ciHigh = row?.ciHigh ?? null;
    const n = row?.n ?? 0;
    const ciStatus = row?.ciStatus ?? "unavailable";
    const errorOffsets = buildRechartsOffsets(mean, ciLow, ciHigh, ciStatus, n);
    return {
      mechanism: mech,
      label: MECHANISM_LABELS[mech] ?? mech,
      mean,
      std: row?.std ?? null,
      ciLow,
      ciHigh,
      errorOffsets,
      n,
      ciStatus,
      isAvailable: mean !== null,
      hasConfidenceInterval: errorOffsets !== null,
      isBenchmark: mech === "M3-opt" || mech === "M3-pool",
    };
  });
}

export interface SweepHeatmapAxisValue {
  key: string;
  label: string;
  numericValue?: number;
}

export interface SweepHeatmapCell {
  rowKey: string;
  colKey: string;
  rowLabel: string;
  colLabel: string;
  value: number | null;
  std: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  n: number;
  ciStatus: string;
  crnDigest: string | null;
  isAvailable: boolean;
}

export interface SweepHeatmapModel {
  mode: "2d_grid" | "1d_oat_vs_mechanism";
  rowAxisTitle: string;
  colAxisTitle: string;
  metric: string;
  rows: SweepHeatmapAxisValue[];
  cols: SweepHeatmapAxisValue[];
  cells: SweepHeatmapCell[][];
  minValue: number | null;
  maxValue: number | null;
  missingCount: number;
  totalCells: number;
}

const SWEEP_PARAMETER_LABELS: Readonly<Record<string, string>> = {
  reserve_scale: "Reserve Scale (M)",
  theta: "Future-Exposure Weight Split (θ)",
  transport_scale: "Transport Cost Scale (λ_t)",
  surge_scale: "Surge Demand Multiplier",
  eta_bar: "Expected Future Cost Weight (η̄)",
};

export function formatSweepParameterLabel(param: string): string {
  return SWEEP_PARAMETER_LABELS[param] ?? param;
}

/**
 * Build an exact SVG heatmap model from published sensitivity sweep rows.
 * Preserves source values verbatim and leaves absent combinations explicitly missing (null).
 */
export function buildSweepHeatmapModel(
  allSweeps: readonly PublishedSweepRow[],
  options: {
    mode: "2d_grid" | "1d_oat_vs_mechanism";
    parameter: string;
    param2?: string | null;
    mechanism?: string | null;
    metric: string;
    preferredMechanisms?: readonly string[];
  },
): SweepHeatmapModel | null {
  const { mode, parameter, param2, mechanism, metric, preferredMechanisms = [] } = options;

  if (mode === "2d_grid" && param2) {
    const filtered = allSweeps.filter(
      (r) =>
        r.parameter === parameter &&
        r.param2 === param2 &&
        r.value2 !== null &&
        r.metric === metric &&
        (!mechanism || r.mechanism === mechanism),
    );
    if (filtered.length === 0) return null;

    const rowNums = [...new Set(filtered.map((r) => r.value))].sort((a, b) => a - b);
    const colNums = [...new Set(filtered.map((r) => r.value2!))].sort((a, b) => a - b);
    const byPair = new Map<string, PublishedSweepRow>();
    for (const r of filtered) {
      byPair.set(`${r.value}|${r.value2}`, r);
    }

    const rows: SweepHeatmapAxisValue[] = rowNums.map((v) => ({
      key: String(v),
      label: formatNumber(v, 3),
      numericValue: v,
    }));
    const cols: SweepHeatmapAxisValue[] = colNums.map((v) => ({
      key: String(v),
      label: formatNumber(v, 3),
      numericValue: v,
    }));

    return finalizeHeatmapModel({
      mode,
      rowAxisTitle: formatSweepParameterLabel(parameter),
      colAxisTitle: formatSweepParameterLabel(param2),
      metric,
      rows,
      cols,
      lookup: (r, c) => byPair.get(`${r.key}|${c.key}`),
    });
  }

  // 1D OAT sweeps: map (parameter value × mechanism) directly without inventing cells.
  const filtered = allSweeps.filter(
    (r) => r.parameter === parameter && r.param2 === null && r.metric === metric,
  );
  if (filtered.length === 0) return null;

  const rowNums = [...new Set(filtered.map((r) => r.value))].sort((a, b) => a - b);
  const mechSet = new Set<string>(preferredMechanisms);
  for (const r of filtered) mechSet.add(r.mechanism);
  const orderedMechs = orderMechanisms([...mechSet]);

  const byPair = new Map<string, PublishedSweepRow>();
  for (const r of filtered) {
    byPair.set(`${r.value}|${r.mechanism}`, r);
  }

  const rows: SweepHeatmapAxisValue[] = rowNums.map((v) => ({
    key: String(v),
    label: formatNumber(v, 3),
    numericValue: v,
  }));
  const cols: SweepHeatmapAxisValue[] = orderedMechs.map((m) => ({
    key: m,
    label: m,
  }));

  return finalizeHeatmapModel({
    mode: "1d_oat_vs_mechanism",
    rowAxisTitle: formatSweepParameterLabel(parameter),
    colAxisTitle: "Access Mechanism",
    metric,
    rows,
    cols,
    lookup: (r, c) => byPair.get(`${r.key}|${c.key}`),
  });
}

function finalizeHeatmapModel(params: {
  mode: "2d_grid" | "1d_oat_vs_mechanism";
  rowAxisTitle: string;
  colAxisTitle: string;
  metric: string;
  rows: SweepHeatmapAxisValue[];
  cols: SweepHeatmapAxisValue[];
  lookup: (r: SweepHeatmapAxisValue, c: SweepHeatmapAxisValue) => PublishedSweepRow | undefined;
}): SweepHeatmapModel {
  let minVal: number | null = null;
  let maxVal: number | null = null;
  let missingCount = 0;

  const cells: SweepHeatmapCell[][] = params.rows.map((r) =>
    params.cols.map((c) => {
      const hit = params.lookup(r, c);
      const val = hit?.mean ?? null;
      if (val === null) {
        missingCount += 1;
      } else {
        minVal = minVal === null ? val : Math.min(minVal, val);
        maxVal = maxVal === null ? val : Math.max(maxVal, val);
      }
      return {
        rowKey: r.key,
        colKey: c.key,
        rowLabel: r.label,
        colLabel: c.label,
        value: val,
        std: hit?.std ?? null,
        ciLow: hit?.ciLow ?? null,
        ciHigh: hit?.ciHigh ?? null,
        n: hit?.n ?? 0,
        ciStatus: hit?.ciStatus ?? "missing_cell",
        crnDigest: hit?.crnDigest ?? null,
        isAvailable: val !== null,
      };
    }),
  );

  return {
    mode: params.mode,
    rowAxisTitle: params.rowAxisTitle,
    colAxisTitle: params.colAxisTitle,
    metric: params.metric,
    rows: params.rows,
    cols: params.cols,
    cells,
    minValue: minVal,
    maxValue: maxVal,
    missingCount,
    totalCells: params.rows.length * params.cols.length,
  };
}

export function extractConfiguredDiscountFactor(manifest: RunManifest): number | null {
  const expCfg = manifest.config?.experiment;
  if (!expCfg || typeof expCfg !== "object") return null;
  const raw = (expCfg as Record<string, unknown>).discount_factor;
  return asFiniteNumber(raw);
}

export function toSummaryFromDetail(detail: ExperimentDetailResponse): ExperimentSummaryRecord {
  const { manifest, published } = detail;
  return {
    run_id: manifest.run_id,
    schema_version: published.schema_version,
    experiments: manifest.experiments,
    mechanisms: manifest.mechanisms,
    config_hash: manifest.config_hash,
    master_seed: manifest.master_seed,
    monte_carlo_draws: manifest.monte_carlo_draws,
    n_hospitals: manifest.n_hospitals,
    n_scenarios: manifest.n_scenarios,
    execution_mode: manifest.execution_mode,
    completed_at: manifest.completed_at,
    runtime_seconds: manifest.runtime_seconds,
    core_version: published.core_version,
  };
}
