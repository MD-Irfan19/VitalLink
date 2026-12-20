import type {
  ClearRequest,
  EfficiencyGapRecord,
  EquilibriumRecord,
  GameSolveRequest,
  GameSolveResponse,
  ProfileDeviationAlternativeRecord,
  ProfilePlayerBestResponseRecord,
  SharingLevel,
} from "@/api/types";

export type ProfileFilterMode = "all" | "nash" | "strict" | "weak" | "non_eq";
export type ProfileSortKey =
  | "profile"
  | "social_cost"
  | "eq_status"
  | "player_0"
  | "player_1"
  | "player_2";
export type SortDirection = "asc" | "desc";

export interface PlayerBestResponseInfo {
  hospital: string;
  currentStrategy: number;
  currentPayoff: number;
  isBestResponse: boolean;
  isStrictlyBestResponse: boolean;
  hasProfitableDeviation: boolean;
  hasPayoffEquivalentAlternative: boolean;
  regret: number;
  alternatives: readonly ProfileDeviationAlternativeRecord[];
  profitableAlternatives: readonly ProfileDeviationAlternativeRecord[];
  equivalentAlternatives: readonly ProfileDeviationAlternativeRecord[];
}

export interface EnrichedProfileRow {
  profile: number[];
  profileKey: string;
  tupleLabel: string;
  payoffs: Record<string, number>;
  expectedSocialCost: number;
  isNashEquilibrium: boolean;
  isStrictEquilibrium: boolean;
  isWeakEquilibrium: boolean;
  isEpsilonFallback: boolean;
  isSocialOptimum: boolean;
  isFullPooling: boolean;
  playerBestResponses: ReadonlyArray<PlayerBestResponseInfo | null>;
  equilibriumRecord: EquilibriumRecord | null;
}

export function normalizeNumericKey(profile: readonly number[]): string {
  return profile.map((v) => String(Number(v))).join("|");
}

export function formatStrategyTuple(profile: readonly number[]): string {
  return `(${profile.map((v) => (v === 0.5 ? "0.5" : String(Number(v)))).join(", ")})`;
}

export function formatStrategyLevel(level: number): string {
  return level === 0.5 ? "0.5" : String(Number(level));
}

export function formatPayoffValue(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (Number.isInteger(value)) return value.toLocaleString("en-US");
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function profilesEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > 1e-9) return false;
  }
  return true;
}

export function validateGameSolveRequest(req: GameSolveRequest | null): string[] {
  if (!req) return ["Select or configure a valid scenario set before solving."];
  const errors: string[] = [];

  if (req.hospitals.length < 1 || req.hospitals.length > 3) {
    errors.push(`Live /api/game/solve supports 1 to 3 hospitals; received ${req.hospitals.length}.`);
  }
  if (req.scenarios.length < 1 || req.scenarios.length > 10) {
    errors.push(`Live /api/game/solve supports 1 to 10 scenarios; received ${req.scenarios.length}.`);
  }

  const probSum = req.scenarios.reduce((acc, s) => acc + s.probability, 0);
  if (Math.abs(probSum - 1.0) > 1e-6) {
    errors.push(`Scenario probabilities must sum to 1.0 (got ${probSum.toFixed(4)}).`);
  }
  return errors;
}

function mapBackendBestResponse(
  record: ProfilePlayerBestResponseRecord | undefined,
): PlayerBestResponseInfo | null {
  if (!record) return null;

  const profitableAlternatives = record.alternatives
    .filter((alt) => alt.is_profitable)
    .slice()
    .sort((a, b) => b.delta - a.delta);
  const equivalentAlternatives = record.alternatives.filter(
    (alt) => !alt.is_profitable && alt.is_payoff_equivalent,
  );

  return {
    hospital: record.hospital,
    currentStrategy: record.strategy,
    currentPayoff: record.payoff,
    isBestResponse: record.is_best_response,
    isStrictlyBestResponse: record.is_strict_best_response,
    hasProfitableDeviation: record.has_profitable_deviation,
    hasPayoffEquivalentAlternative: record.has_payoff_equivalent_alternative,
    regret: record.regret,
    alternatives: record.alternatives,
    profitableAlternatives,
    equivalentAlternatives,
  };
}

