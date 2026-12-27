export interface NavDropdownLink {
  label: string;
  description: string;
  to: string;
  kind: "route" | "anchor";
}

export interface NavDropdownGroup {
  id: "platform" | "project" | "questions";
  label: string;
  items: readonly NavDropdownLink[];
}

export interface IntroPoint {
  id: "compatibility" | "transfers" | "cooperation";
  title: string;
  description: string;
}

export interface CapabilityTab {
  id: "logic" | "optimization" | "game" | "monte-carlo";
  tabLabel: string;
  heading: string;
  summary: string;
  metricLabel: string;
  metricValue: string;
  to: string;
  tag: string;
}

export interface ExpertiseRow {
  id: string;
  title: string;
  description: string;
  to: string;
}

export interface ResearchQuestionCard {
  id: string;
  number: "001" | "002" | "003" | "004";
  title: string;
  prompt: string;
  description: string;
  to: string;
}

export interface FooterColumn {
  heading: string;
  links: readonly { label: string; to: string; kind: "route" | "anchor" }[];
}

export const HEADER_NAV_GROUPS: readonly NavDropdownGroup[] = [
  {
    id: "platform",
    label: "Platform",
    items: [
      {
        label: "Workspace Overview",
        description: "Operational entry dashboard, /health status, and route index",
        to: "/overview",
        kind: "route",
      },
      {
        label: "Logic Explorer",
        description: "8×8 ABO/Rh compatibility matrix and T1–T7 proofs",
        to: "/logic",
        kind: "route",
      },
      {
        label: "Scenario Lab",
        description: "Local-first fulfillment and min-cost flow clearing",
        to: "/lab",
        kind: "route",
      },
      {
        label: "Game Explorer",
        description: "Strategic commitments, Nash equilibria, PoA and PoS",
        to: "/game",
        kind: "route",
      },
      {
        label: "Results",
        description: "Verified Monte Carlo benchmarks and sensitivity sweeps",
        to: "/results",
        kind: "route",
      },
    ],
  },
  {
    id: "project",
    label: "Project",
    items: [
      {
        label: "Methodology",
        description: "Mathematical specification for Models 1–5",
        to: "/methodology",
        kind: "route",
      },
      {
        label: "Safety boundary",
        description: "Synthetic PRBC scope and non-clinical qualification",
        to: "#safety-boundary",
        kind: "anchor",
      },
    ],
  },
  {
    id: "questions",
    label: "Questions",
    items: [
      {
        label: "001 Free-riding",
        description: "Does open sharing invite strategic withholding (H1)?",
        to: "#question-001",
        kind: "anchor",
      },
      {
        label: "002 Reciprocity",
        description: "Can reciprocity caps raise hospital commitments (H2)?",
        to: "#question-002",
        kind: "anchor",
      },
      {
        label: "003 Cost of anarchy",
        description: "What shortage penalty does non-cooperation impose (H3)?",
        to: "#question-003",
        kind: "anchor",
      },
      {
        label: "004 Sustainability",
        description: "What Grim Trigger threshold δ* sustains cooperation?",
        to: "#question-004",
        kind: "anchor",
      },
    ],
  },
] as const;

export const HERO_COPY = {
  badge: "Academic prototype · Synthetic data",
  headlineLine1: "When hospitals hold back,",
  headlineLine2: "shortages can grow.",
  subtext:
    "Model how strategy and uncertain demand shape blood sharing between hospitals.",
  ctaLabel: "Explore the Platform",
} as const;

export const INTRO_BAND_COPY = {
  statement:
    "Three hospitals share one compatibility graph—yet individual inventory buffers can block life-saving transfers before demand is even known.",
  points: [
    {
      id: "compatibility",
      title: "Check compatibility",
      description:
        "Evaluate every red-cell transfer across the exact 27 compatible donor–recipient blood group pairs derived over A, B, and RhD.",
    },
    {
      id: "transfers",
      title: "Simulate transfers",
      description:
        "Serve local ABO-compatible demand before network clearing routes remaining units through min-cost flow optimization.",
    },
    {
      id: "cooperation",
      title: "Test cooperation",
      description:
        "Compare pure-strategy equilibria across 3^n commitment profiles under M0, M1 open pools, M2 reciprocity, and centralized M3.",
    },
  ] satisfies readonly IntroPoint[],
} as const;

