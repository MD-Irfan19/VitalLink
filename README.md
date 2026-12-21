# VitalLink

**A Game-Theoretic and Combinatorial Optimization Framework for Strategic Inter-Hospital Blood Inventory Sharing Under Demand Uncertainty**

[![CI](https://github.com/MD-Irfan19/VitalLink/actions/workflows/ci.yml/badge.svg)](https://github.com/MD-Irfan19/VitalLink/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI 0.115+](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript 5.7](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)

> *Sharing blood reduces collective shortages, yet independent hospitals face an incentive conflict: donating inventory today increases exposure to tomorrow's uncertain demand while other hospitals can free-ride on shared supply.*
> **VitalLink** combines predicate logic, network min-cost flow optimization, exhaustive game-theoretic equilibrium analysis, and Monte Carlo simulation to measure cooperation failure and test reciprocity mechanisms.

> [!CAUTION]
> **Clinical & Academic Safety Boundary:** VitalLink is an **academic research prototype** operating exclusively on **synthetic Packed Red Blood Cell (PRBC)** data. Compatibility uses a simplified 3-antigen subset model ($\{A, B, \mathrm{RhD}\}$) and **omits** antibody screening, crossmatching, minor antigens, platelets/plasma rules, shelf-life expiration, and clinical patient state. It is **not** a clinical decision-support system and must **never** be used to authorize transfusions or manage real hospital blood banks.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement & Research Questions](#problem-statement--research-questions)
- [System Architecture](#system-architecture)
- [Mathematical Formulation (Models 1–5)](#mathematical-formulation-models-15)
- [Sharing Mechanisms Compared](#sharing-mechanisms-compared)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Interactive Frontend & Offline Support](#interactive-frontend--offline-support)
- [Getting Started (Local Setup)](#getting-started-local-setup)
- [CLI & Offline Experiment Workflow](#cli--offline-experiment-workflow)
- [API Reference & Runtime Bounds](#api-reference--runtime-bounds)
- [Testing, Contract Verification & Quality Gates](#testing-contract-verification--quality-gates)
- [Reproducibility & Research Integrity](#reproducibility--research-integrity)
- [Assumptions, Limitations & Scope](#assumptions-limitations--scope)
- [Documentation & Verification Reports](#documentation--verification-reports)

---

## Project Overview

VitalLink is structured around a central architectural separation: **hospitals choose sharing commitments strategically; a deterministic combinatorial optimizer clears compatible transfers under those commitments; predicate logic guarantees blood-group safety.**

1. **Predicate Logic Compatibility:** Derives the 8×8 ABO/Rh PRBC compatibility relation and substitution penalties from antigen subsets of $U = \{A, B, \mathrm{RhD}\}$, proving lattice and structural theorems (`T1`–`T7`).
2. **Local-First Fulfillment:** Applies identical-group own-patient fulfillment before any stock enters inter-hospital sharing, so protected reserves limit exports without sacrificing a hospital's own exact-match demand.
3. **Min-Cost Flow Clearing:** Solves a network min-cost flow (`ortools.SimpleMinCostFlow`) prioritizing shortage elimination lexicographically above transport and substitution penalties, cross-checked against an independent `scipy.optimize.milp` oracle.
4. **Cost Attribution & Future Exposure:** Splits transport cost between sender ($\theta$) and receiver ($1 - \theta$), assigns substitution penalties to donor owners, and evaluates one-step future shortage exposure $F_i(L_i)$ over leftover stock.
5. **Strategic Sharing Game:** Enumerates all $3^n$ pure-strategy profiles over sharing levels $\{0, 0.5, 1\}$, detects strict and weak pure-strategy Nash equilibria, checks weak dominance (`H1`), and reports deterministic minimum maximum-regret ($\varepsilon$-equilibrium) fallbacks when no pure equilibrium exists.
6. **Efficiency Quantification:** Evaluates system social cost $\bar{\mathcal{S}}(a)$ across mechanisms `M0`, `M1`, `M2`, `M3-pool`, and `M3-opt`, computing Price of Anarchy ($\mathrm{PoA}$), Price of Stability ($\mathrm{PoS}$), Demand Fulfillment Rate ($\mathrm{DFR}$), and Cooperation Efficiency ($\mathrm{CE}$).
7. **Repeated-Game Sustainability:** Computes per-hospital and system Grim Trigger discount-factor thresholds $\delta^*$ alongside Prisoner's Dilemma validity checks and informational pure-strategy security payoffs.
8. **Monte Carlo Simulation & Reproducibility:** Executes deterministic Common Random Numbers (CRN) Poisson experiments (`E1`–`E7`) via CLI (serial or `spawn` multiprocessing), emitting canonical Parquet artifacts, SHA-256 manifests, and static JSON publication bundles.
9. **Typed API & Interactive UI:** Exposes live small-instance computation ($n \le 3$, $|\Omega| \le 10$) through a process-isolated FastAPI layer with auto-generated TypeScript declarations and a 6-route React workspace.

---

## Problem Statement & Research Questions

Real-world hospital blood networks face asymmetric inventories, strict ABO/Rh transfer compatibility, substitution costs (such as using universal-donor `O−` units unnecessarily), inter-hospital transport costs, and demand uncertainty. Because a centralized allocation ignores independent incentives, VitalLink investigates five formal questions:

| ID | Research Question | Empirical / Analytical Probe |
|---|---|---|
| **RQ1** | Under **open access** (`M1`), does voluntary sharing collapse into a free-riding equilibrium (Prisoner's Dilemma)? | Hypothesis `H1`: tests weak dominance of `Retain (0)` and equilibrium emergence across profiles. |
| **RQ2** | Does a **reciprocity rule** (`M2`), capping a hospital's inflow by its commitment, shift equilibria toward higher sharing? | Hypothesis `H2`: compares equilibrium sets and fulfillment rates under `M2` vs. `M1`. |
| **RQ3** | How large are the **Price of Anarchy** ($\mathrm{PoA}$) and **Price of Stability** ($\mathrm{PoS}$) relative to centralized planning? | Hypothesis `H3`: measures equilibrium social-cost ratios (or absolute gaps when $\bar{\mathcal{S}}(a^{\mathrm{SO}}) = 0$) against `M3-opt`. |
| **RQ4** | What continuation / discount factor $\delta^*$ sustains cooperation under **Grim Trigger** repeated interaction? | Experiment `E6`: evaluates $\delta_i^* = (u_i^T - u_i^C)/(u_i^T - u_i^P)$ and Prisoner's Dilemma validity conditions. |
| **RQ5** | How sensitive are equilibria and social cost to reserves ($M$), transport split ($\theta$), transport costs ($c_{ij}$), surge multipliers, and future-exposure weights ($\eta$)? | Experiment `E7`: 1D/2D parameter sweeps evaluated under Common Random Numbers. |

---

## System Architecture

VitalLink enforces strict architectural separation between its mathematical core (`vitallink-core`) and presentation/transport wrappers. Heavy experiments run offline through `vitallink-cli` and persist verified Parquet/JSON files; the web API runs only bounded live calculations inside `spawn`-isolated child processes; OpenAPI definitions drive TypeScript types automatically so no frontend code duplicates backend math or DTOs.

```mermaid
flowchart LR
  subgraph Core["vitallink-core (Pure Math & Simulation)"]
    Logic["Logic (Antigen Sets, T1-T7)"]
    Opt["Local-First + OR-Tools Min-Cost Flow"]
    Game["Strategic Game, Equilibrium, Grim Trigger"]
    Sim["CRN Monte Carlo (E1-E7) & Verification"]
  end

  subgraph Offline["vitallink-cli (Offline Experiments)"]
    CLI["vitallink run / verify / publish"]
    Artifacts["Parquet Tables, manifest.json, published.json"]
  end

  subgraph Backend["vitallink-api (FastAPI Wrapper)"]
    Routes["Routers (/api/compat, /clear, /game, /repeated, /scenarios, /experiments)"]
    Limits["Limits (n <= 3) + Spawn Timeout Isolation (2 workers, 10s)"]
  end

  subgraph Client["api-client & vitallink-frontend"]
    OpenAPI["api-client/openapi.json + openapi-typescript"]
    UI["React 19 + Vite Workspace (6 Routes + Static Fallback JSON)"]
  end

  Core --> CLI --> Artifacts
  Core --> Limits --> Routes
  Artifacts -. "Read verified runs" .-> Routes
  Routes --> OpenAPI --> UI
  Artifacts -. "Committed static copies (public/data/)" .-> UI
```

### Package & Layer Responsibilities

| Package / Directory | Package Name | Responsibility | Boundary Rule |
|---|---|---|---|
| `core/` | `vitallink-core` | Compatibility, local-first + min-cost flow, SciPy MILP oracle, strategic/repeated game theory, social cost, Monte Carlo `E1`–`E7`, Parquet/manifest verification | Zero web, CLI, or UI dependencies; single mathematical source of truth |
| `cli/` | `vitallink-cli` | Thin Typer CLI (`vitallink run`, `vitallink verify`, `vitallink publish`) for offline experiments | Delegates validation, computation, and artifact serialization to `vitallink-core` |
| `api/` | `vitallink-api` | Thin FastAPI app, Pydantic v2 schemas, CORS validation, `n <= 3` live bounds, symlink-safe artifact loading, spawned process timeout isolation | Zero duplicated math; uses `vitallink-core` workers |
| `api-client/` | `vitallink-api-client` | Deterministic `openapi.json` snapshot, `openapi-typescript` generated `openapi.d.ts`, drift checks | No hand-written API TypeScript types |
| `frontend/` | `vitallink-frontend` | React 19 + TypeScript + Vite interactive UI across 6 routes with KaTeX, Recharts, React Flow, and static fallbacks | Presentation and interaction only; never computes equilibria or flows locally |

---

## Mathematical Formulation (Models 1–5)

### Model 1: Predicate Logic for ABO/Rh Compatibility

Let the antigen universe be $U = \{A, B, \mathrm{RhD}\}$. Every blood group $g \in \mathcal{G} = \{\mathrm{O}^-, \mathrm{O}^+, \mathrm{A}^-, \mathrm{A}^+, \mathrm{B}^-, \mathrm{B}^+, \mathrm{AB}^-, \mathrm{AB}^+\}$ maps to its antigen set $\mathrm{Ant}(g) \subseteq U$. Donor $g$ is compatible with recipient $r$ if and only if:

$$\mathrm{Compat}(g, r) \iff \forall a\,\big[a \in \mathrm{Ant}(g) \Rightarrow a \in \mathrm{Ant}(r)\big] \iff \mathrm{Ant}(g) \subseteq \mathrm{Ant}(r)$$

- Derives all **27 compatible donor–recipient pairs** automatically (`T7`), ordered as a Hasse partial-order lattice.
- Verifies theorems **T1–T7** (reflexivity, transitivity, antisymmetry, universal donor `O−`, universal recipient `AB+`, Rh− protection, exact count = 27).
- Substitution penalty for compatible $g \neq r$ scales with flexibility loss: $p_{gr} = \kappa\big(|\mathrm{Ant}(r)| - |\mathrm{Ant}(g)|\big) > 0$, with $p_{gg} = 0$.

### Model 2: Local-First Rule & Min-Cost Flow Clearing

For sharing strategy profile $a \in \{0, 0.5, 1\}^n$ and realized demand scenario $\omega$:

1. **Step 0 (Local-First):** Each hospital serves identical-group demand locally before exporting:
   $$y^0_{ig} = \min(I_{ig}, q^{\omega}_{ig}), \qquad \hat{I}_{ig} = I_{ig} - y^0_{ig}, \qquad \hat{q}_{ig} = q^{\omega}_{ig} - y^0_{ig}$$
2. **Step 1 (Integer Export & Inflow Caps):** Reserves $M_{ig}$ shield exportable surplus (never blocking local patients):
   $$E_{ig}(a_i) = \big\lfloor a_i \cdot \max(0, \hat{I}_{ig} - M_{ig}) \big\rfloor, \qquad V_{jr}(a_j) = \begin{cases} \hat{q}_{jr} & \text{M1 (Open Access)} \\ \lfloor a_j \cdot \hat{q}_{jr} \rfloor & \text{M2 (Reciprocity)} \end{cases}$$
3. **Step 2 (Min-Cost Flow):** Solves integer variables $y_{igr}$ (local substitution), $x_{ijgr}$ (transfers, $j \neq i$), and $s_{ir}$ (unmet demand) subject to stock, demand-balance, compatibility, export-cap, and inflow-cap constraints:
   $$\min Z = \lambda_s \sum_{i,r} s_{ir} + \lambda_t \sum_{i,j\neq i,g,r} c_{ij} x_{ijgr} + \lambda_p \sum_{i,g,r} p_{gr}\!\left(y_{igr} + \sum_{j \neq i} x_{ijgr}\right)$$
   - Configured shortage weight $\lambda_s$ satisfies the strict shortage-first dominance bound with deterministic arc-index tie-breaking and overflow guards in OR-Tools `SimpleMinCostFlow`.
   - Independently verified across 500 random instances against a `scipy.optimize.milp` oracle.
4. **Frozen Cost Attribution:** Unmet demand $s_{ir}$ stays on hospital $i$; transfer cost splits $\theta$ to sender $i$ and $(1 - \theta)$ to receiver $j$; substitution penalty $p_{gr}$ rests on donor owner $i$.

### Model 3: Strategic Sharing Game & Equilibria

- **Strategy Space:** Discrete commitment grid $a_i \in \{0, 0.5, 1\}$ per hospital, giving $3^n$ profiles ($27$ for $n=3$; $243$ for $n=5$). Exact exhaustive enumeration is used — **no mixed-strategy Nash equilibrium computation is implemented**.
- **Future Exposure:** Stock retained after clearing (plus optional replenishment $\rho_{ig}$) defines leftover inventory $L_{ig}$. Future exposure $F_i(L_i) = \sum_{\omega' \in \Omega} P(\omega')\,\mathrm{unmet}_i(L_i, \omega')$ measures expected next-period local unmet demand if no sharing occurs in period 2 — creating a strategic incentive to retain stock.
- **Expected Utility:** Hospital stage cost is $C_i(a,\omega) = \alpha_i \sum_r s_{ir} + \beta_i TC_i + \gamma_i SC_i + \eta_i F_i(L_i)$, utility is $U_i = -C_i$, and expected utility is $EU_i(a) = \sum_\omega P(\omega) U_i(a,\omega)$ using exact `Decimal` arithmetic.
- **Equilibria & Regret Fallback:** Classifies all pure Nash equilibria into **strict** vs. **weak** equilibria (`analyze_equilibria`). When no pure equilibrium exists, selects a deterministic **minimum maximum-regret** ($\varepsilon$-equilibrium) profile. Also evaluates `H1` weak dominance conditions explicitly.

### Model 4: Indefinitely Repeated Game (Grim Trigger)

Given target cooperation profile $a^C$ (either `full_sharing` $(1,\dots,1)$ or `social_optimum` $a^{\mathrm{SO}}$) and stage-game punishment equilibrium $a^P$:

$$\delta_i^* = \frac{u_i^T - u_i^C}{u_i^T - u_i^P}, \qquad \delta^* = \max_i \delta_i^*$$

where $u_i^C = EU_i(a^C)$, $u_i^T = \max_{a_i} EU_i(a_i, a_{-i}^C)$, and $u_i^P = EU_i(a^P)$.

- **Sucker vs. Security Payoff:** The documented Prisoner's Dilemma sucker payoff is explicitly evaluated as $u_i^S = EU_i(1, (0,\dots,0)_{-i})$ ("hospital $i$ shares fully while all others retain"), kept strictly separate from the pure-strategy maxmin **security payoff** $u_i^{\mathrm{security}} = \max_{a_i} \min_{a_{-i}} EU_i(a_i, a_{-i})$.
- Reports per-hospital PD validity flags ($u^T > u^C > u^P > u^S$ and $2u^C > u^T + u^S$) and handles degenerate cases cleanly (`cooperation_already_best_response`, `invalid_threshold`, `undefined_zero_denominator`, or `no_pure_equilibrium`).

### Model 5: Demand Uncertainty, Social Cost & Experiments `E1`–`E7`

- **Scenario Evaluation:** Supports finite configured scenario sets (`monte_carlo_draws = 0`) and reproducible Common Random Numbers (CRN) Poisson Monte Carlo ensembles ($q^{\omega}_{ir} \sim \mathrm{Poisson}(\mu_{ir}\xi^{\omega}_i)$) preserving configured scenario weights.
- **Social Cost & Benchmarks:** System cost $\bar{\mathcal{S}}(a)$ uses uniform system weights ($\lambda_s, \lambda_t, \lambda_p, \bar{\eta}$) across mechanisms so $\mathrm{PoA} = \max_{a \in \mathrm{NE}} \bar{\mathcal{S}}(a) / \bar{\mathcal{S}}(a^{\mathrm{SO}})$ and $\mathrm{PoS} = \min_{a \in \mathrm{NE}} \bar{\mathcal{S}}(a) / \bar{\mathcal{S}}(a^{\mathrm{SO}})$ are comparable, switching automatically to absolute social-cost gaps when $\bar{\mathcal{S}}(a^{\mathrm{SO}}) = 0$.
- **Experiment Suite (`E1`–`E7`):** `E1` compatibility verification, `E2` optimizer MILP cross-checks, `E3` open-access equilibrium enumeration (`M1`), `E4` reciprocity equilibrium enumeration (`M2`), `E5` efficiency (`PoA`/`PoS`/`CE`), `E6` Grim Trigger repeated-game thresholds, and `E7` CRN sensitivity sweeps.

---

## Sharing Mechanisms Compared

| Code | Mechanism Name | Access Rule / Strategy Selection | Analytical Role |
|---|---|---|---|
| **M0** | No Sharing | All transfer arcs removed (local substitution only) | Non-cooperative autarky baseline |
| **M1** | Strategic Open Access | Pure Nash equilibrium (or min-regret fallback); inflow cap $V_{jr} = \hat{q}_{jr}$ | Free-riding strategic baseline (`RQ1` / `H1`) |
| **M2** | Strategic Reciprocity | Pure Nash equilibrium (or min-regret fallback); inflow cap $V_{jr} = \lfloor a_j \hat{q}_{jr} \rfloor$ | Mechanism design lever (`RQ2` / `H2`) |
| **M3-pool** | Centralized Full Pooling | Fixed strategy $a = (1, \dots, 1)$ under open access | Full-cooperation reference (`CE` denominator) |
| **M3-opt** | Centralized Social Optimum | Planner-selected $a^{\mathrm{SO}} = \arg\min_a \bar{\mathcal{S}}(a)$ over $\{0, 0.5, 1\}^n$ under open access | Benchmark denominator for `PoA` and `PoS` (never an independent game equilibrium rule) |

---

## Technology Stack

| Layer | Technologies & Verified Constraints |
|---|---|
| **Python Workspace** | Python `3.12` (`>=3.12,<3.13`), managed via `uv` workspace & locked `uv.lock` |
| **Core Math & Data (`core/`)** | `ortools` (`>=9.11,<10`, `SimpleMinCostFlow`), `pydantic` v2 (`>=2.9,<3`), `numpy` (`>=2.0,<3`), `pandas` (`>=2.2,<4`), `pyarrow` (`>=18,<23`), `PyYAML` (`>=6.0,<7`) |
| **CLI (`cli/`)** | `typer` (`>=0.15,<1`) |
| **Web API (`api/`)** | `fastapi` (`>=0.115,<1`), `uvicorn` (`>=0.32,<1`), `multiprocessing` (`spawn` context for Windows/Linux timeout parity) |
| **API Client Contract (`api-client/`)** | `openapi-typescript` (`^7.4.4`), `typescript` (`^5.7.2`) |
| **Frontend (`frontend/`)** | React `^19.1.0`, React Router `^7.5.0`, Vite (`7.3.x` locked), `@tailwindcss/vite` `^4.1.4`, `@tanstack/react-query` `^5.75.0`, `zustand` `^5.1.0`, `@xyflow/react` `^13.1.0`, `recharts` `^3.11.3`, `katex` `^0.19.1`, `lucide-react` `^0.503.0` |
| **Verification & Quality** | `pytest` (`>=8.3,<9`), `hypothesis` (`>=6.115,<7`), `scipy` (`>=1.14,<2`, MILP oracle), `httpx` (`>=0.27,<1`), `ruff` (`>=0.7,<1`), `mypy` (`>=1.11,<2`, strict), `vitest` (`^3.1.2`), `@playwright/test` (`^1.52.0`), `eslint` (`^9.25.0`), GitHub Actions CI |

---

## Repository Structure

```text
VitalLink/
├── .github/workflows/ci.yml        # 3-job CI: core-checks, api-client-checks, frontend-checks
├── .pre-commit-config.yaml         # Local git hook checks
├── .python-version                 # Pinned Python 3.12
├── pyproject.toml                  # uv workspace members (core, cli, api), ruff, mypy, pytest config
├── uv.lock                         # Reproducible Python dependency lockfile
├── core/
│   ├── pyproject.toml              # vitallink-core package metadata
│   ├── src/vitallink_core/
│   │   ├── config.py               # YAML loading, Pydantic config & schema validation
│   │   ├── types.py                # Shared domain dataclasses & validation helpers
│   │   ├── logic/                  # Antigen sets, compatibility matrix, T1-T7 proofs
│   │   ├── mechanisms/             # Access rules M0, M1, M2, M3-pool & export/inflow caps
│   │   ├── optimization/           # Local-first allocator, OR-Tools flow network, SciPy MILP oracle
│   │   ├── game_theory/            # Strategies, utility, future exposure, Nash/regret, Grim Trigger
│   │   ├── evaluation/             # Social cost, PoA/PoS, demand fulfillment, cooperation efficiency
│   │   └── simulation/             # Scenario builder, Poisson/CRN demand, E1-E7 runner & verification
│   └── tests/                      # Unit, golden worked-example, property (Hypothesis), MILP oracle tests
├── cli/
│   ├── pyproject.toml              # vitallink-cli (console script: vitallink)
│   ├── src/vitallink_cli/main.py   # Typer commands: run, verify, publish
│   └── tests/                      # End-to-end CLI tests
├── api/
│   ├── pyproject.toml              # vitallink-api package metadata
│   ├── app/
│   │   ├── main.py                 # FastAPI create_app(), /health, CORS, error handlers
│   │   ├── schemas.py              # Typed Pydantic request/response schemas + ErrorResponse
│   │   ├── limits.py               # Request bounds (n<=3, |Omega|<=10) & spawn timeout coordinator
│   │   ├── workers.py              # Picklable core adapter functions & published artifact loader
│   │   └── routers/                # compat.py, clear.py, game.py, repeated.py, scenarios.py, experiments.py
│   └── tests/                      # Schema, router, CORS, isolation, OpenAPI sync & limit tests
├── api-client/
│   ├── openapi.json                # Canonical deterministic FastAPI OpenAPI snapshot
│   ├── scripts/                    # OpenAPI export & TypeScript declaration drift verification
│   └── src/generated/openapi.d.ts  # Auto-generated TypeScript schema declarations
├── experiments/
│   ├── configs/
│   │   ├── baseline_sample.yaml            # Frozen 3-hospital baseline experiment config
│   │   └── custom_hospital_scenario.yaml   # Custom 3-hospital acceptance test scenario
│   └── results/                    # Committed sample runs & CLI output root (Parquet + JSON)
├── frontend/
│   ├── .env.example                # Optional VITE_API_BASE_URL configuration
│   ├── public/data/                # Committed compat_reference.json & baseline_published.json
│   ├── src/
│   │   ├── api/                    # Typed fetch client, React Query hooks & TypeScript exports
│   │   ├── app/                    # Route definitions, metadata sync, theme context, AppShell
│   │   ├── charts/                 # Recharts & custom SVG sensitivity heatmap components
│   │   ├── design/                 # Light-first crimson CSS tokens & accessible UI primitives
│   │   └── features/               # overview, logic-explorer, scenario-lab, network, game-explorer,
│   │                               # repeated-game, results, methodology
│   ├── src/test/                   # Vitest unit & component tests
│   └── e2e/                        # Playwright browser E2E specs
└── docs/
    ├── PROJECT_OVERVIEW.md         # Frozen mathematical specification
    ├── TECH_STACK_AND_ARCHITECTURE.md
    ├── API_CLIENT.md               # CORS policy & TypeScript contract workflow
    └── reports/                    # Phase 1–8F verification reports & visual assets
```

---

## Interactive Frontend & Offline Support

The React + Vite frontend (`frontend/`) exposes six active routes with intentional offline ergonomics so static documentation, methodology proofs, and published research data can be inspected without running FastAPI:

| Route | View | Live API Endpoints | Verified Offline Behavior (API Unreachable) |
|---|---|---|---|
| `/` | **Overview** | `GET /health` | Static problem narrative + conceptual 3-hospital erythrocyte animation + unreachable `/health` indicator |
| `/logic` | **Logic Explorer** | `GET /api/compat` | Prompts **Load Canonical Offline Reference** ([`compat_reference.json`](frontend/public/data/compat_reference.json)) exported from `vitallink-core` |
| `/lab` | **Scenario Lab** | `GET /api/presets`, `POST /api/clear`, `POST /api/scenarios/generate` | Displays explicit offline/waking notice with links to `/methodology` and `/results` (never fabricates flow allocations) |
| `/game` | **Game Explorer** | `POST /api/game/solve`, `POST /api/repeated` | Displays explicit notice (`POST` retries disabled) with links to `/methodology` and `/results` (never fabricates equilibria) |
| `/results` | **Results & Experiments** | `GET /api/experiments`, `GET /api/experiments/{run_id}` | Prompts **Load Offline Static Archive** ([`baseline_published.json`](frontend/public/data/baseline_published.json)) from verified baseline run |
| `/methodology` | **Methodology** | *None (static)* | 100% offline: lazy-loaded KaTeX equations, SVG flow/mechanism diagrams, clinical boundary, and model limitations |

### Verified Interface Previews

Existing visual captures from verification reports in [`docs/reports/assets/`](docs/reports/assets/):

| Overview Hero & Narrative (`/`) | Logic Explorer Matrix & Lattice (`/logic`) |
|---|---|
| ![VitalLink Overview](docs/reports/assets/phase_8a1_light_desktop.png) | ![VitalLink Logic Explorer](docs/reports/assets/phase_8b_light_desktop.png) |

| Scenario Lab & Network Graph (`/lab`) | Game Explorer Payoffs & Equilibria (`/game`) |
|---|---|
| ![VitalLink Scenario Lab](docs/reports/assets/phase_8c_desktop_light.png) | ![VitalLink Game Explorer](docs/reports/assets/phase_8d_desktop_light.png) |

---

## Getting Started (Local Setup)

### Prerequisites

- **Python `3.12`** (pinned in [`.python-version`](.python-version))
- **[`uv`](https://docs.astral.sh/uv/)** (Python workspace & lockfile manager)
- **Node.js `22+`** and **npm** (used by CI and `frontend/` + `api-client/`)
- **No external infrastructure required:** no Docker, database server, Redis, or third-party API keys are needed.

### 1. Clone and Install Dependencies

**Windows (PowerShell):**

```powershell
git clone https://github.com/MD-Irfan19/VitalLink.git
cd VitalLink

# Install locked Python workspace packages (core, cli, api) + dev/test tools
uv sync --locked --package vitallink-core --package vitallink-cli --package vitallink-api --dev

# Install frontend dependencies
Push-Location frontend
npm ci
Pop-Location
```

**macOS / Linux (Bash):**

```bash
git clone https://github.com/MD-Irfan19/VitalLink.git
cd VitalLink

uv sync --locked --package vitallink-core --package vitallink-cli --package vitallink-api --dev
(cd frontend && npm ci)
```

*(Optional)* Install OpenAPI contract-check dependencies if you plan to modify API schemas:

```powershell
Push-Location api-client
npm ci
Pop-Location
```

### 2. Run the Backend & Frontend Locally

Open two terminals in the repository root:

**Terminal 1 — FastAPI Backend (`http://localhost:8000`):**

```powershell
uv run uvicorn app.main:app --app-dir api --reload
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**

```powershell
Push-Location frontend
npm run dev
Pop-Location
```

Then open:

- Interactive UI: `http://localhost:5173`
- FastAPI interactive Swagger docs: `http://localhost:8000/docs`
- FastAPI OpenAPI JSON: `http://localhost:8000/openapi.json`
- Backend health check: `http://localhost:8000/health`

In local development, `frontend/vite.config.ts` proxies `/api` and `/health` requests to `http://localhost:8000`, and `frontend/.env.example` provides optional `VITE_API_BASE_URL` configuration when pointing at another backend host.

### Environment Variables

All environment variables are optional and fall back to safe local defaults:

| Variable | Component | Default Value | Purpose |
|---|---|---|---|
| `VITALLINK_CORS_ORIGINS` | `api` | `http://localhost:5173` | Comma-separated allowed `http://`/`https://` origins (wildcards `*` and paths are rejected at startup) |
| `VITALLINK_MAX_CONCURRENCY` | `api` | `2` | Maximum concurrent process-isolated live computational requests |
| `VITALLINK_TIMEOUT_SECONDS` | `api` | `10.0` | Per-request monotonic deadline (seconds) covering slot wait, spawn, and execution |
| `VITALLINK_RESULTS_DIR` | `api` | `experiments/results` | Root directory scanned for verified, published experiment runs |
| `VITE_API_BASE_URL` | `frontend` | `http://localhost:8000` | Base URL for API calls (set `""` for relative same-origin / Vite proxy paths) |
| `VITE_SITE_URL` | `frontend` | *Unset* | Optional canonical base URL used to emit `<link rel="canonical">` SEO tags |

---

## CLI & Offline Experiment Workflow

Offline experiment runs are orchestrated by `vitallink-cli` (`vitallink`) directly from YAML configurations under `experiments/configs/`. Every verified run writes deterministic Parquet files (`summary.parquet`, `metrics.parquet`, `poa_pos.parquet`, `profile_payoffs.parquet`, `equilibria.parquet`, `repeated_game.parquet`, `sweeps.parquet`, `oracle_checks.parquet`, `compatibility.parquet`, `replicates.parquet`) plus `manifest.json` and `baseline_snapshot.json`.

### Run, Verify, and Publish an Experiment

```powershell
# 1. Run the baseline experiment serially (default) or with spawn multiprocessing
uv run vitallink run experiments/configs/baseline_sample.yaml --run-id demo_local_run
# Optional multiprocessing example:
# uv run vitallink run experiments/configs/baseline_sample.yaml --run-id demo_local_mp --mode multiprocessing --workers 2

# 2. Verify artifact SHA-256 hashes, snapshot integrity, and recomputed deterministic outputs
uv run vitallink verify demo_local_run

# 3. Publish a verified compact JSON bundle (defaults to experiments/results/<run_id>/published.json)
uv run vitallink publish demo_local_run
```

- Pass `--output-dir <path>` to target a custom results directory instead of `experiments/results`.
- Published runs inside `experiments/results` (or `VITALLINK_RESULTS_DIR`) appear automatically in `GET /api/experiments` and the frontend `/results` workspace.

---

## API Reference & Runtime Bounds

Every API response includes `core_version` matching the active `vitallink-core` version, and all `422` validation errors, `500` server errors, and `504` execution timeouts return structured `ErrorResponse` JSON (`api/app/schemas.py`).

| Method & Path | Purpose | Execution & Bounds |
|---|---|---|
| `GET /health` | Service readiness & active `core_version` | Direct synchronous health response |
| `GET /api/compat` | 8×8 ABO/Rh matrix, antigen sets, substitutions, theorems `T1`–`T7` | Direct core lookup |
| `GET /api/presets` | Three deterministic synthetic 3-hospital presets for Scenario Lab | Direct preset builder |
| `POST /api/clear` | Single-scenario local-first + min-cost flow clearing (`M0`, `M1`, `M2`, `M3-pool`) | Process-isolated (`spawn`); `n <= 3`, `10.0s` deadline |
| `POST /api/scenarios/generate` | Reproducible 4-scenario Poisson demand ensemble via `SeedSequence(seed).spawn(4)` | Process-isolated (`spawn`); `2 <= n <= 20`, `0 <= seed <= 2^63 - 1`, `10.0s` deadline |
| `POST /api/game/solve` | Full $3^n$ payoff table, best responses, Nash equilibria, dominance, `M3-opt`, `PoA`/`PoS` | Process-isolated (`spawn`); `n <= 3`, `|Omega| <= 10`, `10.0s` deadline |
| `POST /api/repeated` | Model 4 Grim Trigger $\delta_i^*$, PD validity checks, sucker & security payoffs | Process-isolated (`spawn`); `n <= 3` (and `|Omega| <= 10` in `game` mode), `10.0s` deadline |
| `GET /api/experiments` | List verified, published runs (symlink-protected against directory traversal) | Reads `manifest.json` + `published.json` |
| `GET /api/experiments/{run_id}` | Fetch full published summary bundle & manifest for a run | Returns `404` if missing/unpublished, `422` on unsafe IDs/malformed JSON |

---

## Testing, Contract Verification & Quality Gates

Tests span pure mathematical invariants, golden worked examples, property-based testing (`hypothesis`), independent solver verification (`scipy.optimize.milp` across 500 random instances), CLI integration, FastAPI runtime isolation/CORS/schema validation, OpenAPI-to-TypeScript contract checks, Vitest component tests, and Playwright E2E browser suites.

### Run Checks Locally

**1. Python Core, CLI & API (`core/`, `cli/`, `api/`):**

```powershell
uv run ruff check .
uv run ruff format --check .
uv run mypy
uv run pytest
```

*Note:* The full `pytest` suite runs unit, golden, property, CLI, API, and the 500-instance SciPy MILP oracle suite (expect roughly a few minutes on a laptop because of the MILP oracle checks). For rapid feedback during core or API iteration without running the full MILP oracle suite, run targeted paths such as `uv run pytest core/tests/unit api/tests cli/tests -q`.

**2. OpenAPI Snapshot & Generated TypeScript Contracts (`api-client/`):**

```powershell
Push-Location api-client
npm run check
# Regenerate after schema changes: npm run generate:openapi ; npm run generate:types
Pop-Location
```

**3. Frontend Checks (`frontend/`):**

```powershell
Push-Location frontend
npm run lint
npm run typecheck
npm run build
npm run test:run
# First-time Chromium setup: npx playwright install chromium
npm run test:e2e
Pop-Location
```

### Continuous Integration (`.github/workflows/ci.yml`)

Every push and pull request targeting `main` runs three independent GitHub Actions jobs on `ubuntu-latest`:

- **`core-checks`:** `uv sync --locked`, Ruff lint + format checks, strict `mypy`, and the complete `pytest` suite (including MILP oracle checks).
- **`api-client-checks`:** Verifies `api-client/openapi.json` matches the live FastAPI schema, checks zero drift on generated `api-client/src/generated/openapi.d.ts`, and runs `tsc --noEmit`.
- **`frontend-checks`:** Runs ESLint, strict TypeScript checking, Vite production build, Vitest unit/component tests, and headless Chromium Playwright E2E smoke tests.

---

## Reproducibility & Research Integrity

- **Deterministic Tie-Breaking:** Arc-index cost perturbations in `SimpleMinCostFlow` ensure unique clearing allocations across platforms and OR-Tools invocations.
- **Worker-Count Parity:** Common Random Numbers derive per-replicate RNG streams (`SeedSequence`) keyed deterministically by scenario/hospital/group indices, guaranteeing bit-identical Parquet hashes between serial execution and `spawn` multiprocessing.
- **Immutable Metadata:** Runs store `config_hash`, per-artifact SHA-256 checksums in `manifest.json`, and `baseline_snapshot.json`; `vitallink verify` recomputes outputs directly for deterministic (`N <= 1`) configs and audits manifest, snapshot, schema, and replicate completeness invariants across larger Monte Carlo runs.
- **API Symlink Protection:** `experiments` endpoints validate run IDs strictly and reject symlinked run directories, `manifest.json`, and `published.json` before resolving paths.

---

## Assumptions, Limitations & Scope

1. **Synthetic Data Only:** All blood supplies, reserves, costs, and demand scenarios are synthetic; zero patient records or hospital EHR feeds are ingested.
2. **Simplified Antigen Model:** PRBC compatibility models only `{A, B, RhD}` surface antigens and excludes minor antigens, antibody screens, crossmatching, platelets, plasma, and pediatric rules.
3. **Discrete Strategy Grid:** Hospital offers are restricted to `{0, 0.5, 1}` applied uniformly across blood groups via pure-strategy Nash enumeration and deterministic minimum maximum-regret fallbacks (no continuous offers or mixed-strategy Nash solvers).
4. **No Shelf-Life / Wastage Dynamics:** Units do not expire over the two-period lookahead horizon; leftover stock is evaluated through one-step expected future unmet demand $F_i(L_i)$ without multi-period donor replenishment optimization.
5. **Static Transport & Fixed Reserves:** Inter-hospital unit transport cost matrices $c_{ij}$ and minimum reserve cushions $M_{ig}$ are fixed exogenously per run.
6. **Live API Bounds:** Web UI endpoints bound live clearing and game runs to $n \le 3$ hospitals and $|\Omega| \le 10$ scenarios within a `10s` spawn budget; larger sweeps ($3 \le n \le 5$) run via the offline CLI.

---

## Documentation & Verification Reports

- **Mathematical Specification:** [`docs/PROJECT_OVERVIEW.md`](docs/PROJECT_OVERVIEW.md)
- **Architecture & Phase Plan:** [`docs/TECH_STACK_AND_ARCHITECTURE.md`](docs/TECH_STACK_AND_ARCHITECTURE.md)
- **API Client & CORS Guide:** [`docs/API_CLIENT.md`](docs/API_CLIENT.md)
- **Phase Verification Reports:**
  - [`PHASE_1_VERIFICATION.md`](docs/reports/PHASE_1_VERIFICATION.md) — Logic & Compatibility Engine
  - [`PHASE_2_VERIFICATION.md`](docs/reports/PHASE_2_VERIFICATION.md) — Local-First & Min-Cost Flow + MILP Oracle
  - [`PHASE_3_VERIFICATION.md`](docs/reports/PHASE_3_VERIFICATION.md) — Scenarios, Cost Attribution, Utilities & Future Exposure
  - [`PHASE_4_VERIFICATION.md`](docs/reports/PHASE_4_VERIFICATION.md) — Strategic Game, Pure Nash, PoA/PoS & Benchmarks
  - [`PHASE_5_VERIFICATION.md`](docs/reports/PHASE_5_VERIFICATION.md) — Indefinitely Repeated Game & Grim Trigger
  - [`PHASE_6_VERIFICATION.md`](docs/reports/PHASE_6_VERIFICATION.md) — Monte Carlo CRN, Multiprocessing, CLI & Verification
  - [`PHASE_7_VERIFICATION.md`](docs/reports/PHASE_7_VERIFICATION.md) — FastAPI, Process Isolation, CORS & OpenAPI TypeScript Contracts
  - [`PHASE_8A_VERIFICATION.md`](docs/reports/PHASE_8A_VERIFICATION.md) · [`PHASE_8A_1_VERIFICATION.md`](docs/reports/PHASE_8A_1_VERIFICATION.md) · [`PHASE_8B_VERIFICATION.md`](docs/reports/PHASE_8B_VERIFICATION.md) · [`PHASE_8C_VERIFICATION.md`](docs/reports/PHASE_8C_VERIFICATION.md) · [`PHASE_8D_VERIFICATION.md`](docs/reports/PHASE_8D_VERIFICATION.md) · [`PHASE_8E_VERIFICATION.md`](docs/reports/PHASE_8E_VERIFICATION.md) · [`PHASE_8F_VERIFICATION.md`](docs/reports/PHASE_8F_VERIFICATION.md) — Frontend Phases 8A–8F