export function enrichProfileRows(response: GameSolveResponse): EnrichedProfileRow[] {
  const eqByKey = new Map<string, EquilibriumRecord>();
  for (const eq of response.equilibria) {
    eqByKey.set(normalizeNumericKey(eq.profile), eq);
  }

  const optKey = normalizeNumericKey(response.m3_opt_profile);
  const poolKey = normalizeNumericKey(response.m3_pool_profile);
  const fallbackKey =
    !response.efficiency.has_pure_equilibrium && response.efficiency.epsilon_fallback
      ? normalizeNumericKey(response.efficiency.epsilon_fallback.profile)
      : null;

  return response.payoff_table.map((record) => {
    const key = normalizeNumericKey(record.profile);
    const eqRecord = eqByKey.get(key) ?? null;
    const isNashEquilibrium = eqRecord !== null;
    const isStrictEquilibrium = Boolean(eqRecord?.strict);
    const isWeakEquilibrium = eqRecord !== null && !eqRecord.strict;

    const backendByHospital = new Map<string, ProfilePlayerBestResponseRecord>();
    for (const br of record.best_responses ?? []) {
      backendByHospital.set(br.hospital, br);
    }

    const playerBestResponses = response.players.map((player) =>
      mapBackendBestResponse(backendByHospital.get(player)),
    );

    return {
      profile: record.profile,
      profileKey: record.profile_key,
      tupleLabel: formatStrategyTuple(record.profile),
      payoffs: record.payoffs,
      expectedSocialCost: record.expected_social_cost,
      isNashEquilibrium,
      isStrictEquilibrium,
      isWeakEquilibrium,
      isEpsilonFallback: fallbackKey !== null && key === fallbackKey,
      isSocialOptimum: key === optKey,
      isFullPooling: key === poolKey,
      playerBestResponses,
      equilibriumRecord: eqRecord,
    };
  });
}

function equilibriumSortRank(row: EnrichedProfileRow): number {
  if (row.isStrictEquilibrium) return 0;
  if (row.isWeakEquilibrium) return 1;
  if (row.isEpsilonFallback) return 2;
  return 3;
}

function compareNumericTuples(a: readonly number[], b: readonly number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (Math.abs(diff) > 1e-9) return diff;
  }
  return 0;
}

export function filterAndSortProfiles(
  rows: readonly EnrichedProfileRow[],
  filter: ProfileFilterMode,
  sortKey: ProfileSortKey,
  sortDir: SortDirection,
  players: readonly string[],
): EnrichedProfileRow[] {
  const filtered = rows.filter((row) => {
    if (filter === "nash") return row.isNashEquilibrium;
    if (filter === "strict") return row.isStrictEquilibrium;
    if (filter === "weak") return row.isWeakEquilibrium;
    if (filter === "non_eq") return !row.isNashEquilibrium;
    return true;
  });

  const mult = sortDir === "asc" ? 1 : -1;
  return [...filtered].sort((a, b) => {
    let cmp = 0;
    if (sortKey === "social_cost") {
      cmp = a.expectedSocialCost - b.expectedSocialCost;
    } else if (sortKey === "eq_status") {
      cmp = equilibriumSortRank(a) - equilibriumSortRank(b);
    } else if (sortKey === "player_0" || sortKey === "player_1" || sortKey === "player_2") {
      const idx = sortKey === "player_0" ? 0 : sortKey === "player_1" ? 1 : 2;
      const pId = players[idx];
      const pa = pId ? (a.payoffs[pId] ?? 0) : 0;
      const pb = pId ? (b.payoffs[pId] ?? 0) : 0;
      cmp = pa - pb;
    } else {
      cmp = compareNumericTuples(a.profile, b.profile);
    }

    if (cmp !== 0) return cmp * mult;
    return compareNumericTuples(a.profile, b.profile);
  });
}