export const PLATFORM_COPY = {
  eyebrow: "the platform",
  headline: "Where strategy meets supply.",
  summary:
    "VitalLink couples deterministic ABO/Rh compatibility predicates with two-stage stochastic clearing and exact 3-hospital equilibrium search—letting researchers test policy rules without risking patient care.",
  ctaLabel: "Open Scenario Lab",
  ctaTo: "/lab",
  telemetryBadge: "27 pairs · M0–M3 · 500 MILP checks",
} as const;

export const CAPABILITIES_COPY = {
  eyebrow: "featured capabilities",
  headline: "Four coupled layers from blood-type logic to repeated games.",
  tabs: [
    {
      id: "logic",
      tabLabel: "Compatibility Logic",
      heading: "27 compatible donor–recipient pairs",
      summary:
        "Formalizes packed red blood cell antigen compatibility over {A, B, RhD} predicates, enumerating the 8×8 transfer matrix and proving properties T1–T7 across O− universal donors and AB+ universal recipients.",
      metricLabel: "Predicate Space",
      metricValue: "27 / 64 valid pairs",
      to: "/logic",
      tag: "Model 1 · Predicate Logic",
    },
    {
      id: "optimization",
      tabLabel: "Flow Optimization",
      heading: "Local patients first, then min-cost flow",
      summary:
        "Solves stage-1 local demand priority using compatibility-ordered greedy matching before OR-Tools SimpleMinCostFlow clears stage-2 inter-hospital transfers, cross-checked against 500 scipy.optimize.milp instances.",
      metricLabel: "MILP Verification",
      metricValue: "500 / 500 exact matches",
      to: "/lab",
      tag: "Model 2 · Network Clearing",
    },
    {
      id: "game",
      tabLabel: "Game Analysis",
      heading: "Equilibria, reciprocity, repeated games",
      summary:
        "Enumerates pure-strategy profiles {0, 0.5, 1}^n (27 profiles for n = 3) across baseline M0, open pool M1, reciprocal cap M2, and centralized M3, computing Nash equilibria, Price of Anarchy, Price of Stability, and Grim Trigger δ*.",
      metricLabel: "Strategy Profiles",
      metricValue: "3^n (27 for 3 hospitals)",
      to: "/game",
      tag: "Models 3 & 4 · Game Theory",
    },
    {
      id: "monte-carlo",
      tabLabel: "Monte Carlo Experiments",
      heading: "Reproducible, verified runs",
      summary:
        "Evaluates synthetic experiment families E1–E7 using Common Random Numbers (CRN), Student's t confidence intervals, and Wilcoxon signed-rank tests under an explicit synthetic non-clinical specification.",
      metricLabel: "Experiment Suite",
      metricValue: "E1–E7 CRN benchmarks",
      to: "/results",
      tag: "Model 5 · E1–E7 Runs",
    },
  ] satisfies readonly CapabilityTab[],
} as const;

export const EXPERTISE_COPY = {
  eyebrow: "Under the hood",
  headline: "Built end to end for verifiable blood-sharing research.",
  rows: [
    {
      id: "predicate-logic",
      title: "Predicate Logic",
      description:
        "Encodes exact antigen dominance for PRBC compatibility across {A, B, RhD} without heuristics or approximate weights.",
      to: "/logic",
    },
    {
      id: "min-cost-flow",
      title: "Min-Cost Flow",
      description:
        "Enforces local-first inventory fulfillment before integer flow clearing with unit transfer tie-breaking costs.",
      to: "/lab",
    },
    {
      id: "game-theory",
      title: "Game Theory",
      description:
        "Finds pure-strategy Nash equilibria, welfare gaps, and discounted repeated-game trigger thresholds across hospitals.",
      to: "/game",
    },
    {
      id: "monte-carlo-sim",
      title: "Monte Carlo Simulation",
      description:
        "Runs deterministic SeedSequence draws across shortage, pool-size, substitution, and heterogeneity regimes.",
      to: "/results",
    },
    {
      id: "typed-ui",
      title: "Typed API and React UI",
      description:
        "Exposes bounded live endpoints through spawn-isolated FastAPI workers and auto-generated OpenAPI TypeScript declarations.",
      to: "/methodology",
    },
  ] satisfies readonly ExpertiseRow[],
} as const;

