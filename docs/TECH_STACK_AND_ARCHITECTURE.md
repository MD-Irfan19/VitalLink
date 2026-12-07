# VitalLink: Tech Stack, Architecture and Phase Plan

**Project:** Inter-Hospital Blood Inventory Sharing (see `PROJECT_OVERVIEW.md` for the frozen mathematics)
**Goal of this document:** decide *how* to build the math, and in *what order*

> **Rule 1:** The math is the product. The dashboard is the showcase.
> **Rule 2:** No frontend work starts until the math core passes its golden tests, oracle checks and property tests.
> **Rule 3:** Heavy computation runs **offline**. The website reads results. Only small single-scenario runs are live.

---

## Contents

1. [Decisions at a glance](#1-decisions-at-a-glance)
2. [Tech stack](#2-tech-stack)
3. [System architecture](#3-system-architecture)
4. [Repository structure](#4-repository-structure)
5. [Core contracts (types and function signatures)](#5-core-contracts)
6. [Notation to code mapping](#6-notation-to-code-mapping)
7. [Solver implementation notes](#7-solver-implementation-notes)
8. [Testing strategy](#8-testing-strategy)
9. [Data artifacts and reproducibility](#9-data-artifacts-and-reproducibility)
10. [API surface](#10-api-surface)
11. [Frontend design brief](#11-frontend-design-brief)
12. [Phase plan overview](#12-phase-plan-overview)
13. [Standard final-response report format](#13-standard-final-response-report-format)
14. [Phase 0 to Phase 9 (detailed)](#14-detailed-phases)
15. [Deployment](#15-deployment)
16. [Global do-NOT-implement list](#16-global-do-not-implement-list)
17. [Definition of done](#17-definition-of-done)
18. [Risks and fallbacks](#18-risks-and-fallbacks)

---

## 1. Decisions at a glance

| Topic | Decision | Why |
|---|---|---|
| Positioning | Course project **and** portfolio piece | Frontend stays heavy, but only after the math is verified |
| Backend language | Python 3.12+ | Best ecosystem for OR-Tools, NumPy, Pandas |
| Math core | Standalone installable package, **no web dependencies** | Notebooks, CLI, tests and API all call identical code |
| Min-cost flow | Google OR-Tools `SimpleMinCostFlow` | Integer capacities and costs, integral optimal flows |
| Independent oracle | `scipy.optimize.milp` | Second solver for cross-checking optimal costs |
| API | FastAPI, thin wrapper over the core | Typed contracts, OpenAPI, easy deployment |
| Frontend | React + TypeScript + Vite + Tailwind | Portfolio-standard stack |
| Persistence | **Files only** (Parquet + JSON). No SQLite | Reproducible, diffable, static-hostable |
| Heavy experiments | Offline CLI, results published as static JSON | No timeouts, site works even if the API sleeps |
| Live interactivity | Single scenario, $n = 3$, small $\Omega$ | Fast enough for sliders |
| Mixed-equilibrium fallback | $\varepsilon$-equilibrium (minimum regret) for $n \ge 3$; `nashpy` only for 2-player slices | `nashpy` handles two players only |
| Phase order | Scenarios and local-first **before** the game engine; API phase before frontend | Fixes the dependency problem in the original order |

---

## 2. Tech stack

### 2.1 Backend and math

| Tool | Role | Notes |
|---|---|---|
| Python 3.12+ | Language | Pin the minor version in `pyproject.toml` |
| `ortools` | Min-cost flow | `SimpleMinCostFlow`, integer costs only |
| `numpy` | Demand sampling, vectorized metrics | Seeded `Generator` objects only |
| `pandas` | Result tables, aggregation | |
| `pyarrow` | Parquet read and write | Experiment artifacts |
| `scipy` | `milp` oracle for solver cross-checks | Test-time dependency, also used in CI |
| `nashpy` | Mixed equilibria for 2-player slices | Fallback path only |
| `pydantic` v2 | Config and API schemas | Single source of truth for types |
| `fastapi` + `uvicorn` | API layer | Thin wrapper, no math inside |
| `typer` | CLI for offline experiments | `vitallink run`, `vitallink publish` |
| `pytest`, `hypothesis` | Unit, golden and property tests | |
| `ruff`, `mypy` | Lint, format, type checking | `mypy --strict` on the core package |
| `uv` (or `pip-tools`) | Locked environments | Commit the lockfile |

### 2.2 Frontend

| Tool | Role | Notes |
|---|---|---|
| React + TypeScript + Vite | App shell | Strict TS |
| Tailwind CSS | Styling | Design tokens in one config file |
| `@xyflow/react` (React Flow) | Hospital network, Hasse lattice | Custom nodes and edges |
| Recharts | Bar, line and scatter charts | CIs via custom error-bar layer |
| Custom SVG grid component | Heatmaps (sensitivity sweeps) | Recharts has no native heatmap |
| `react-router` | Multi-page navigation | |
| `zustand` | Lightweight UI state | Scenario Lab state |
| `@tanstack/react-query` | API calls and caching | Retry and cold-start handling |
| `katex` (via `react-katex` or `rehype-katex`) | Render equations in the methodology pages | |
| `framer-motion` (optional) | Transitions | Respect `prefers-reduced-motion` |
| `openapi-typescript` | Generates TS types from the FastAPI OpenAPI schema | No hand-written API types |
| Vitest + Testing Library | Component and unit tests | |
| Playwright | End-to-end tests | Smoke tests on key flows |
| ESLint + Prettier | Lint, format | |

### 2.3 Tooling and CI

- **GitHub Actions:** `ruff`, `mypy`, `pytest` (including oracle tests), `vitest`, frontend build, Playwright smoke tests.
- **Pre-commit:** `ruff`, `prettier`, trailing whitespace.
- **Versions:** pin everything via lockfiles. Do not hardcode version numbers into docs; the lockfile is the source of truth.

---

## 3. System architecture

### 3.1 Layers

```mermaid
flowchart TD
  FE["React frontend: story, labs, explorers, results"]
  API["FastAPI: thin wrapper, validation, limits"]
  CORE["vitallink_core: pure Python math package"]
  CLI["CLI: offline experiment runner"]
  ART["Artifacts: Parquet and JSON on disk"]
  STATIC["Static published JSON bundle"]

  subgraph CORE_ENGINES["Inside vitallink_core"]
    LOGIC["logic: antigen predicate, compatibility"]
    OPT["optimization: local-first, flow network, allocator"]
    MECH["mechanisms: M0, M1, M2, M3 access rules"]
    GAME["game_theory: utilities, future exposure, equilibria, repeated game"]
    SIM["simulation: demand, scenarios, experiments"]
    EVAL["evaluation: social cost, metrics, PoA, PoS"]
  end

  FE -->|"live single-scenario calls"| API
  FE -->|"reads"| STATIC
  API --> CORE
  CLI --> CORE
  CORE --- CORE_ENGINES
  CLI --> ART
  ART -->|"publish step"| STATIC
```

### 3.2 Two data paths (the most important architectural decision)

```mermaid
flowchart LR
  subgraph OFFLINE["Offline path: heavy"]
    E1["Experiment config"] --> E2["CLI run: 3^n profiles x many scenarios, parallel"]
    E2 --> E3["Parquet tables and manifest"]
    E3 --> E4["publish: compact JSON bundle"]
  end
  subgraph LIVE["Live path: light"]
    L1["Scenario Lab controls"] --> L2["POST clear or solve, n = 3"]
    L2 --> L3["Allocation and equilibria JSON"]
  end
  E4 --> SITE["Deployed frontend"]
  L3 --> SITE
```

- **Offline path:** full sweeps, Monte Carlo, sensitivity grids. Results are immutable files tagged with config hash, seed and git commit.
- **Live path:** one scenario, three hospitals, a handful of scenarios in $\Omega$. Must respond in well under a second so sliders feel instant.
- **Static-first:** the Results, Mechanisms and Methodology pages work from the static bundle alone. If the backend is asleep (free-tier cold start), only the live Lab degrades, and it shows a clear "waking up" state.

### 3.3 Dependency rules (enforce in code review)

1. `logic` imports nothing from the other engines.
2. `optimization` imports only `logic`.
3. `mechanisms` imports `logic` and `optimization`.
4. `game_theory` imports `mechanisms`, `simulation` types and `logic`.
5. `evaluation` imports `game_theory`.
6. `api` and `cli` import the core. **The core never imports `api` or `cli`.**
7. The frontend talks only to the API and the static bundle.

---

## 4. Repository structure

```text
vitallink/
├── README.md
├── docs/
│   ├── PROJECT_OVERVIEW.md
│   ├── TECH_STACK_AND_ARCHITECTURE.md
│   └── decisions/                  # short ADRs for any deviation from the frozen spec
├── core/                           # installable package: no web dependencies
│   ├── pyproject.toml
│   ├── src/vitallink_core/
│   │   ├── types.py                # dataclasses / pydantic models
│   │   ├── config.py               # config schema and loaders
│   │   ├── logic/
│   │   │   └── compatibility.py    # antigen sets, predicate, matrix, penalties
│   │   ├── optimization/
│   │   │   ├── local_first.py      # Step 0 exact-match local allocation
│   │   │   ├── flow_network.py     # builds the OR-Tools network
│   │   │   ├── allocator.py        # solves, decodes flows to Allocation
│   │   │   └── oracle_milp.py      # scipy milp cross-check (used by tests)
│   │   ├── mechanisms/
│   │   │   └── access_rules.py     # M0, M1, M2, M3 behind one interface
│   │   ├── game_theory/
│   │   │   ├── strategies.py       # profile enumeration
│   │   │   ├── future_exposure.py  # F_i and caching
│   │   │   ├── utility.py          # cost attribution, U_i, EU_i
│   │   │   ├── equilibrium.py      # pure NE, strict/weak, epsilon fallback
│   │   │   └── repeated_game.py    # delta thresholds and validity checks
│   │   ├── simulation/
│   │   │   ├── demand.py           # Poisson draws with surge multipliers
│   │   │   ├── scenarios.py        # finite Omega builders
│   │   │   └── experiments.py      # sweeps, common random numbers
│   │   └── evaluation/
│   │       ├── social_cost.py      # one shared definition
│   │       └── metrics.py          # DFR, UD, CE, PoA, PoS
│   └── tests/
│       ├── golden/                 # worked-example fixtures
│       ├── unit/
│       ├── property/               # hypothesis
│       └── oracle/                 # MILP cross-checks
├── api/
│   ├── pyproject.toml
│   └── app/
│       ├── main.py
│       ├── routers/                # compat, clear, game, repeated, experiments
│       ├── schemas.py              # re-exports core pydantic models
│       └── limits.py               # n, |Omega|, timeout guards
├── cli/
│   └── vitallink_cli/              # run, publish, verify commands
├── experiments/
│   ├── configs/                    # YAML experiment definitions
│   └── results/                    # Parquet + manifest.json (git-ignored or LFS)
├── frontend/
│   ├── package.json
│   ├── public/data/                # published static JSON bundle
│   └── src/
│       ├── app/                    # router, layout, providers
│       ├── api/                    # generated types + query hooks
│       ├── design/                 # tokens, primitives
│       ├── features/
│       │   ├── logic-explorer/
│       │   ├── scenario-lab/
│       │   ├── network/
│       │   ├── game-explorer/
│       │   ├── repeated-game/
│       │   ├── results/
│       │   └── methodology/
│       ├── charts/
│       └── lib/
└── .github/workflows/
```

---

## 5. Core contracts

All types are immutable. All money and cost values are **integers** after scaling.

```python
# types.py (shapes, not final code)
BloodGroup = Literal["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]

@dataclass(frozen=True)
class HospitalState:
    hospitals: tuple[str, ...]                     # H
    inventory: Mapping[tuple[str, BloodGroup], int]   # I[i][g]
    reserve: Mapping[tuple[str, BloodGroup], int]     # M[i][g]
    transport_cost: Mapping[tuple[str, str], int]     # c[i][j], symmetric
    replenishment: Mapping[tuple[str, BloodGroup], int]  # rho[i][g], default 0

@dataclass(frozen=True)
class Scenario:
    demand: Mapping[tuple[str, BloodGroup], int]   # q[i][r] for this omega
    probability: float                              # P(omega)

@dataclass(frozen=True)
class Weights:
    lambda_s: int; lambda_t: int; lambda_p: int; eta_bar: int
    # per-hospital: alpha_i, beta_i, gamma_i, eta_i default to the system weights
    theta: float = 0.5                              # sender share of transport cost

@dataclass(frozen=True)
class Allocation:
    local_first: Mapping[...]       # y0
    local_subs: Mapping[...]        # y
    transfers: Mapping[...]         # x[i][j][g][r]
    unmet: Mapping[...]             # s[i][r]
    leftover: Mapping[...]          # L[i][g]
    objective: int                  # Z
```

### The one interface everything shares

```python
class AccessRule(Protocol):
    name: str                       # "M0", "M1", "M2", "M3"
    def inflow_cap(self, a_j: float, q_hat_jr: int) -> int: ...
    def transfers_allowed(self) -> bool: ...

def clear(state: HospitalState, scenario: Scenario, a: StrategyProfile,
          rule: AccessRule, weights: Weights) -> Allocation: ...
```

- `clear` performs: local-first, cap computation, network build, solve, decode.
- It is **pure**: same inputs, same output, byte for byte.

### Other key signatures

```python
compatible(g: BloodGroup, r: BloodGroup) -> bool
substitution_penalty(g, r, kappa: int) -> int | None      # None if incompatible

expected_utility(state, omega_set, a, rule, weights) -> Mapping[str, float]   # EU_i(a)
future_exposure(i: str, leftover_i: Mapping[BloodGroup, int], omega_set) -> float  # F_i, cached

enumerate_profiles(hospitals, levels=(0, 0.5, 1)) -> Iterator[StrategyProfile]
find_pure_nash(payoffs: PayoffTable) -> list[Equilibrium]   # with strict/weak flags
min_regret_profile(payoffs) -> tuple[StrategyProfile, float]   # epsilon fallback

social_cost(allocation, weights) -> int
price_of_anarchy(payoffs, social_costs, equilibria) -> float | AbsoluteGap

grim_trigger_threshold(u_T, u_C, u_P) -> float
repeated_game_report(payoffs, target, punishment) -> ThresholdReport  # includes validity checks
```

---

## 6. Notation to code mapping

| Math | Code | Notes |
|---|---|---|
| $I_{ig}$ | `inventory[(i, g)]` | |
| $M_{ig}$ | `reserve[(i, g)]` | |
| $q^{\omega}_{ir}$ | `scenario.demand[(i, r)]` | |
| $\hat I_{ig}$, $\hat q_{ir}$ | `residual_stock`, `residual_demand` | Output of `local_first` |
| $E_{ig}(a_i)$ | `export_cap(a_i, resid_stock, reserve)` | `floor(a * max(0, I_hat - M))` |
| $V_{jr}(a_j)$ | `rule.inflow_cap(a_j, q_hat)` | M1 returns `q_hat`, M2 returns `floor(a*q_hat)` |
| $x_{ijgr}$ | `transfers[(i, j, g, r)]` | |
| $y_{igr}$ | `local_subs[(i, g, r)]` | |
| $s_{ir}$ | `unmet[(i, r)]` | |
| $L_{ig}$ | `leftover[(i, g)]` | Includes $\rho_{ig}$ |
| $F_i$ | `future_exposure(...)` | |
| $\lambda_s, \lambda_t, \lambda_p$ | `weights.lambda_s/t/p` | |
| $\theta$ | `weights.theta` | |
| $a_i$ | `profile[i]` | Values in `{0.0, 0.5, 1.0}` |

---

## 7. Solver implementation notes

### 7.1 Network construction (`flow_network.py`)

Node types for each hospital $i$, group $g$, recipient group $r$:

| Node | Meaning | Supply or demand |
|---|---|---|
| `S[i,g]` | Residual stock | supply $\hat I_{ig}$ |
| `X[i,g]` | Export hub | 0 |
| `T[j,r]` | Inflow gate | 0 |
| `D[i,r]` | Residual demand | demand $\hat q_{ir}$ |
| `Z` | Dummy shortage source | supply $\sum \hat q$ |
| `W` | Dummy retained sink | demand $\sum \hat I$ |

Arcs (created **only** if `compatible(g, r)`):

| Arc | Capacity | Unit cost |
|---|---|---|
| `S[i,g] → D[i,r]` (local substitution) | $\hat I_{ig}$ | $\lambda_p\, p_{gr}$ |
| `S[i,g] → X[i,g]` | $E_{ig}(a_i)$ | 0 |
| `X[i,g] → T[j,r]`, $j \ne i$ | $E_{ig}(a_i)$ | $\lambda_t c_{ij} + \lambda_p p_{gr}$ |
| `T[j,r] → D[j,r]` | $V_{jr}(a_j)$ | 0 |
| `S[i,g] → W` | $\hat I_{ig}$ | 0 |
| `Z → D[i,r]` | $\hat q_{ir}$ | $\lambda_s$ |
| `Z → W` | large | 0 |

For M0, create no `X` or `T` nodes at all.

### 7.2 Integer costs and tie-breaking

1. Scale every cost to an integer.
2. Choose $\lambda_s$ strictly greater than $(\sum \hat q)(\lambda_t c_{\max} + \lambda_p p_{\max})$, so shortage-first holds.
3. For deterministic output, multiply every arc cost by a constant $K$ and add the arc's index. Choose $K$ larger than the largest possible total perturbation (arc count times maximum flow), so the perturbation can never change which solutions are optimal, only which optimal solution is returned.
4. Divide out $K$ when reporting $Z$.

### 7.3 Decoding

- Read arc flows after solving.
- Assert flow conservation and compatibility before returning (cheap, catches wiring bugs).
- Compute `unmet`, `leftover`, `TC`, `SC` from decoded flows, never from solver internals.

### 7.4 Oracle (`oracle_milp.py`)

Model the same problem as a MILP with `scipy.optimize.milp` using variables $y, x, s$ and constraints C1 to C5. Tests compare the **optimal objective value** (not the flow itself, since ties differ) on random small instances.

### 7.5 What OR-Tools cannot do

`SimpleMinCostFlow` has no side constraints. Any constraint coupling several arcs (for example a total inflow cap across blood groups) cannot be added. If the formulation ever needs one, switch that model to an LP or CP-SAT. The current formulation avoids this by design.

---

## 8. Testing strategy

| Layer | Tool | What it proves |
|---|---|---|
| **Golden tests** | `pytest` fixtures | The worked example reproduces exactly: open access unmet = 15, 9, 3; reciprocity ($a_A = 1$) unmet = 15, 8, 3 |
| **Unit tests** | `pytest` | Each function behaves on hand-checked cases |
| **Property tests** | `hypothesis` | Invariants hold on random inputs (below) |
| **Oracle tests** | `scipy.milp` | Flow solver's optimal cost equals the MILP's on random instances |
| **Brute-force tests** | plain Python | Equilibria match exhaustive deviation checks |
| **Regression snapshots** | JSON snapshots | Published results do not drift silently |
| **Frontend** | Vitest, Testing Library | Components render the right numbers |
| **End-to-end** | Playwright | Core user journeys work |

### Property-test invariants (flow)

- No flow on incompatible pairs.
- Outflow of $(i, g)$ never exceeds its stock.
- Exports never exceed $E_{ig}$; inflows never exceed $V_{jr}$.
- Demand balance holds exactly.
- A hospital with enough identical-group stock always serves all of its own demand.
- All values are integers.
- Same input gives identical output.
- With every $a_j = 1$, M1 and M2 produce identical allocations.
- Raising any $a_i$ never increases total unmet demand under M1 (more capacity cannot hurt the optimizer).

### Property-test invariants (game and logic)

- $F_i$ is non-increasing in each leftover stock level.
- Compatibility is reflexive, antisymmetric, transitive on all 64 pairs, with exactly 27 true entries.
- A returned Nash equilibrium has zero profitable unilateral deviation.
- $\mathrm{PoA} \ge \mathrm{PoS} \ge 1$ whenever defined.

**Cumulative rule:** every phase must leave all earlier tests green. CI blocks merges otherwise.

---

## 9. Data artifacts and reproducibility

### 9.1 Reproducibility rules

- Every random draw comes from a seeded `numpy.random.Generator`.
- **Common random numbers:** every mechanism and profile in an experiment uses the same demand draws.
- Every run writes a `manifest.json`:

```json
{
  "run_id": "2026-12-07T10-15-00_baseline_n3",
  "config_hash": "sha256:...",
  "git_commit": "abc1234",
  "seed": 20261207,
  "n_hospitals": 3,
  "n_scenarios": 2000,
  "mechanisms": ["M0", "M1", "M2", "M3-pool", "M3-opt"],
  "core_version": "0.1.0",
  "created_at": "2026-12-07T10:15:00Z"
}
```

### 9.2 Result tables (Parquet)

| Table | Key columns |
|---|---|
| `profile_payoffs` | `mechanism, profile, hospital, expected_utility, ci_low, ci_high` |
| `equilibria` | `mechanism, profile, strict, social_cost` |
| `metrics` | `mechanism, scenario_id, dfr, unmet, tc, sc, retained, social_cost` |
| `summary` | `mechanism, metric, mean, ci_low, ci_high` |
| `poa_pos` | `mechanism, poa, pos, absolute_gap, n_equilibria` |
| `repeated_game` | `punishment_profile, hospital, u_T, u_C, u_P, delta_star, valid` |
| `sweeps` | `parameter, value, mechanism, metric, mean, ci_low, ci_high` |

### 9.3 Publish step

`vitallink publish <run_id>` converts selected tables into small JSON files under `frontend/public/data/`, with a version field the frontend checks. The frontend never reads Parquet.

---

## 10. API surface

All schemas come from the core's Pydantic models. The frontend generates TypeScript types from the OpenAPI document.

| Method and path | Purpose | Limits |
|---|---|---|
| `GET /health` | Liveness, core version | |
| `GET /api/compat` | Matrix, antigen sets, derivation traces, theorem statuses | Static |
| `POST /api/clear` | Clear one scenario for a given profile and access rule | $n \le 3$ |
| `POST /api/game/solve` | Payoff table, equilibria, social costs for a small $\Omega$ | $n \le 3$, $\lvert\Omega\rvert \le 10$ |
| `POST /api/repeated` | $\delta^{*}$ report from supplied or computed payoffs | |
| `POST /api/scenarios/generate` | Build a scenario set from surge settings and a seed | |
| `GET /api/experiments` | List published runs | |
| `GET /api/experiments/{run_id}` | Run manifest and summary | |

Rules:
- Input validation rejects anything over the limits with a `422` and a readable message.
- Every endpoint has a server-side timeout.
- Responses include the `core_version` so the frontend can detect a stale static bundle.
- CORS is restricted to the deployed frontend origin and localhost.

---

## 11. Frontend design brief

The frontend is the portfolio showcase, so it gets real design effort, but **after** the math is verified.

### 11.1 Pages

| Page | Purpose | Data source |
|---|---|---|
| **Story (landing)** | The conflict in 60 seconds: a shortage, a surplus, a dilemma. Animated hero of the three-hospital network | Static |
| **Logic Explorer** | 8×8 compatibility matrix, click a cell to see the derivation ($\mathrm{Ant}(g) \subseteq \mathrm{Ant}(r)$), Hasse lattice, theorem cards T1 to T7 | `/api/compat` or static |
| **Scenario Lab** | Configure hospitals, stock, reserves, demand surge; toggle each hospital's $a_i$ and access rule; see transfers, shortages and costs update live | Live API |
| **Game Explorer** | The $3^n$ profile table, best-response highlighting, Nash equilibria marked, a 3×3 payoff slice for any two hospitals with the third fixed | Live API (n = 3) |
| **Mechanisms** | M0, M1, M2, M3 compared side by side with confidence intervals | Static |
| **Repeated Game** | Sliders for $\delta$ and payoffs, threshold marker, Grim Trigger state diagram, validity badges | Live or static |
| **Results and Sensitivity** | PoA and PoS, sensitivity heatmaps over reserves, $\theta$, transport cost, surge size, $\eta$ | Static |
| **Methodology** | The models with KaTeX equations, the diagrams, assumptions, limitations, clinical boundary | Static |

### 11.2 Key interactions

- **Network view (React Flow):** hospitals as nodes sized by stock; transfer edges with width proportional to units and color by donor group; hover shows $x_{ijgr}$ and cost; a side panel lists shortages.
- **Strategy toggles:** three-way switch per hospital (0, 0.5, 1). Each change re-clears and animates the edge changes.
- **"What changed?" diff:** after any toggle, show the delta in unmet demand, transport cost and each hospital's utility.
- **Equilibrium finder:** one button that runs the enumeration and highlights the equilibria in the profile table.
- **Honest labelling:** every chart states whether values are illustrative, simulated or equilibrium results. Never imply a result before it is computed.

### 11.3 Quality bar

| Area | Target |
|---|---|
| Accessibility | Keyboard-operable controls, labelled inputs, sufficient contrast, `prefers-reduced-motion` respected |
| Responsive | Usable at phone width; network view degrades to a list on small screens |
| Performance | Lighthouse performance and accessibility scores of 90 or higher on the static pages |
| States | Loading, empty, error and "backend waking up" states on every live component |
| Theming | Light and dark, from design tokens |
| Math rendering | KaTeX only on Methodology and tooltips, lazy-loaded |

---

## 12. Phase plan overview

The original order is amended in two ways: scenarios and local-first now precede the game engine, and an API phase now precedes the frontend. The frontend is split into sub-phases because it is the largest block.

```mermaid
flowchart LR
  P0["P0 Spec freeze and golden tests"] --> P1["P1 Compatibility engine"]
  P1 --> P2["P2 Local-first and min-cost flow"]
  P2 --> P3["P3 Scenarios, utilities, future exposure"]
  P3 --> P4["P4 Game engine and social cost"]
  P4 --> P5["P5 Repeated game"]
  P4 --> P6["P6 Monte Carlo and sweeps"]
  P5 --> P6
  P6 --> P7["P7 API and data contracts"]
  P7 --> P8["P8 Frontend, sub-phases 8A to 8F"]
  P8 --> P9["P9 Integration, deployment, portfolio packaging"]
```

| Phase | Work | Size | Gate to pass before moving on |
|---|---|---|---|
| **P0** | Spec freeze, repo, config schema, golden fixtures | S | Worked-example fixtures encoded and failing for the right reason |
| **P1** | Compatibility engine | S | 27 pairs, T1 to T7 on all 64 pairs |
| **P2** | Local-first and min-cost flow, M0 to M2, MILP oracle | L | Golden numbers reproduced, oracle matches, deterministic |
| **P3** | Demand scenarios, cost attribution, utilities, $F_i$ | M | $F_i$ monotone, utilities hand-verified |
| **P4** | Game engine, equilibria, social cost, PoA, PoS | M | Brute-force equilibrium checks pass, H1 test run |
| **P5** | Repeated game | S | Validity checks, teaching payoffs give 0.4 |
| **P6** | Monte Carlo, experiment runner, sweeps, artifacts | M | Reproducible runs, CIs, E1 to E7 complete |
| **P7** | FastAPI layer, generated TS types, limits | S | Contract tests, limits enforced |
| **P8** | Frontend (8A to 8F) | XL | Each sub-phase checklist passes |
| **P9** | Integration, deployment, README, case study | M | End-to-end demo from a clean clone |

---

## 13. Standard final-response report format

At the end of every phase (or every implementation session), the implementer produces this report. Each phase below lists the **extra** fields it must include.

```text
PHASE <n>: <name>  --  STATUS: PASS | PARTIAL | FAIL

1. What was implemented
   - <file>: <one-line purpose>

2. What was deliberately NOT implemented
   - <item from the phase's do-NOT list, confirmed untouched>

3. Tests
   - New tests added: <count, by layer>
   - Full suite: <passed/failed/skipped>
   - Regression (earlier phases): <green/red, list any red>

4. Manual verification checklist
   - [x] / [ ] each item from the phase checklist, with the observed value

5. Deviations from the spec
   - <none | description + ADR link>

6. Known limitations and open questions
   - <items>

7. Numbers to record (for the next phase's regression fixtures)
   - <key outputs, seeds, hashes>
```

---

## 14. Detailed phases

Every phase has: goal, deliverables, tasks, tests, completion condition, do-NOT list, manual checklist, regression checks, report additions.

---

### Phase 0: Spec freeze, repo setup, golden fixtures

**Goal:** make the math executable on paper before any solver exists, so every later phase has a target to hit.

**Deliverables**
- Repository skeleton from §4, CI running (lint, type-check, empty test suites green).
- `core/tests/golden/worked_example.json` encoding the overview doc's three-hospital example.
- `config.py` with Pydantic models for hospitals, weights, scenarios and experiments, plus a sample YAML.
- `docs/decisions/` with the ADR template.

**Tasks**
1. Initialize the monorepo, `uv` environments, lockfiles, pre-commit.
2. Write the config schema; validate the sample config.
3. Encode the worked example as fixtures:
   - Stock O+: A = 30, B = 5, C = 15. Demand: A = 10, B = 20, C = 12. Reserves: $M_A = 8$, $M_C = 5$, $M_B = 0$.
   - Expected residuals: $\hat I = (20, 0, 3)$, $\hat q = (0, 15, 0)$.
   - Expected export caps at $a=1$: $E_A = 12$, $E_C = 0$.
   - Expected unmet at B, open access, $a_A = 0 / 0.5 / 1$: **15 / 9 / 3**.
   - Expected unmet at B, reciprocity, $a_A = 1$, $a_B = 0 / 0.5 / 1$: **15 / 8 / 3**.
4. Mark the golden tests as expected-fail until P2.

**Tests:** config validation (valid and invalid cases); fixture loads.

**Completion condition:** CI green; golden fixtures exist and are reviewed by hand against `PROJECT_OVERVIEW.md` §11.

**Do NOT implement**
- Any solver, game, or simulation code.
- Any API or frontend code.
- Any new modelling idea. Deviations require an ADR first.

**Manual verification checklist**
- [ ] Re-derive the golden numbers by hand and confirm they match the fixtures.
- [ ] Sample config loads; a config with a negative stock is rejected.
- [ ] CI runs on a fresh clone.

**Regression checks:** none (first phase).

**Report additions:** the exact golden values and the CI run link.

---

### Phase 1: Compatibility engine (logic)

**Goal:** derive compatibility from the antigen-set predicate and verify every theorem.

**Deliverables**
- `logic/compatibility.py`: antigen sets, `compatible`, `compat_matrix`, `substitution_penalty`, derivation traces.

**Tasks**
1. Represent each group as a `frozenset` of `{"A", "B", "RhD"}`.
2. Implement `compatible(g, r)` as `ant(g) <= ant(r)`, literally the subset predicate.
3. Derive the 8×8 matrix from the predicate. Do **not** hard-code it.
4. Implement `substitution_penalty(g, r, kappa)` = $\kappa\,(n(r) - n(g))$ for compatible $g \ne r$, 0 for $g = r$, `None` for incompatible.
5. Implement `derivation(g, r)` returning a structured trace: the antigens of $g$, the antigens of $r$, the missing antigen (if any), and the verdict. The frontend will display this later.
6. Write tests for T1 to T7.

**Tests**
- T7: exactly 27 true entries.
- T1, T2, T3 over all 64 pairs (T2 over all 512 triples).
- T4, T5, T6 as named tests.
- Penalty: O− to AB+ equals $3\kappa$; O+ to A+ equals $\kappa$; identical groups 0.
- Hard-coded reference matrix from the overview doc compared against the derived one, as an independent check.

**Completion condition:** all of the above green; `mypy --strict` clean.

**Do NOT implement**
- Anything beyond ABO/Rh (no Kell, no Duffy, no antibody screening).
- Non-PRBC components.
- Flow or game code.

**Manual verification checklist**
- [ ] Print the derived matrix and compare to the matrix in `PROJECT_OVERVIEW.md` by eye.
- [ ] Confirm O− row is all true and the AB+ column is all true.
- [ ] Confirm no Rh+ row is true in an Rh− column.
- [ ] Confirm the derivation trace for A+ to O− names `A` and `RhD` as the missing antigens.

**Regression checks:** Phase 0 suite green.

**Report additions:** the printed matrix and the penalty table for $\kappa = 1$.

---

### Phase 2: Local-first and min-cost flow engine

**Goal:** a correct, deterministic, oracle-verified allocator for mechanisms M0, M1, M2 and the M3-pool variant.

**Deliverables**
- `optimization/local_first.py`, `flow_network.py`, `allocator.py`, `oracle_milp.py`.
- `mechanisms/access_rules.py` with M0, M1, M2.
- `clear(...)` as specified in §5.

**Tasks**
1. Implement local-first (Step 0): $y^0_{ig} = \min(I_{ig}, q_{ig})$, residuals.
2. Implement export caps with the floor and the reserve rule, and inflow caps per access rule.
3. Build the network exactly as in §7.1; add the Z and W dummies and the $Z \to W$ slack arc.
4. Implement integer scaling, the $\lambda_s$ bound and deterministic tie-breaking (§7.2).
5. Decode flows; assert conservation and compatibility; compute `unmet`, `leftover`, `TC`, `SC`.
6. Implement M0 as "no transfer arcs", M1 as open access, M2 as reciprocity.
7. Implement the MILP oracle with the same constraints.
8. Remove the expected-fail marks on the golden tests.

**Tests**
- **Golden:** all numbers from P0 reproduce exactly.
- **Property tests:** every invariant in §8 (flow list).
- **Oracle:** on at least 500 random small instances (2 to 4 hospitals, a few groups), optimal objective equals the MILP's.
- **Edge cases:** zero demand; zero stock; reserve larger than stock (export cap 0); all $a = 0$ under M1; single hospital.
- **Determinism:** running twice yields identical `Allocation` objects.
- **Shortage-first:** construct an instance where saving transport would cost one patient; the patient must be served.

**Completion condition:** golden, property and oracle suites green.

**Do NOT implement**
- Utilities, equilibria, social-cost analysis, Monte Carlo.
- Any side-constraint hack to the flow network.
- Blood expiry or aging.
- Caching or parallelism (premature).

**Manual verification checklist**
- [ ] Hand-solve one 2-hospital, 2-group instance and match the allocator's output.
- [ ] Confirm O− is not used for O+ patients when identical stock exists (local and transfer).
- [ ] Confirm a hospital with demand 15, stock 20, reserve 8 serves all 15 of its own patients.
- [ ] Confirm that raising $a_A$ from 0 to 1 weakly reduces total unmet under M1.
- [ ] Confirm M1 equals M2 when all $a_j = 1$.

**Regression checks:** Phases 0 and 1 suites green.

**Report additions:** golden results table, oracle instance count and max objective gap (must be 0), determinism hash of a sample allocation.

---

### Phase 3: Scenarios, cost attribution, utilities, future exposure

**Goal:** turn allocations into hospital utilities, including the retention incentive.

**Deliverables**
- `simulation/demand.py`, `simulation/scenarios.py` (finite $\Omega$ builders).
- `game_theory/future_exposure.py`, `game_theory/utility.py`.

**Tasks**
1. Finite scenario builders: normal, single-hospital surge, multi-hospital surge, single-group surge. Probabilities sum to 1 (validated).
2. Poisson demand sampler with surge multipliers, seeded generator (used fully in P6; unit-tested now).
3. Cost attribution: $TC_i$ with $\theta$ split, $SC_i$ owner-pays, unmet at the hospital. Assert $\sum_i TC_i = TC$ and $\sum_i SC_i = SC$.
4. Leftover stock $L_{ig}$ including $\rho_{ig}$.
5. Future exposure $F_i(L_i)$: for each $\omega' \in \Omega$, solve the local compatibility matching (small flow with no sharing) and average. Cache by `(hospital, leftover vector, omega_set id)`.
6. Utility $U_i(a, \omega) = -(\alpha_i \sum s + \beta_i TC_i + \gamma_i SC_i + \eta_i F_i)$ and $EU_i(a)$.

**Tests**
- Probabilities validation; scenario builders reproducible.
- **Property:** $F_i$ is non-increasing in every leftover stock level (hypothesis).
- **Property:** cost attribution sums match global $TC$ and $SC$.
- **Hand-checked:** a two-hospital example with computed $U_i$ values.
- **Cache:** cached and uncached values identical.
- $\theta = 1$ and $\theta = 0$ extremes shift transport cost entirely to sender or receiver.

**Completion condition:** all green; at least one fully hand-verified utility example in the tests.

**Do NOT implement**
- Equilibrium search, PoA, social optimum.
- Multi-period dynamics beyond the one-step $F_i$.
- Bayesian beliefs, demand forecasting, machine learning.
- Expiry.

**Manual verification checklist**
- [ ] For the worked example, compute $F_A$ by hand for two leftover levels and match the code.
- [ ] Confirm exporting more units never lowers $F_A$.
- [ ] Confirm transport cost sums match across hospitals at $\theta = 0.5$.
- [ ] Confirm a hospital with no shortage and no exports has $U_i$ equal to $-\eta_i F_i$ only.

**Regression checks:** Phases 0 to 2 suites green; golden numbers unchanged.

**Report additions:** the hand-verified utility example (inputs and outputs); cache hit rate on a sample run.

---

### Phase 4: Game engine, social cost, PoA and PoS

**Goal:** enumerate strategy profiles, find equilibria, and measure the efficiency gap.

**Deliverables**
- `game_theory/strategies.py`, `equilibrium.py`.
- `evaluation/social_cost.py`, `metrics.py` (PoA, PoS, core metrics).
- `mechanisms` extended with M3-pool and M3-opt.

**Tasks**
1. Enumerate all $3^n$ profiles; for each, compute $EU_i(a)$ for all hospitals, producing a `PayoffTable`.
2. Pure Nash finder: for each profile and hospital, check all unilateral deviations. Return **all** equilibria with `strict` flags.
3. Social cost $\bar{\mathcal{S}}(a)$ with the common system weights and $\bar\eta$.
4. M3-pool = profile $(1,\dots,1)$ under M1; M3-opt = $\arg\min_a \bar{\mathcal S}(a)$ under M1.
5. PoA and PoS with the zero-denominator fallback to absolute gap.
6. No-pure-equilibrium fallback: compute the profile with minimum maximum regret ($\varepsilon$-equilibrium). For two-player slices, optionally use `nashpy` for mixed equilibria.
7. Write the H1 check: under M1 on the baseline config, is $(0,\dots,0)$ an equilibrium and does retaining weakly dominate?

**Tests**
- Brute-force verifier recomputes equilibria independently; both lists must match.
- Classic games encoded as `PayoffTable` fixtures: Prisoner's Dilemma (unique NE at Retain, Retain), a coordination game (two pure NE), matching pennies (none, so fallback triggers).
- $\mathrm{PoA} \ge \mathrm{PoS} \ge 1$ property test.
- Social optimum is the minimum over all profiles (assert).
- Zero-cost denominator returns the absolute gap.
- Strict vs weak flagging on a game with ties.

**Completion condition:** all green; H1 evaluated and **reported honestly** whatever the answer.

**Do NOT implement**
- Repeated-game logic (P5).
- Monte Carlo (P6); use the finite $\Omega$ only.
- Bayesian games.
- Mixed equilibria for $n \ge 3$ (use $\varepsilon$-equilibrium).

**Manual verification checklist**
- [ ] Print the 27-profile payoff table for the baseline $n = 3$ config and spot-check three rows by hand.
- [ ] Pick one reported equilibrium and manually test each hospital's two alternative strategies.
- [ ] Confirm the social optimum is not worse than the pooled profile.
- [ ] Confirm the PD fixture produces exactly one equilibrium.
- [ ] State the H1 result in the report: confirmed, refuted or mixed. Do not tune parameters to force a result.

**Regression checks:** Phases 0 to 3 suites green; golden numbers unchanged.

**Report additions:** the payoff table, list of equilibria with flags, PoA and PoS, H1 verdict.

---

### Phase 5: Repeated game

**Goal:** compute the discount threshold for sustaining cooperation, from simulated payoffs, with validity checks.

**Deliverables**
- `game_theory/repeated_game.py`.

**Tasks**
1. `grim_trigger_threshold(u_T, u_C, u_P)` = $(u_T - u_C)/(u_T - u_P)$, guarded against division by zero.
2. `repeated_game_report`: choose target profile $a^C$ (default: full sharing, option: social optimum) and punishment profile (a stage equilibrium).
3. For each hospital: $u^C_i = EU_i(a^C)$, $u^T_i = \max_{a_i} EU_i(a_i, a^C_{-i})$, $u^P_i = EU_i(a^P)$.
4. Validity checks per hospital: $u^T > u^C > u^P > u^S$, $2u^C > u^T + u^S$, $u^C > u^P$. Report each as a flag; do not silently skip invalid cases.
5. System threshold $\delta^* = \max_i \delta_i^*$. If several stage equilibria exist, report a threshold for **each** as the punishment; the headline value is the largest (conservative).
6. If $u^T_i \le u^C_i$, report $\delta_i^* \le 0$ with the note that cooperation is already a best response.

**Tests**
- Teaching payoffs $(10, 8, 5)$ give exactly 0.4.
- Boundary: $u^T = u^C$ gives threshold 0.
- Invalid PD ($u^C \le u^P$) is flagged, not crashed.
- Monotonicity: raising $u^T$ raises $\delta^*$.
- Multi-equilibrium case returns one report per punishment profile.

**Completion condition:** all green; report produced for the baseline config.

**Do NOT implement**
- Tit-for-Tat, folk-theorem proofs, or other repeated strategies (optional extensions later).
- Finite-horizon models.
- Any change to the stage-game definition.

**Manual verification checklist**
- [ ] Reproduce $\delta^* = 0.4$ by hand.
- [ ] For the baseline config, read each hospital's $u^T, u^C, u^P$ and recompute $\delta_i^*$ by hand for one hospital.
- [ ] Confirm validity flags match a manual read of the payoff table.

**Regression checks:** Phases 0 to 4 suites green.

**Report additions:** per-hospital payoff quadruples, thresholds, validity flags, which punishment profile gave the headline value.

---

### Phase 6: Monte Carlo, experiment runner, sensitivity sweeps

**Goal:** run experiments E1 to E7 reproducibly and write artifacts.

**Deliverables**
- `simulation/experiments.py`, the CLI (`run`, `publish`, `verify`), result tables per §9.

**Tasks**
1. Monte Carlo layer with common random numbers across all mechanisms and profiles.
2. Experiment runner reading YAML configs; parallelized across profiles with `multiprocessing` or `joblib`.
3. Confidence intervals: mean $\pm\, 1.96 \cdot s/\sqrt{N}$ on every reported metric.
4. Sweeps (E7): reserves $M$, split $\theta$, transport cost level, surge size, future-exposure weight $\eta$. Each sweep varies one parameter at a time, with an optional two-parameter grid.
5. Write `manifest.json` and the Parquet tables.
6. `vitallink verify <run_id>` re-runs a small subset and checks results match the artifact bit for bit.
7. `vitallink publish <run_id>` produces compact JSON for the frontend (versioned).
8. Performance: cache $F_i$; measure runtime for $n = 3$ and $n = 5$ and record it.

**Tests**
- Same seed gives byte-identical tables.
- Different seeds give statistically similar means (loose tolerance).
- Common random numbers: all mechanisms receive the same demand draws (assert).
- CI width shrinks as $N$ grows.
- Publish output matches its JSON schema.
- Experiment E1 to E7 each produce their expected tables.

**Completion condition:** a baseline run for $n = 3$ completes end to end; $n = 5$ completes on the finite $\Omega$ or is documented as out of reach with measured runtime.

**Do NOT implement**
- Any API or frontend work.
- New mechanisms or models.
- Distributed compute, databases, or queues.
- Fitting demand to real data.

**Manual verification checklist**
- [ ] Run the baseline twice with the same seed; confirm identical hashes.
- [ ] Open the Parquet tables and sanity-check 10 rows against a manual `clear` call.
- [ ] Confirm every mechanism row in `metrics` uses the same scenario ids.
- [ ] Confirm PoA and PoS rows match a recomputation from `profile_payoffs`.
- [ ] Confirm published JSON loads and is small (record sizes).

**Regression checks:** Phases 0 to 5 suites green; golden numbers unchanged; a stored snapshot of the baseline summary does not drift.

**Report additions:** runtime table, manifest, summary table, snapshot hash.

---

### Phase 7: API and data contracts

**Goal:** expose the core to the frontend with typed, limited, tested endpoints.

**Deliverables**
- `api/` per §10; OpenAPI schema; generated TypeScript types committed or built in CI.

**Tasks**
1. Implement the routers from §10 as thin wrappers; no math in the API layer.
2. Limits (`limits.py`): $n \le 3$, $\lvert\Omega\rvert \le 10$ for live calls; server-side timeout; clear `422` messages.
3. CORS restricted to the deployed origin and localhost.
4. Generate TS types with `openapi-typescript`; add a CI step that fails if the generated file is stale.
5. Include `core_version` in every response.
6. Add a small "demo presets" endpoint or static file (three named scenarios used by the Lab).

**Tests**
- Contract tests: every endpoint validated against its schema.
- Limit tests: oversize inputs rejected.
- Parity test: API results equal direct core calls for the golden example.
- Timeout test with a deliberately slow input.
- Latency check: `POST /api/clear` for $n = 3$ responds in well under a second locally; record p50 and p95.

**Completion condition:** contract, limit and parity tests green; types generated.

**Do NOT implement**
- Authentication, user accounts, rate-limiting infrastructure beyond simple guards.
- Any database or background job queue.
- Any math in the API layer.
- WebSockets (not needed).

**Manual verification checklist**
- [ ] Call `/api/clear` with the worked example and confirm 15 / 9 / 3.
- [ ] Call it with $n = 4$ and confirm a readable `422`.
- [ ] Open `/docs` and confirm every endpoint is documented.
- [ ] Confirm the generated TS types compile in the frontend project.

**Regression checks:** Phases 0 to 6 suites green.

**Report additions:** latency table, list of endpoints, OpenAPI hash.

---

### Phase 8: Frontend (sub-phases 8A to 8F)

**Goal:** a polished, honest, interactive showcase of the verified math.

**Global frontend do-NOT list**
- No math in the browser beyond display formatting. The server computes; the client renders.
- No hand-written API types; use the generated ones.
- No `localStorage` dependence for core functionality.
- No claim of results that are not in the published bundle or a live response.
- No heavy UI frameworks beyond the stack in §2.

#### 8A: Foundation and design system

**Deliverables:** Vite app, routing, layout, design tokens (colors, type scale, spacing), light and dark themes, API client with React Query, error and loading primitives, the "backend waking up" state.

**Tasks:** build primitives (button, card, tabs, toggle group, tooltip, table, badge); set up generated types; set up Vitest and Playwright.

**Tests:** primitive render tests; theme toggle test; API client retry test with a mocked cold start.

**Manual checklist**
- [ ] Light and dark themes both pass a contrast check.
- [ ] Keyboard-only navigation reaches every control.
- [ ] Simulated slow API shows the "waking up" state.

#### 8B: Logic Explorer

**Deliverables:** 8×8 matrix, derivation panel, Hasse lattice (React Flow), theorem cards T1 to T7 with status badges.

**Tasks:** matrix with hover and click; derivation trace rendering with the missing antigen highlighted; lattice with donor-to-recipient arrows; theorem cards with the proof sketches from `PROJECT_OVERVIEW.md`.

**Tests:** matrix renders 27 filled cells; clicking A+ to O− shows the missing antigens; lattice has 8 nodes and 12 edges.

**Manual checklist**
- [ ] 27 filled cells counted by eye.
- [ ] O− row and AB+ column are fully filled.
- [ ] Derivation text is correct for three hand-picked pairs.

#### 8C: Scenario Lab and network view

**Deliverables:** configuration panel, strategy toggles, access-rule switch, React Flow network with transfer edges, shortage panel, "what changed?" diff.

**Tasks:** state store (zustand); debounced calls to `/api/clear`; edge width and color encodings; animated transitions that respect reduced motion; presets (the worked example and two others).

**Tests:** preset loads the worked example and displays unmet = 15 / 9 / 3 as $a_A$ is toggled; diff panel shows the right deltas; error state on API failure.

**Manual checklist**
- [ ] Toggling $a_A$ reproduces the golden numbers exactly.
- [ ] Switching M1 to M2 changes B's received units as computed in `PROJECT_OVERVIEW.md` §11.
- [ ] Network degrades to a readable list at phone width.

#### 8D: Game Explorer

**Deliverables:** 27-profile table, equilibrium highlighting, best-response indicators, 3×3 payoff slice, strict and weak badges, PoA and PoS display for the loaded scenario set.

**Tasks:** call `/api/game/solve`; sortable and filterable table; slice selector (choose two hospitals, fix the third); best-response arrows; link from a profile row to the Lab with that profile loaded.

**Tests:** table has 27 rows for $n = 3$; known fixture game highlights the right equilibria; slice view matches the table values.

**Manual checklist**
- [ ] Equilibria shown match the API's list.
- [ ] Clicking a profile loads it into the Lab and the numbers agree.
- [ ] Table remains usable on a narrow screen (horizontal scroll or card layout).

#### 8E: Results, Mechanisms and Repeated Game

**Deliverables:** Mechanisms comparison with CIs, PoA and PoS chart, sensitivity heatmaps, Repeated Game page with threshold marker and validity badges.

**Tasks:** consume the static bundle; error-bar layer for Recharts; custom SVG heatmap component; $\delta$ slider with a live threshold readout; Grim Trigger diagram.

**Tests:** charts render from a fixture bundle; heatmap cell values match fixture; slider crossing $\delta^*$ flips the "sustainable" badge; bundle version mismatch shows a warning.

**Manual checklist**
- [ ] Every chart value matches the corresponding Parquet row spot-checked by hand.
- [ ] Teaching payoffs on the Repeated Game page show 0.4.
- [ ] Charts label results as simulated and show the number of scenarios.

#### 8F: Story, Methodology and polish

**Deliverables:** landing story with animated three-hospital hero, Methodology page with KaTeX equations and diagrams, limitations and clinical-boundary section, SEO metadata, social preview image, favicon.

**Tasks:** write the narrative; lazy-load KaTeX; add the assumptions and limitations; run Lighthouse and fix issues; add the Playwright smoke suite.

**Tests:** Playwright journeys: landing to Lab to toggle; Logic Explorer click-through; Results page loads from static bundle with the API offline.

**Manual checklist**
- [ ] Lighthouse performance and accessibility at 90 or higher on static pages.
- [ ] The site works with the API stopped, except the live Lab, which shows the waking state.
- [ ] Every equation on the Methodology page matches `PROJECT_OVERVIEW.md`.
- [ ] Clinical-boundary statement is visible without scrolling on the Methodology page.

**Phase 8 completion condition:** all six sub-phase checklists pass and Playwright smoke tests are green.

**Regression checks (all of Phase 8):** Phases 0 to 7 suites green; generated types up to date.

**Report additions (per sub-phase):** screenshots (light and dark), Lighthouse scores for 8F, list of components, bundle size.

---

### Phase 9: Integration, deployment and portfolio packaging

**Goal:** a clean clone runs end to end, the site is live, and the project tells its story.

**Deliverables**
- Deployed frontend and API (see §15).
- README with one-command setup, architecture diagram and results summary.
- Reviewer demo script.
- Case-study write-up for the portfolio.

**Tasks**
1. Clean-clone test: follow the README from scratch on a fresh environment.
2. Deploy the static frontend with the published bundle; deploy the API; set CORS; confirm the cold-start state.
3. Reviewer demo script (live): the surge scenario, change one hospital's strategy, rerun the game, compare mechanisms, show the repeated-game threshold.
4. Write the case study: problem, models, the Prisoner's Dilemma finding (or whatever the results show), what failed, what you would extend.
5. Final consistency pass: every number quoted in the README and case study traces to a published artifact.

**Tests:** full CI green; Playwright smoke tests against the deployed URL; link checker on the README and site.

**Completion condition:** a reviewer can open the URL, run the demo script, and every claim is backed by an artifact.

**Do NOT implement**
- New models, mechanisms or analyses.
- Authentication or user accounts.
- Analytics and tracking beyond privacy-friendly basics, if any.
- Real hospital data of any kind.

**Manual verification checklist**
- [ ] Fresh clone to running demo in the time the README claims.
- [ ] Deployed site works on a phone.
- [ ] Every statistic in the README appears in a published artifact.
- [ ] The clinical-boundary and synthetic-data statements are visible on the site and in the README.
- [ ] The repository contains no secrets and no large raw result files that should be ignored.

**Regression checks:** all earlier suites green on the deployed commit.

**Report additions:** live URLs, clean-clone timing, final test counts, results summary.

---

## 15. Deployment

```mermaid
flowchart LR
  USER["Visitor"] --> CDN["Static host: frontend and published JSON"]
  CDN -->|"live Lab calls only"| API["Container host: FastAPI"]
  API --> CORE["vitallink_core in the image"]
```

| Piece | Suggested hosting | Notes |
|---|---|---|
| Frontend and static JSON | Any static host (Vercel, Netlify, Cloudflare Pages) | Results pages never need the API |
| API | Any container host (Render, Fly.io, Railway) | Free tiers sleep, so the UI must handle cold starts |
| Experiments | Run locally or in CI, then publish | Do not run sweeps on the web host |

- **Secrets:** none needed. If any appear, use the host's secret store, never the repo.
- **Versioning:** the frontend checks `core_version` and the bundle version, and warns on mismatch.

---

## 16. Global do-NOT-implement list

Applies to every phase unless a phase explicitly says otherwise.

- Real patient or hospital data, or any attempt to calibrate against it.
- Clinical features: antibody screening, crossmatching, transfusion approval, non-ABO/Rh antigens.
- Non-PRBC components (platelets, plasma).
- Blood expiry and aging.
- Bayesian or incomplete-information equilibria.
- Machine-learning forecasting.
- Mixed equilibria for $n \ge 3$ (use $\varepsilon$-equilibrium).
- Databases (including SQLite), queues, caches beyond in-process memoization, Kubernetes, Redis.
- Authentication and user accounts.
- Any change to the frozen mathematics without an ADR in `docs/decisions/`.

---

## 17. Definition of done

- [ ] All phases P0 to P9 complete, each with a filed final-response report.
- [ ] Golden, property, oracle, brute-force and regression suites green in CI.
- [ ] H1, H2 and H3 each have an honest verdict backed by artifacts.
- [ ] PoA, PoS and $\delta^*$ are reported with validity checks.
- [ ] The site is deployed, works with the API asleep (except the live Lab), and passes the quality bar in §11.3.
- [ ] README, Methodology page and case study agree with the frozen mathematics.
- [ ] Synthetic-data and clinical-boundary statements are visible everywhere results appear.

---

## 18. Risks and fallbacks

| Risk | Impact | Fallback |
|---|---|---|
| Frontend scope swallows the math phases | Course deadline missed | Hard gate: no P8 work before P6 is done. Ship P8 sub-phases in order 8B, 8C, 8D first if time is short |
| Equilibrium sweep too slow at $n = 5$ | Stress tests incomplete | Cache $F_i$, parallelize, use finite $\Omega$ only, or report $n = 3$ as the core result |
| No pure Nash equilibrium for some configs | PoA undefined | Use the $\varepsilon$-equilibrium and report it as such |
| H1 turns out false (sharing happens even under open access) | Narrative changes | Report it honestly; it is still a valid finding, and the mechanism comparison remains meaningful |
| Free-tier API cold starts annoy reviewers | Weak live demo | Static-first pages, a clear "waking up" state, and a short warm-up note in the demo script |
| Solver ties make results look unstable | Confusing diffs | Deterministic tie-breaking (§7.2) and snapshot tests |
| Invented weights draw criticism | Credibility | Sensitivity sweeps (E7) and explicit labelling of weights as assumptions |
| Scope creep from "one more feature" | Delays | Global do-NOT list plus ADR requirement for any deviation |