# Phase 8F Verification Report: Story, Methodology & Polish

**Status:** PASS (Phase 8F Complete; Zero Backend / Core / API Changes; Ready for Commit Review)  
**Date:** 2026-12-20  
**Primary Routes Completed / Enhanced:** `/` ([`OverviewPage.tsx`](../../frontend/src/features/overview/OverviewPage.tsx), [`RbcHeroAnimation.tsx`](../../frontend/src/features/overview/components/RbcHeroAnimation.tsx)), `/methodology` ([`MethodologyPage.tsx`](../../frontend/src/features/methodology/MethodologyPage.tsx)), `/logic` offline fallback ([`LogicExplorerPage.tsx`](../../frontend/src/features/logic-explorer/LogicExplorerPage.tsx))  
**Screenshots:** [`phase_8f_landing_light.png`](assets/phase_8f_landing_light.png) · [`phase_8f_landing_dark.png`](assets/phase_8f_landing_dark.png) · [`phase_8f_methodology_light.png`](assets/phase_8f_methodology_light.png) · [`phase_8f_methodology_mobile.png`](assets/phase_8f_methodology_mobile.png) · [`phase_8f_logic_offline_ref.png`](assets/phase_8f_logic_offline_ref.png)

---

## 1. Summary of Deliverables

Phase 8F finishes the frontend workspace cleanly across storytelling, mathematical documentation, SEO/branding assets, API-offline usability, accessibility/contrast compliance, Lighthouse performance, responsive verification, and end-to-end smoke testing without altering any mathematical, CLI, API, or core simulation behavior (`core/`, `cli/`, `api/`, and `api-client/` have zero changes).

---

## 2. Landing-Page Narrative & Three-Hospital Hero ([`OverviewPage.tsx`](../../frontend/src/features/overview/OverviewPage.tsx), [`RbcHeroAnimation.tsx`](../../frontend/src/features/overview/components/RbcHeroAnimation.tsx))

- **10-Second Narrative Hero:**
  - Headline: *"When hospitals share blood inventory, cooperation becomes an optimization problem."* paired with **Academic Prototype** and **Synthetic Data Only** badges, primary CTA **Explore the Model** ($\to$ `/methodology`), secondary CTA **Open the Scenario Lab** ($\to$ `/lab`), and explicit non-clinical disclaimer copy.
- **Conceptual Three-Hospital Biological Visual:**
  - Extends `RbcHeroAnimation` with Hospital A (*Surplus + Reserve*), Hospital B (*Demand Surge Context*), Hospital C (*Independent Buffer*), and directional compatible transfer pathways carrying five GPU-transformed erythrocyte discs (`translate3d` / CSS keyframes only).
  - Strictly non-numerical (contains zero fabricated stock levels, transfer units, probabilities, or outcomes), preserves `prefers-reduced-motion` static fallback (`data-motion="reduced"`), pauses cleanly on `document.visibilityState === "hidden"`, and keeps `<svg aria-hidden="true">` paired with descriptive `<figcaption>`.
- **Six Storytelling Sections:** **1. The Problem**, **2. The Opportunity**, **3. The Challenge**, **4. The Approach** (`1. Compatibility → 2. Optimization → 3. Game Theory → 4. Simulation` tabs), **5. The Evidence** (linking to `/results`), and **6. Exploration Path** across all active routes plus live `/health` status and clinical safety block.

---

## 3. Methodology Page Structure ([`MethodologyPage.tsx`](../../frontend/src/features/methodology/MethodologyPage.tsx))

- Activated `/methodology` (`status: "active"` in [`routes.ts`](../../frontend/src/app/routes.ts)) and lazy-loaded via `React.lazy` in [`App.tsx`](../../frontend/src/app/App.tsx).
- Organized into jump-linked sections:
  1. **Section 1 — Problem Formulation** (`PROJECT_OVERVIEW.md §1, §6`)
  2. **Section 2 — Predicate Logic for ABO/Rh Compatibility (Model 1)** + 8-group antigen subset table (`O−` through `AB+`, linking to `/logic`)
  3. **Section 3 — Local-First Allocation & Min-Cost Flow (Model 2)** + `LocalFirstFlowDiagram` (linking to `/lab`)
  4. **Section 4 — Strategic Mechanisms vs. Centralized Benchmarks** + `MechanismsComparisonDiagram` (linking to `/results`)
  5. **Section 5 — Strategic Sharing Game & Future Exposure (Model 3)** (linking to `/game`)
  6. **Section 6 — Indefinitely Repeated Game & Grim Trigger (Model 4)** + reused [`GrimTriggerDiagram.tsx`](../../frontend/src/features/repeated-game/components/GrimTriggerDiagram.tsx)
  7. **Section 7 — Experimental Evaluation & Metrics (Model 5, E1–E7)** distinguishing scenario count $|\Omega|$ from Monte Carlo CRN replicates $N$ (linking to `/results`)
  8. **Section 8 — Explicit Limitations & Scope Boundaries** (all 10 required model abstractions)

