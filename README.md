# VitalLink

**A Game-Theoretic and Combinatorial Optimization Framework for Strategic Inter-Hospital Blood Inventory Sharing Under Demand Uncertainty**

> **Clinical & Academic Boundary:** VitalLink is an academic research prototype using synthetic PRBC inventory and demand data with a simplified ABO/Rh antigen-subset model. It is **not** a clinical decision-support system and does **not** authorize transfusions. Real transfusion decisions require blood-bank verification, antibody screening, and crossmatching.

---

## Architecture Overview

| Workspace | Stack | Purpose |
|---|---|---|
| `core/` (`vitallink-core`) | Python 3.12, OR-Tools (`glop`/`min_cost_flow`), NumPy, SciPy, PyArrow, Pydantic | Authoritative engine: Model 1 ABO/Rh compatibility logic, Model 2 local-first + min-cost flow clearing with independent MILP oracle, Model 3 future exposure & pure Nash enumeration, Model 4 Grim Trigger repeated game, Model 5 social cost / PoA / PoS, Monte Carlo CRN runner & Parquet publishing |
| `cli/` (`vitallink-cli`) | Typer | Command-line interface (`vitallink run`, `vitallink verify`, `vitallink publish`) delegating directly to `vitallink-core` |
| `api/` | FastAPI, Uvicorn | Thin spawn-isolated HTTP wrapper (`/health`, `/api/compat`, `/api/presets`, `/api/clear`, `/api/game/solve`, `/api/repeated`, `/api/scenarios/generate`, `/api/experiments`) with bounded concurrency and request limits |
| `api-client/` | OpenAPI JSON + TypeScript declarations | Generated OpenAPI contract (`openapi.json`, `openapi.d.ts`) synced with FastAPI |
| `frontend/` | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, Zustand, React Flow, Recharts, KaTeX | Interactive presentation layer across 6 routes (`/`, `/logic`, `/lab`, `/game`, `/results`, `/methodology`) |

---

## Frontend Routes & Offline Support

| Route | View | Live API & Offline Behavior |
|---|---|---|
| `/` | Landing Story & Three-Hospital Hero | Static narrative, animated 3-hospital erythrocyte hero, and `/health` readiness indicator |
| `/logic` | Logic Explorer | Consumes `GET /api/compat`; supports explicit opt-in canonical `vitallink_core` reference (`/data/compat_reference.json`) when API is offline |
| `/lab` | Scenario Lab & Network View | Live `GET /api/presets` and `POST /api/clear`; displays waking/error state when offline |
| `/game` | Game Explorer | Live `POST /api/game/solve`; displays error state + links to static workspaces when offline (no fabricated equilibria) |
| `/results` | Results & Repeated Game Explorer | Consumes `GET /api/experiments`; supports explicit user action to load verified static bundle (`/data/baseline_published.json`) |
| `/methodology` | Methodology & Mathematical Specification | Offline documentation with lazy-loaded KaTeX equations, diagrams, limitations, and above-the-fold clinical boundary |

---

## Local Development & Verification

### Backend, CLI & API Contract
```powershell
uv sync --all-packages --dev
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir api --host 127.0.0.1 --port 8000
uv run pytest core/tests -q
uv run pytest cli/tests -q
uv run pytest api/tests -v
npm --prefix api-client run check
```

### Frontend
```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run test:run
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

See [`docs/PROJECT_OVERVIEW.md`](docs/PROJECT_OVERVIEW.md), [`docs/TECH_STACK_AND_ARCHITECTURE.md`](docs/TECH_STACK_AND_ARCHITECTURE.md), and phase verification reports under [`docs/reports/`](docs/reports/).