export interface SliceCellData {
  rowStrategy: number;
  colStrategy: number;
  row: EnrichedProfileRow | null;
  rowPlayerHasImprovementUp: boolean;
  rowPlayerHasImprovementDown: boolean;
  colPlayerHasImprovementLeft: boolean;
  colPlayerHasImprovementRight: boolean;
}

export interface PayoffSliceGrid {
  rowHospitalId: string;
  colHospitalId: string;
  fixedHospitalId: string;
  fixedStrategy: number;
  sharingLevels: readonly number[];
  hasBestResponses: boolean;
  cells: SliceCellData[][];
}

export function buildPayoffSliceGrid(
  rows: readonly EnrichedProfileRow[],
  players: readonly string[],
  sharingLevels: readonly number[],
  rowHospitalIdx: number,
  colHospitalIdx: number,
  fixedStrategy: number,
): PayoffSliceGrid | null {
  if (players.length !== 3) return null;
  const fixedHospitalIdx = [0, 1, 2].find(
    (idx) => idx !== rowHospitalIdx && idx !== colHospitalIdx,
  );
  if (fixedHospitalIdx === undefined) return null;

  const rowByKey = new Map<string, EnrichedProfileRow>();
  for (const row of rows) {
    rowByKey.set(normalizeNumericKey(row.profile), row);
  }

  let hasBestResponses = false;
  const levels = sharingLevels.length > 0 ? sharingLevels : [0, 0.5, 1];
  const cells: SliceCellData[][] = levels.map((rowStrat, rIdx) =>
    levels.map((colStrat, cIdx) => {
      const tuple = [0, 0, 0];
      tuple[rowHospitalIdx] = rowStrat;
      tuple[colHospitalIdx] = colStrat;
      tuple[fixedHospitalIdx] = fixedStrategy;
      const matched = rowByKey.get(normalizeNumericKey(tuple)) ?? null;

      let rowPlayerHasImprovementUp = false;
      let rowPlayerHasImprovementDown = false;
      let colPlayerHasImprovementLeft = false;
      let colPlayerHasImprovementRight = false;

      if (matched) {
        const rowBr = matched.playerBestResponses[rowHospitalIdx];
        if (rowBr) {
          hasBestResponses = true;
          for (const better of rowBr.profitableAlternatives) {
            const targetRowIdx = levels.findIndex((lv) => Number(lv) === Number(better.strategy));
            if (targetRowIdx >= 0 && targetRowIdx < rIdx) rowPlayerHasImprovementUp = true;
            if (targetRowIdx > rIdx) rowPlayerHasImprovementDown = true;
          }
        }
        const colBr = matched.playerBestResponses[colHospitalIdx];
        if (colBr) {
          hasBestResponses = true;
          for (const better of colBr.profitableAlternatives) {
            const targetColIdx = levels.findIndex((lv) => Number(lv) === Number(better.strategy));
            if (targetColIdx >= 0 && targetColIdx < cIdx) colPlayerHasImprovementLeft = true;
            if (targetColIdx > cIdx) colPlayerHasImprovementRight = true;
          }
        }
      }

      return {
        rowStrategy: rowStrat,
        colStrategy: colStrat,
        row: matched,
        rowPlayerHasImprovementUp,
        rowPlayerHasImprovementDown,
        colPlayerHasImprovementLeft,
        colPlayerHasImprovementRight,
      };
    }),
  );

  return {
    rowHospitalId: players[rowHospitalIdx] ?? "H1",
    colHospitalId: players[colHospitalIdx] ?? "H2",
    fixedHospitalId: players[fixedHospitalIdx] ?? "H3",
    fixedStrategy,
    sharingLevels: levels,
    hasBestResponses,
    cells,
  };
}

export interface EfficiencyDisplayModel {
  statusLabel: string;
  poaRatioDisplay: string;
  posRatioDisplay: string;
  poaDefined: boolean;
  posDefined: boolean;
  poaGapDisplay: string;
  posGapDisplay: string;
  explanation: string;
}

