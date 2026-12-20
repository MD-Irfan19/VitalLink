import type {
  ClearRequest,
  DemandScenarioConfig,
  GameMechanismCode,
  GameSolveRequest,
  HospitalConfig,
  WeightsConfig,
} from "@/api/types";

export type GameScenarioPresetId =
  | "baseline_ensemble"
  | "baseline_surge_h2"
  | "worked_example"
  | "lab_draft";

export interface GameScenarioPresetMeta {
  id: GameScenarioPresetId;
  label: string;
  description: string;
  scenarioCountLabel: string;
}

export const BASELINE_SYSTEM_WEIGHTS: WeightsConfig = {
  lambda_s: 1000,
  lambda_t: 1,
  lambda_p: 2,
  eta_bar: 50,
  kappa: 1,
  theta: 0.5,
};

export const BASELINE_HOSPITALS: readonly HospitalConfig[] = [
  {
    id: "H1",
    name: "Central Metro Hospital",
    inventory: { "O-": 10, "O+": 30, "A-": 6, "A+": 20, "B-": 4, "B+": 10, "AB-": 2, "AB+": 6 },
    reserve: { "O-": 4, "O+": 8, "A-": 2, "A+": 6, "B-": 1, "B+": 3, "AB-": 1, "AB+": 2 },
    replenishment: {},
  },
  {
    id: "H2",
    name: "Northside General",
    inventory: { "O-": 4, "O+": 12, "A-": 3, "A+": 10, "B-": 2, "B+": 6, "AB-": 1, "AB+": 3 },
    reserve: { "O-": 2, "O+": 4, "A-": 1, "A+": 3, "B-": 1, "B+": 2, "AB-": 0, "AB+": 1 },
    replenishment: {},
  },
  {
    id: "H3",
    name: "Harbor Community Medical",
    inventory: { "O-": 6, "O+": 18, "A-": 4, "A+": 14, "B-": 3, "B+": 8, "AB-": 2, "AB+": 4 },
    reserve: { "O-": 2, "O+": 5, "A-": 1, "A+": 4, "B-": 1, "B+": 2, "AB-": 1, "AB+": 1 },
    replenishment: {},
  },
];

export const BASELINE_TRANSPORT_COSTS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  H1: { H1: 0, H2: 4, H3: 6 },
  H2: { H1: 4, H2: 0, H3: 5 },
  H3: { H1: 6, H2: 5, H3: 0 },
};

export const BASELINE_SCENARIOS: readonly DemandScenarioConfig[] = [
  {
    id: "normal",
    name: "Normal baseline demand",
    probability: 0.5,
    demand: {
      H1: { "O-": 6, "O+": 16, "A-": 4, "A+": 12, "B-": 2, "B+": 6, "AB-": 1, "AB+": 3 },
      H2: { "O-": 4, "O+": 10, "A-": 3, "A+": 8, "B-": 2, "B+": 5, "AB-": 1, "AB+": 2 },
      H3: { "O-": 4, "O+": 12, "A-": 3, "A+": 10, "B-": 2, "B+": 6, "AB-": 1, "AB+": 3 },
    },
  },
  {
    id: "surge_h2",
    name: "Demand surge at Northside General",
    probability: 0.3,
    demand: {
      H1: { "O-": 5, "O+": 12, "A-": 3, "A+": 10, "B-": 2, "B+": 5, "AB-": 1, "AB+": 2 },
      H2: { "O-": 8, "O+": 24, "A-": 6, "A+": 18, "B-": 4, "B+": 10, "AB-": 2, "AB+": 5 },
      H3: { "O-": 4, "O+": 12, "A-": 3, "A+": 9, "B-": 2, "B+": 5, "AB-": 1, "AB+": 2 },
    },
  },
  {
    id: "surge_o_neg",
    name: "System-wide O- demand spike",
    probability: 0.2,
    demand: {
      H1: { "O-": 10, "O+": 14, "A-": 4, "A+": 10, "B-": 2, "B+": 5, "AB-": 1, "AB+": 2 },
      H2: { "O-": 7, "O+": 12, "A-": 3, "A+": 8, "B-": 2, "B+": 5, "AB-": 1, "AB+": 2 },
      H3: { "O-": 8, "O+": 12, "A-": 3, "A+": 9, "B-": 2, "B+": 5, "AB-": 1, "AB+": 2 },
    },
  },
];