---

## 4. Equation Source-to-Implementation Verification Checklist

| Concept & Equation (`PROJECT_OVERVIEW.md`) | Verified Notation Preserved | Authoritative Backend Module |
|---|---|---|
| Compatibility predicate: $\mathrm{Compat}(g,r) \iff \forall a\,[a \in \mathrm{Ant}(g) \Rightarrow a \in \mathrm{Ant}(r)] \iff \mathrm{Ant}(g) \subseteq \mathrm{Ant}(r)$ | $U=\{A,B,\mathrm{RhD}\}$, `27` pairs | `core/src/vitallink_core/logic/compatibility.py` |
| Substitution penalty: $p_{gr} = \kappa\,(n(\mathrm{Ant}(r)) - n(\mathrm{Ant}(g))) > 0$, $p_{gg}=0$ | `kappa`, integer distance | `core/src/vitallink_core/logic/compatibility.py` |
| Step 0 Local-first: $y^0_{ig} = \min(I_{ig}, q^{\omega}_{ig}),\; \hat{I}_{ig}=I_{ig}-y^0_{ig},\; \hat{q}_{ig}=q^{\omega}_{ig}-y^0_{ig}$ | Exact residual split | `core/src/vitallink_core/optimization/local_first.py` |
| Export & inflow caps: $E_{ig}(a_i)=\lfloor a_i \max(0, \hat{I}_{ig}-M_{ig})\rfloor$, $V_{jr}(a_j) \in \{\hat{q}_{jr}, \lfloor a_j \hat{q}_{jr}\rfloor\}$ | Integer floor rules | `core/src/vitallink_core/mechanisms/access_rules.py` |
| Min-cost flow objective & constraints (C1–C5): $\min Z = \lambda_s\sum s_{ir} + \lambda_t TC + \lambda_p SC$ | Shortage-first bound & perturbation | `core/src/vitallink_core/optimization/{flow_network,allocator}.py` |
| Cost attribution: $TC_i = \theta \sum c_{ij}x_{ijgr} + (1-\theta)\sum c_{ki}x_{kigr}$, $SC_i = \sum p_{gr}(y_{igr}+\sum x_{ijgr})$ | Sender $\theta$, owner pays $SC_i$ | `core/src/vitallink_core/game_theory/utility.py` |
| Future exposure & Utility: $F_i(L_i)=\sum_{\omega'} P(\omega')\mathrm{unmet}_i(L_i,\omega')$, $U_i = -C_i$, $EU_i(a)=\sum_\omega P(\omega)U_i(a,\omega)$ | One-step lookahead | `core/src/vitallink_core/game_theory/{future_exposure,utility}.py` |
| Pure Nash & fallback: $EU_i(a_i^*, a_{-i}^*) \ge EU_i(a_i, a_{-i}^*)$ | Strict/weak NE + deterministic min-regret fallback | `core/src/vitallink_core/game_theory/equilibrium.py` |
| Grim Trigger & validity: $u_i^S = EU_i(1, (0,\dots,0)_{-i})$, $\delta_i^* = (u_i^T - u_i^C)/(u_i^T - u_i^P)$, $u^T>u^C>u^P>u^S$, $2u^C > u^T+u^S$ | Separate $u_i^S$ vs. $u_i^{\mathrm{security}}$; textbook `0.4` vs. baseline invalid state | `core/src/vitallink_core/game_theory/repeated_game.py` |
| Evaluation metrics: $\mathcal{S}(a,\omega)$, $\mathrm{PoA}$, $\mathrm{PoS}$, $\mathrm{DFR}$, $\mathrm{CE}_k$, $q^{\omega}_{ir}\sim\mathrm{Poisson}(\mu_{ir}\xi^{\omega}_i)$ | Shared system weights; gap fallback on 0 denom | `core/src/vitallink_core/evaluation/{social_cost,metrics}.py`, `simulation/experiments.py` |

- **KaTeX Isolation ([`MathFormula.tsx`](../../frontend/src/features/methodology/components/MathFormula.tsx)):** Lazily imports `katex` and `katex/dist/katex.min.css` strictly on mount inside `/methodology`, sets `trust: false`, renders `overflow-x-auto` display equations with screen-reader `aria-label` descriptions, and displays a monospace fallback on parse errors (`tested` in [`methodology.test.tsx`](../../frontend/src/test/methodology.test.tsx)).

---

## 5. Clinical Boundary & Limitations

- The mandatory warning panel (`data-testid="methodology-clinical-boundary"`) is positioned directly under the compact `PageHeader` at the top of `/methodology` without collapsing controls or tabs.
- Playwright `boundingBox()` confirmed initial-viewport visibility without scrolling across `1440×900`, `768×1024`, and `390×844` mobile (`bottom y = 505 <= 844` measured cleanly in Chromium).

---

## 6. Offline Behavior by Route

| Route | Verified API-Offline Behavior |
|---|---|
| `/` | Fully functional narrative story, 3-hospital erythrocyte hero, and `/health` unreachable error panel |
| `/methodology` | Fully functional static documentation, KaTeX equations, SVG diagrams, clinical boundary, and limitations |
| `/logic` | Shows explicit `ErrorState` on `/api/compat` failure; user can click **Load Canonical Offline Reference** (`load-compat-reference-btn`) to load verbatim `vitallink_core` data from [`/data/compat_reference.json`](../../frontend/public/data/compat_reference.json) (`DEEP_PARITY_OK true_pair_count= 27` verified against live `TestClient(app).get('/api/compat')`) |
| `/results` | Shows explicit `ErrorState`/`EmptyState`; user can click **Load Offline Static Archive** (`fallback-static-archive-btn`) to inspect authentic [`/data/baseline_published.json`](../../frontend/public/data/baseline_published.json) |
| `/game` | Displays explicit `ErrorState` (`Computational POST requests are not retried automatically`) with quick links to `/methodology` and `/results`; zero fabricated equilibria |
| `/lab` | Displays explicit waking (`BackendWakingState`) / unreachable (`ErrorState`) notice with quick links to `/methodology` and `/results`; zero fabricated clearing transfers |

---

## 7. SEO Metadata & Brand Assets

- **Route Metadata ([`metadata.ts`](../../frontend/src/app/metadata.ts), [`index.html`](../../frontend/index.html)):** Unique document `<title>`, `description`, `og:title`, `og:description`, `og:type`, `og:image="/og-preview.png"`, `twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`, and `#791d32` `theme-color` dynamically synchronized across all 6 routes via `<RouteMetadataSync />`. Canonical links are omitted unless `VITE_SITE_URL` is configured (no invented production domain).
- **Social Preview & Favicons:** Added `1200×630` [`og-preview.png`](../../frontend/public/og-preview.png), [`favicon-32x32.png`](../../frontend/public/favicon-32x32.png), [`favicon-192x192.png`](../../frontend/public/favicon-192x192.png), [`apple-touch-icon.png`](../../frontend/public/apple-touch-icon.png), [`favicon.svg`](../../frontend/public/favicon.svg), and [`robots.txt`](../../frontend/public/robots.txt).

---

## 8. Lighthouse Scores (Local Vite Production Preview `127.0.0.1:4175`)

Run using Playwright Chromium (`headless=new`, no FastAPI backend running locally on `:8000` so `errors-in-console` logged expected offline `ERR_CONNECTION_REFUSED` probes to `/health`):

| Route & Preset | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| `/` (Desktop `--preset=desktop`) | **100** | **100** | 96 | **100** |
| `/` (Mobile default throttling) | **100** | **100** | 96 | **100** |
| `/methodology` (Desktop `--preset=desktop`) | **99** | **100** | 96 | **100** |
| `/methodology` (Mobile default throttling) | **93** | **100** | 96 | **100** |
| `/results` (Desktop `--preset=desktop`) | **100** | **100** | 96 | **100** |

---

## 9. Accessibility & Visual Polish Fixes

- Adjusted `--vl-ink-muted` in Light theme ([`tokens.css`](../../frontend/src/design/tokens.css#L23)) from `#64717d` (`4.36:1` on subtle `#f2efec`) to `#56626e` (`> 5.2:1` WCAG AA contrast).
- Added optional `as?: "h2" | "h3" | "h4"` on `CardTitle` ([`Card.tsx`](../../frontend/src/design/primitives/Card.tsx#L38)) and switched `EmptyState`, `ErrorState`, and `BackendWakingState` titles ([`FeedbackStates.tsx`](../../frontend/src/design/primitives/FeedbackStates.tsx)) plus `OverviewPage` tab panel headings (`<h4>` $\to$ `<h3>`) to enforce strict descending `h1 → h2 → h3` heading order across every workspace (`Accessibility = 100` on all audited routes).

---

## 10. Playwright Smoke Suite & Regression Results

- **`npm --prefix frontend run test:e2e`:** **9 passed (14.2s)** across all 6 Chromium E2E files:
  - [`foundation.spec.ts`](../../frontend/e2e/foundation.spec.ts), [`logic-explorer.spec.ts`](../../frontend/e2e/logic-explorer.spec.ts), [`scenario-lab.spec.ts`](../../frontend/e2e/scenario-lab.spec.ts), [`game-explorer.spec.ts`](../../frontend/e2e/game-explorer.spec.ts), [`results-explorer.spec.ts`](../../frontend/e2e/results-explorer.spec.ts), and new [`phase8f-smoke.spec.ts`](../../frontend/e2e/phase8f-smoke.spec.ts) (4 journeys covering Landing $\to$ Lab online/offline, Logic Explorer online/offline canonical reference + keyboard nav, Results offline static archive load, and Methodology clinical boundary/KaTeX/diagrams across `390×844`, `768×1024`, and `1440×900`).
- **`npm --prefix frontend run lint`:** `0` ESLint errors/warnings.
- **`npm --prefix frontend run typecheck`:** `0` TS errors across `tsconfig.app.json` and `tsconfig.node.json`.
- **`npm --prefix frontend run test:run`:** **11 test files, 40 tests passed** (`13.62s`), including [`methodology.test.tsx`](../../frontend/src/test/methodology.test.tsx), [`metadata.test.tsx`](../../frontend/src/test/metadata.test.tsx), and canonical `compat_reference.json` parity in [`logicExplorer.test.tsx`](../../frontend/src/test/logicExplorer.test.tsx).

---

## 11. Bundle Size & Performance Observations (`npm --prefix frontend run build`)

- Entry HTML: `dist/index.html` `2.78 kB` (`gzip: 0.97 kB`)
- Entry JS: `235.04 kB` (`gzip: 80.29 kB`) + `360.23 kB` (`gzip: 111.27 kB`) — unchanged initial-route load impact vs. Phase 8E (no KaTeX, Recharts, or React Flow on `/`)
- Lazy [`MethodologyPage`](../../frontend/src/features/methodology/MethodologyPage.tsx): `40.08 kB` (`gzip: 11.50 kB`)
- Lazy KaTeX JS & CSS (downloaded only on `/methodology`): `katex` JS `262.06 kB` (`gzip: 77.95 kB`) + CSS `30.25 kB` (`gzip: 8.09 kB`) + `.woff2/.woff/.ttf` font assets
- Lazy [`ResultsPage`](../../frontend/src/features/results/ResultsPage.tsx): `513.77 kB` (`gzip: 143.15 kB`)

---

## 12. Backend & API-Client Regression Results

| Check | Outcome | Observed Result |
|---|---|---|
| `uv lock --check` | **PASS** | `Resolved 59 packages in 5ms` |
| `uv run ruff check core api cli` | **PASS** | `All checks passed!` |
| `uv run ruff format --check core api cli` | **PASS** | `72 files already formatted` |
| `uv run mypy core api cli` | **PASS** | `Success: no issues found in 72 source files` |
| `npm --prefix api-client run check` | **PASS** | OpenAPI snapshot & TypeScript types in sync (`tsc --noEmit` clean) |
| `.venv\Scripts\python.exe -m pytest cli/tests -q` | **PASS** | `4 passed in 14.26s` |
| `.venv\Scripts\python.exe -m pytest core/tests -q` | **PASS** | `194 passed in 359.73s (0:05:59)` |
| `.venv\Scripts\python.exe -m pytest api/tests -v` | **122 passed, 1 skipped** | `69.55s`; `test_experiments_real_os_symlinks_rejected` skipped on Windows due to `[WinError 1314]` privilege requirement |

---

## 13. Changed & Added Files (Phase 8F)

- **Hero & Overview:** [`frontend/src/features/overview/OverviewPage.tsx`](../../frontend/src/features/overview/OverviewPage.tsx), [`frontend/src/features/overview/components/RbcHeroAnimation.tsx`](../../frontend/src/features/overview/components/RbcHeroAnimation.tsx)
- **Methodology & KaTeX:** [`frontend/package.json`](../../frontend/package.json), [`frontend/package-lock.json`](../../frontend/package-lock.json), [`frontend/src/app/routes.ts`](../../frontend/src/app/routes.ts), [`frontend/src/app/App.tsx`](../../frontend/src/app/App.tsx), [`frontend/src/features/methodology/MethodologyPage.tsx`](../../frontend/src/features/methodology/MethodologyPage.tsx), [`frontend/src/features/methodology/components/MathFormula.tsx`](../../frontend/src/features/methodology/components/MathFormula.tsx), [`frontend/src/features/methodology/components/MethodologyDiagrams.tsx`](../../frontend/src/features/methodology/components/MethodologyDiagrams.tsx)
- **SEO & Social Assets:** [`frontend/index.html`](../../frontend/index.html), [`frontend/src/app/metadata.ts`](../../frontend/src/app/metadata.ts), [`frontend/public/og-preview.png`](../../frontend/public/og-preview.png), [`frontend/public/favicon-32x32.png`](../../frontend/public/favicon-32x32.png), [`frontend/public/favicon-192x192.png`](../../frontend/public/favicon-192x192.png), [`frontend/public/apple-touch-icon.png`](../../frontend/public/apple-touch-icon.png), [`frontend/public/robots.txt`](../../frontend/public/robots.txt)
- **Offline Compatibility & Route States:** [`frontend/public/data/compat_reference.json`](../../frontend/public/data/compat_reference.json), [`frontend/src/features/logic-explorer/hooks/useCompatibility.ts`](../../frontend/src/features/logic-explorer/hooks/useCompatibility.ts), [`frontend/src/features/logic-explorer/LogicExplorerPage.tsx`](../../frontend/src/features/logic-explorer/LogicExplorerPage.tsx), [`frontend/src/features/game-explorer/GameExplorerPage.tsx`](../../frontend/src/features/game-explorer/GameExplorerPage.tsx), [`frontend/src/features/scenario-lab/ScenarioLabPage.tsx`](../../frontend/src/features/scenario-lab/ScenarioLabPage.tsx)
- **Accessibility & UI Primitives:** [`frontend/src/design/tokens.css`](../../frontend/src/design/tokens.css), [`frontend/src/design/primitives/Card.tsx`](../../frontend/src/design/primitives/Card.tsx), [`frontend/src/design/primitives/FeedbackStates.tsx`](../../frontend/src/design/primitives/FeedbackStates.tsx)
- **Tests & Documentation:** [`frontend/src/test/methodology.test.tsx`](../../frontend/src/test/methodology.test.tsx), [`frontend/src/test/metadata.test.tsx`](../../frontend/src/test/metadata.test.tsx), [`frontend/src/test/logicExplorer.test.tsx`](../../frontend/src/test/logicExplorer.test.tsx), [`frontend/src/test/navigation.test.tsx`](../../frontend/src/test/navigation.test.tsx), [`frontend/e2e/foundation.spec.ts`](../../frontend/e2e/foundation.spec.ts), [`frontend/e2e/phase8f-smoke.spec.ts`](../../frontend/e2e/phase8f-smoke.spec.ts), [`README.md`](../../README.md), [`docs/reports/PHASE_8F_VERIFICATION.md`](PHASE_8F_VERIFICATION.md), [`docs/reports/assets/phase_8f_*.png`](assets/)

---

## 14. Known Limitations & Unresolved Issues

- **Best Practices (96/100) vs Console Errors when Backend Stopped:** When running `vite preview` standalone without FastAPI listening on `localhost:8000`, `useBackendHealthQuery` (`GET /health`) logs an expected browser network failure before rendering `"API offline (static ready)"`, capping Lighthouse `Best Practices` at `96` (`errors-in-console` only); when FastAPI is running or offline in static hosting without a configured backend, `useBackendHealthQuery` behaves per design.
- **Mobile Methodology LCP (`2.7s`, Perf `93`):** Lazy-loading `katex` + `katex.min.css` and fonts keeps the landing bundle untouched (`Perf 100`), at the slight expense of a secondary waterfall when first visiting `/methodology` under simulated 4× mobile throttling; Perf remains cleanly above `90` (`93`).
- **Windows Symlink Test Skip:** In `api/tests`, `test_experiments_real_os_symlinks_rejected` skips cleanly on Windows (`[WinError 1314]`) and runs on Linux CI.
