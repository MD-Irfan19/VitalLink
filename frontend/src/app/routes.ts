export interface NavRouteSpec {
  id: "overview" | "logic" | "lab" | "game" | "results" | "methodology";
  path: string;
  label: string;
  shortLabel: string;
  stage: string;
  status: "active" | "planned";
  dataPath: string;
  plannedEndpoints: string;
  description: string;
}

export const APP_ROUTES: readonly NavRouteSpec[] = [
  {
    id: "overview",
    path: "/overview",
    label: "Overview",
    shortLabel: "Overview",
    stage: "8A",
    status: "active",
    dataPath: "Static introduction + /health check",
    plannedEndpoints: "GET /health",
    description:
      "Problem formulation, optimization and game-theory architecture, API readiness, and navigation across analytical modules.",
  },
  {
    id: "logic",
    path: "/logic",
    label: "Logic Explorer",
    shortLabel: "Logic",
    stage: "8B",
    status: "active",
    dataPath: "Live API compatibility derivation",
    plannedEndpoints: "GET /api/compat",
    description:
      "Interactive 8×8 ABO/Rh compatibility matrix derived from antigen subsets, step-by-step derivation traces, Hasse lattice, and theorems T1–T7.",
  },
  {
    id: "lab",
    path: "/lab",
    label: "Scenario Lab",
    shortLabel: "Lab",
    stage: "8C",
    status: "active",
    dataPath: "Live single-scenario solver (n <= 3)",
    plannedEndpoints: "GET /api/presets, POST /api/clear, POST /api/scenarios/generate",
    description:
      "Configure synthetic hospital inventories, reserves, and sharing strategies under M0–M3 access rules to inspect network flows and cost attribution.",
  },
  {
    id: "game",
    path: "/game",
    label: "Game Explorer",
    shortLabel: "Game",
    stage: "8D",
    status: "active",
    dataPath: "Live strategic game solver (n <= 3, |Omega| <= 10)",
    plannedEndpoints: "POST /api/game/solve, POST /api/repeated",
    description:
      "Inspect full strategy profile payoffs, best-response deviations, pure Nash equilibria, Price of Anarchy/Stability, and Grim Trigger thresholds.",
  },
  {
    id: "results",
    path: "/results",
    label: "Results & Experiments",
    shortLabel: "Results",
    stage: "8E",
    status: "active",
    dataPath: "Static published bundle + offline API listing",
    plannedEndpoints: "GET /api/experiments, GET /api/experiments/{run_id}",
    description:
      "Reproducible offline Monte Carlo benchmarks, mechanism comparisons with confidence intervals, sensitivity sweeps, and repeated-game evaluations.",
  },
  {
    id: "methodology",
    path: "/methodology",
    label: "Methodology",
    shortLabel: "Methods",
    stage: "8F",
    status: "active",
    dataPath: "Static documentation & mathematical reference",
    plannedEndpoints: "Offline static documentation",
    description:
      "Complete mathematical specification, solver formulation, modeling assumptions, and explicit clinical safety boundaries.",
  },
];