export const QUESTIONS_COPY = {
  eyebrow: "Research questions",
  headline: "Four probes guiding the framework.",
  cards: [
    {
      id: "question-001",
      number: "001",
      title: "Free-riding",
      prompt: "Free-riding: does open sharing invite it?",
      description:
        "Hypothesis H1 tests whether unrestricted open access (M1) makes retaining stock (0) weakly dominant when future demand is uncertain.",
      to: "/game",
    },
    {
      id: "question-002",
      number: "002",
      title: "Reciprocity",
      prompt: "Reciprocity: can it raise sharing?",
      description:
        "Hypothesis H2 evaluates whether capping a hospital's eligible inflow by its own commitment (M2) shifts equilibria toward cooperation.",
      to: "/lab",
    },
    {
      id: "question-003",
      number: "003",
      title: "Cost of anarchy",
      prompt: "Cost of anarchy: what does non-cooperation cost?",
      description:
        "Hypothesis H3 measures Price of Anarchy and Price of Stability against centralized planning (M3-opt) across synthetic demand profiles.",
      to: "/results",
    },
    {
      id: "question-004",
      number: "004",
      title: "Sustainability",
      prompt: "Sustainability: when can cooperation last?",
      description:
        "Experiment E6 computes per-hospital and system Grim Trigger continuation thresholds δ* alongside Prisoner's Dilemma validity checks.",
      to: "/methodology",
    },
  ] satisfies readonly ResearchQuestionCard[],
} as const;

export const CLOSING_CTA_COPY = {
  headline: "Ready to see the network in action?",
  description:
    "Enter the VitalLink workspace to inspect ABO/Rh compatibility, test hospital reserve thresholds, and evaluate equilibria across M0–M3.",
  buttonLabel: "Enter the Network",
  to: "/overview",
} as const;

export const FOOTER_COPY = {
  copyright: "© 2026 VitalLink · Academic Research Prototype",
  safetyNotice: "Research prototype. Not for clinical or transfusion decisions.",
  columns: [
    {
      heading: "Platform",
      links: [
        { label: "Workspace Overview", to: "/overview", kind: "route" },
        { label: "Logic Explorer", to: "/logic", kind: "route" },
        { label: "Scenario Lab", to: "/lab", kind: "route" },
        { label: "Game Explorer", to: "/game", kind: "route" },
      ],
    },
    {
      heading: "Capabilities",
      links: [
        { label: "Compatibility Logic", to: "/logic", kind: "route" },
        { label: "Flow Optimization", to: "/lab", kind: "route" },
        { label: "Game Analysis", to: "/game", kind: "route" },
        { label: "Monte Carlo Results", to: "/results", kind: "route" },
      ],
    },
    {
      heading: "Project",
      links: [
        { label: "Methodology", to: "/methodology", kind: "route" },
        { label: "The Platform", to: "#platform", kind: "anchor" },
        { label: "Under the Hood", to: "#under-the-hood", kind: "anchor" },
        { label: "Safety Boundary", to: "#safety-boundary", kind: "anchor" },
      ],
    },
    {
      heading: "Research Questions",
      links: [
        { label: "001 Free-riding", to: "#question-001", kind: "anchor" },
        { label: "002 Reciprocity", to: "#question-002", kind: "anchor" },
        { label: "003 Cost of anarchy", to: "#question-003", kind: "anchor" },
        { label: "004 Sustainability", to: "#question-004", kind: "anchor" },
      ],
    },
  ] satisfies readonly FooterColumn[],
} as const;