export function buildEfficiencyDisplayModel(eff: EfficiencyGapRecord): EfficiencyDisplayModel {
  if (!eff.has_pure_equilibrium) {
    const fallbackRatio =
      eff.fallback_ratio !== null && eff.fallback_ratio !== undefined
        ? formatPayoffValue(eff.fallback_ratio, 4)
        : "Undefined (zero optimum)";
    const fallbackGap =
      eff.fallback_gap !== null && eff.fallback_gap !== undefined
        ? formatPayoffValue(eff.fallback_gap, 2)
        : "—";
    return {
      statusLabel: "No pure Nash equilibrium (min-regret fallback)",
      poaRatioDisplay: "Undefined (no pure NE)",
      posRatioDisplay: "Undefined (no pure NE)",
      poaDefined: false,
      posDefined: false,
      poaGapDisplay: `Fallback ratio: ${fallbackRatio}`,
      posGapDisplay: `Fallback gap: ${fallbackGap}`,
      explanation:
        "No pure-strategy Nash equilibrium exists; PoA and PoS over pure NE are undefined. Showing the minimum-maximum regret profile as an epsilon-fallback benchmark only (not a Nash equilibrium).",
    };
  }

  if (eff.metric_kind === "absolute_gap" || eff.poa === null || eff.poa === undefined) {
    return {
      statusLabel: "Pure equilibrium exists · Zero social optimum cost",
      poaRatioDisplay: "Undefined (0 optimum)",
      posRatioDisplay: "Undefined (0 optimum)",
      poaDefined: false,
      posDefined: false,
      poaGapDisplay: `Worst NE gap: ${formatPayoffValue(eff.poa_gap, 2)}`,
      posGapDisplay: `Best NE gap: ${formatPayoffValue(eff.pos_gap, 2)}`,
      explanation:
        "Social optimum cost S(a^{SO}) = 0, so PoA/PoS ratios divide by zero and are omitted. Absolute social-cost gaps relative to the optimum are shown instead.",
    };
  }

  return {
    statusLabel: "Ratios defined over pure Nash equilibria",
    poaRatioDisplay: formatPayoffValue(eff.poa, 4),
    posRatioDisplay: formatPayoffValue(eff.pos, 4),
    poaDefined: true,
    posDefined: true,
    poaGapDisplay: `Cost gap: ${formatPayoffValue(eff.poa_gap, 2)}`,
    posGapDisplay: `Cost gap: ${formatPayoffValue(eff.pos_gap, 2)}`,
    explanation:
      "PoA divides the worst pure-NE expected social cost by the M3-opt social optimum cost; PoS divides the best pure-NE expected social cost by the same optimum.",
  };
}

export function buildClearRequestFromGameProfile(
  gameRequest: GameSolveRequest,
  profileTuple: readonly number[],
  scenarioId: string,
): ClearRequest {
  const chosenScenario =
    gameRequest.scenarios.find((s) => s.id === scenarioId) ?? gameRequest.scenarios[0]!;

  const profileMap: Record<string, SharingLevel> = {};
  gameRequest.hospitals.forEach((h, idx) => {
    const raw = profileTuple[idx] ?? 0;
    profileMap[h.id] = raw === 1 ? 1 : raw === 0.5 ? 0.5 : 0;
  });

  return {
    hospitals: gameRequest.hospitals.map((h) => ({
      ...h,
      inventory: { ...(h.inventory ?? {}) },
      reserve: { ...(h.reserve ?? {}) },
      replenishment: { ...(h.replenishment ?? {}) },
    })),
    weights: { ...gameRequest.weights },
    transport_costs: Object.fromEntries(
      Object.entries(gameRequest.transport_costs ?? {}).map(([fromId, inner]) => [
        fromId,
        { ...inner },
      ]),
    ),
    scenario: {
      id: chosenScenario.id,
      name: chosenScenario.name,
      probability: 1.0,
      demand: Object.fromEntries(
        Object.entries(chosenScenario.demand ?? {}).map(([hid, groups]) => [hid, { ...groups }]),
      ),
    },
    mechanism: gameRequest.mechanism,
    profile: profileMap,
  };
}