const WORKED_EXAMPLE_HOSPITALS: readonly HospitalConfig[] = [
  {
    id: "A",
    name: "Hospital A",
    inventory: { "O-": 0, "O+": 30, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    reserve: { "O-": 0, "O+": 8, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    replenishment: {},
  },
  {
    id: "B",
    name: "Hospital B",
    inventory: { "O-": 0, "O+": 5, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    reserve: { "O-": 0, "O+": 0, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    replenishment: {},
  },
  {
    id: "C",
    name: "Hospital C",
    inventory: { "O-": 0, "O+": 15, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    reserve: { "O-": 0, "O+": 5, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    replenishment: {},
  },
];

const WORKED_EXAMPLE_SCENARIO: DemandScenarioConfig = {
  id: "worked_o_plus",
  name: "Worked Example O+ Demand",
  probability: 1.0,
  demand: {
    A: { "O-": 0, "O+": 10, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    B: { "O-": 0, "O+": 20, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
    C: { "O-": 0, "O+": 12, "A-": 0, "A+": 0, "B-": 0, "B+": 0, "AB-": 0, "AB+": 0 },
  },
};

export const GAME_SCENARIO_PRESETS: readonly GameScenarioPresetMeta[] = [
  {
    id: "baseline_ensemble",
    label: "Baseline Ensemble (|Ω| = 3: Normal · Surge H2 · O− Spike)",
    description:
      "Three-hospital baseline configuration (`baseline_sample.yaml`) over P(normal)=0.50, P(surge_h2)=0.30, and P(surge_o_neg)=0.20.",
    scenarioCountLabel: "|Ω| = 3 scenarios",
  },
  {
    id: "baseline_surge_h2",
    label: "Northside General Surge Only (|Ω| = 1)",
    description:
      "Baseline hospitals evaluated strictly under single acute surge scenario `surge_h2` (probability 1.0).",
    scenarioCountLabel: "|Ω| = 1 scenario",
  },
  {
    id: "worked_example",
    label: "Three-Hospital O+ Worked Example (|Ω| = 1)",
    description:
      "Golden §11 single-group O+ example (A=30/10/8, B=5/20/0, C=15/12/5) at unit probability 1.0.",
    scenarioCountLabel: "|Ω| = 1 scenario",
  },
  {
    id: "lab_draft",
    label: "Current Scenario Lab Draft (|Ω| = 1)",
    description:
      "Solves the 27-profile strategic game over the active single-scenario configuration currently loaded in Scenario Lab.",
    scenarioCountLabel: "|Ω| = 1 (Lab draft)",
  },
];

function cloneTransportCosts(
  raw: Readonly<Record<string, Readonly<Record<string, number>>>> | undefined,
): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (!raw) return out;
  for (const [fromId, inner] of Object.entries(raw)) {
    out[fromId] = { ...inner };
  }
  return out;
}

export function buildGameSolveRequest(
  presetId: GameScenarioPresetId,
  mechanism: GameMechanismCode,
  labDraft: ClearRequest | null,
): GameSolveRequest | null {
  if (presetId === "lab_draft") {
    if (!labDraft) return null;
    return {
      hospitals: labDraft.hospitals.map((h) => ({
        ...h,
        inventory: { ...(h.inventory ?? {}) },
        reserve: { ...(h.reserve ?? {}) },
        replenishment: { ...(h.replenishment ?? {}) },
      })),
      mechanism,
      scenarios: [
        {
          id: labDraft.scenario.id,
          name: labDraft.scenario.name,
          probability: 1.0,
          demand: Object.fromEntries(
            Object.entries(labDraft.scenario.demand ?? {}).map(([hid, groups]) => [
              hid,
              { ...groups },
            ]),
          ),
        },
      ],
      sharing_levels: [0, 0.5, 1],
      tol: 0,
      transport_costs: cloneTransportCosts(labDraft.transport_costs),
      weights: { ...labDraft.weights },
    };
  }

  if (presetId === "worked_example") {
    return {
      hospitals: WORKED_EXAMPLE_HOSPITALS.map((h) => ({
        ...h,
        inventory: { ...(h.inventory ?? {}) },
        reserve: { ...(h.reserve ?? {}) },
        replenishment: {},
      })),
      mechanism,
      scenarios: [
        {
          ...WORKED_EXAMPLE_SCENARIO,
          demand: Object.fromEntries(
            Object.entries(WORKED_EXAMPLE_SCENARIO.demand ?? {}).map(([hid, g]) => [
              hid,
              { ...g },
            ]),
          ),
        },
      ],
      sharing_levels: [0, 0.5, 1],
      tol: 0,
      transport_costs: {},
      weights: { ...BASELINE_SYSTEM_WEIGHTS },
    };
  }

  if (presetId === "baseline_surge_h2") {
    const surge = BASELINE_SCENARIOS[1]!;
    return {
      hospitals: BASELINE_HOSPITALS.map((h) => ({
        ...h,
        inventory: { ...(h.inventory ?? {}) },
        reserve: { ...(h.reserve ?? {}) },
        replenishment: {},
      })),
      mechanism,
      scenarios: [
        {
          id: surge.id,
          name: surge.name,
          probability: 1.0,
          demand: Object.fromEntries(
            Object.entries(surge.demand ?? {}).map(([hid, g]) => [hid, { ...g }]),
          ),
        },
      ],
      sharing_levels: [0, 0.5, 1],
      tol: 0,
      transport_costs: cloneTransportCosts(BASELINE_TRANSPORT_COSTS),
      weights: { ...BASELINE_SYSTEM_WEIGHTS },
    };
  }

  return {
    hospitals: BASELINE_HOSPITALS.map((h) => ({
      ...h,
      inventory: { ...(h.inventory ?? {}) },
      reserve: { ...(h.reserve ?? {}) },
      replenishment: {},
    })),
    mechanism,
    scenarios: BASELINE_SCENARIOS.map((s) => ({
      id: s.id,
      name: s.name,
      probability: s.probability,
      demand: Object.fromEntries(
        Object.entries(s.demand ?? {}).map(([hid, g]) => [hid, { ...g }]),
      ),
    })),
    sharing_levels: [0, 0.5, 1],
    tol: 0,
    transport_costs: cloneTransportCosts(BASELINE_TRANSPORT_COSTS),
    weights: { ...BASELINE_SYSTEM_WEIGHTS },
  };
}
