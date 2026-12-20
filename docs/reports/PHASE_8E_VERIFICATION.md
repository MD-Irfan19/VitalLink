# Phase 8E Verification Report: Results, Mechanisms & Repeated Game

**Status:** PASS (Phase 8E Complete; Zero Backend / Core Changes; Ready for Review before Phase 8F)  
**Date:** 2026-12-20  
**Route:** `/results` ([`ResultsPage.tsx`](../../frontend/src/features/results/ResultsPage.tsx), lazy-loaded via `React.lazy` in [`App.tsx`](../../frontend/src/app/App.tsx))  
**Source of Truth:** `GET /api/experiments`, `GET /api/experiments/{run_id}`, and optional offline static bundle [`/data/baseline_published.json`](../../frontend/public/data/baseline_published.json) (`RunManifest`, `PublishedBundle`, `schema_version = "1.0.0"`)  
**Screenshots:** [`phase_8e_desktop_light.png`](assets/phase_8e_desktop_light.png) · [`phase_8e_desktop_dark.png`](assets/phase_8e_desktop_dark.png) · [`phase_8e_heatmap.png`](assets/phase_8e_heatmap.png) · [`phase_8e_repeated_game.png`](assets/phase_8e_repeated_game.png) · [`phase_8e_mobile.png`](assets/phase_8e_mobile.png)

---

## 1. Implementation Summary

Phase 8E delivers the **Results & Experiments** explorer (`/results`) for empirical analysis of verified offline experiment bundles and Model 4 Grim Trigger cooperation sustainability. Users can discover published runs via FastAPI (`GET /api/experiments`) or inspect the shipped offline static archive (`/data/baseline_published.json`), inspect bundle schema compatibility and simulation metadata, compare mechanisms `M0`, `M1`, `M2`, `M3-pool`, and `M3-opt` with asymmetric 95% confidence interval error bars (when `ci_status === "estimated"` and `n >= 2`), compare PoA/PoS efficiency ratios and cost gaps, explore E7 2D/1D CRN sensitivity heatmaps with explicit hatched `N/A` missing cells, and interact with published vs. pedagogical Grim Trigger discount-factor thresholds ($\delta \ge \delta^*$).

---

## 2. Backend Contract & Zero Frontend Math Architecture

- **Zero API / Core / CLI Modifications:** Stage A contract verification confirmed that all required summary metrics, confidence intervals, PoA/PoS ratios and gaps, E7 1D OAT & 2D grid sweeps, Model 4 repeated-game payoffs/thresholds/validity flags (`u_C`, `u_T`, `u_P`, `u_sucker`, `u_security`, `delta_star`, `system_threshold`, `valid`, `pd_valid_rate`, `threshold_defined_rate`, `occurrence_rate`), `n_scenarios`, and `schema_version` are already present verbatim in `ExperimentDetailResponse.published` (`PublishedBundle`) and `manifest` (`RunManifest`). `core/`, `api/`, `cli/`, and `api-client/` required **zero edits**.
- **Generated Type Re-Exports ([`types.ts`](../../frontend/src/api/types.ts)):** Re-exports `RunManifest`, `PublishedBundle`, and `MechanismCode` alongside the existing `ExperimentSummaryRecord`, `ExperimentListResponse`, and `ExperimentDetailResponse` types from `@vitallink/api-types`.
- **Hooks ([`usePublishedExperiments.ts`](../../frontend/src/features/results/hooks/usePublishedExperiments.ts)):**
  - Uses TanStack React Query (`staleTime: Infinity` for immutable published bundles) over `VitalLinkApiClient.listExperiments()` and `VitalLinkApiClient.getExperiment(runId)`.
  - Preserves explicit API vs. offline archive switching without silently replacing failed API queries with mock data; provides explicit user-triggered fallback actions (`Load Offline Static Archive` / `Inspect Offline Static Baseline Bundle`).
- **Presentation Modules Only:** [`resultsPresentation.ts`](../../frontend/src/features/results/utils/resultsPresentation.ts) and [`repeatedGamePresentation.ts`](../../frontend/src/features/repeated-game/utils/repeatedGamePresentation.ts) perform schema-version checking, sorting, grouping, Recharts offset formatting (`[mean - ci_low, ci_high - mean]`), and threshold comparison ($\delta \ge \delta^*$). The frontend never calculates allocations, equilibria, PoA/PoS, standard deviations, confidence intervals, or $\delta^*$.

---

## 3. Simulation Semantics & Schema Compatibility

- **Explicit Provenance Badges ([`ExperimentOverviewBanner.tsx`](../../frontend/src/features/results/components/ExperimentOverviewBanner.tsx)):**
  - Displays `"Simulated results"` and `"Based on N scenarios"` (`published.n_scenarios`) distinctly from Monte Carlo replicate count `N` (`manifest.monte_carlo_draws`), hospital count `n`, master seed, config SHA-256, and synthetic/non-clinical disclaimers.
- **Bundle Schema Checking (`assessBundleCompatibility`):**
  - Verifies both `manifest.schema_version` and `published.schema_version` against supported major schema `"1.x"` (`"1.0.0"`).
  - Incompatible major versions (e.g., `"2.0.0"`) or malformed/empty versions trigger a prominent alert banner (`data-testid="bundle-compatibility-warning"`) and suppress result charts/tables (`data-testid="incompatible-bundle-suppressed-card"`) while keeping top-level run metadata readable.
  - Newer minor revisions (`"1.1.0"`) show a non-blocking compatibility warning while safely rendering verified common fields.

---

## 4. Mechanism Comparison, Confidence Intervals & PoA/PoS

- **Mechanism Chart & Table ([`MechanismComparisonSection.tsx`](../../frontend/src/features/results/components/MechanismComparisonSection.tsx), [`MechanismComparisonChart.tsx`](../../frontend/src/charts/MechanismComparisonChart.tsx)):**
  - Supports switching across `social_cost`, `demand_fulfillment_rate`, `unmet_demand`, `transport_cost`, `substitution_cost`, `retained_inventory`, `future_exposure`, and `cooperation_efficiency`, plus a full per-scenario breakdown from `metrics.parquet`.
  - Renders asymmetric Recharts `<ErrorBar>` whiskers (`[mean - ci_low, ci_high - mean]`) **only** when `ci_status === "estimated"` and `n >= 2` (`MC_CI_2D_DETAIL` verified with `[3,620.44, 7,019.56]`); omits error bars and shows `"Unavailable"` for deterministic `n < 2` runs (`ci_status: "insufficient_sample_n_lt_2"`).
- **PoA & PoS Efficiency ([`PoaPosSection.tsx`](../../frontend/src/features/results/components/PoaPosSection.tsx), [`PoaPosChart.tsx`](../../frontend/src/charts/PoaPosChart.tsx)):**
  - Plots strategic mechanisms (`M1`, `M2`) against `Optimum (1.0)` with 95% CIs when estimated, displays `metric_kind`, absolute cost gaps, cooperation efficiency, and pure NE rate, and explicitly notes why `M0`, `M3-pool`, and `M3-opt` are excluded from PoA/PoS.
  - Null/undefined `poa` or `pos` ratios display `"Unavailable"` rather than fabricating `0` or `1`.

---

## 5. E7 CRN Sensitivity Heatmaps

- **Heatmap Section & SVG ([`SensitivitySection.tsx`](../../frontend/src/features/results/components/SensitivitySection.tsx), [`SensitivityHeatmap.tsx`](../../frontend/src/charts/SensitivityHeatmap.tsx)):**
  - Supports both **2D Grid** (`theta × transport_scale`, etc., filtered by mechanism) and **1D OAT × Mechanism** (`eta_bar`, `reserve_scale`, `surge_scale`, `theta`, `transport_scale` across `M0..M3-opt`) using a restrained neutral-to-crimson linear scale.
  - Unpopulated `(value, value2)` or `(value, mechanism)` cells are never interpolated or coerced to `0` — they render with an SVG diagonal hatch pattern and `"N/A"` label (`Hatched N/A (k absent)`), and hovering/focusing/clicking any cell updates the live readout bar (`heatmap-cell-readout`).

---

## 6. Repeated Game & Grim Trigger Explorer

- **Published Repeated-Game Panel ([`RepeatedGamePanel.tsx`](../../frontend/src/features/repeated-game/components/RepeatedGamePanel.tsx)):**
  - Groups `published.repeated_game` by `(mechanism, target_choice, punishment_profile)` (`full_sharing` vs. `social_optimum`), keeping `u_sucker = EU_i(1, (0, …, 0)_{-i})` strictly distinct from `u_security` and `u_P` in dedicated columns.
  - Baseline runs with invalid PD conditions display `"No valid punishment threshold"`, disable the published $\delta$ slider, and preserve validity rates (`pd_valid_rate`, `threshold_defined_rate`, `occurrence_rate`). Empty E6 arrays (`repeated_game: []`) render `"No applicable pure punishment equilibrium"`.
  - Valid PD bundles enable the controlled $\delta \in [0, 1]$ slider and evaluate inclusive sustainability ($\delta \ge \delta^*$).
- **Isolated Teaching Payoff Example & SVG Automaton ([`GrimTriggerDiagram.tsx`](../../frontend/src/features/repeated-game/components/GrimTriggerDiagram.tsx)):**
  - Renders an explicitly labeled textbook Prisoner's Dilemma card ($u_T = 10, u_C = 8, u_P = 5, u_{\text{sucker}} = 3 \implies \delta^* = 0.4$) with an interactive slider crossing $\delta = 0.4$, explicitly separated from published VitalLink experimental data.
  - Includes a clean two-state SVG Grim Trigger state machine illustrating the irreversible switch from `1. Cooperate (a = a^C)` to `2. Punish Forever (a = a^P)` upon deviation.

---

## 7. Dependencies Added

- **`recharts@^3.11.3`** added to [`frontend/package.json`](../../frontend/package.json) and locked in [`frontend/package-lock.json`](../../frontend/package-lock.json) for bar/error-bar visualization (`ResponsiveContainer`, `BarChart`, `Bar`, `ErrorBar`, `ReferenceLine`). Zero Python dependencies added.

---

## 8. Production Bundle Sizes (`npm --prefix frontend run build`)

- `dist/index.html`: `1.32 kB` (`gzip: 0.65 kB`)
- Entry CSS: `15.19 kB` (`gzip: 2.75 kB`) + `45.76 kB` (`gzip: 8.90 kB`)
- Entry JS: `235.04 kB` (`gzip: 80.29 kB`) + `354.36 kB` (`gzip: 109.93 kB`)
- Lazy [`ResultsPage`](../../frontend/src/features/results/ResultsPage.tsx) chunk (includes Recharts): `519.77 kB` (`gzip: 144.30 kB`)

---

## 9. Unit, Component, E2E & Live Integration Verification

Verified sequentially after all Phase 8E code, visual polish, and test edits:

| Check | Outcome | Observed Result |
|---|---|---|
| `npm --prefix api-client run check` | **PASS** | `openapi.json` matches `create_app().openapi()`, `openapi.d.ts` up to date, `tsc --noEmit` clean |
| `npm --prefix frontend run typecheck` | **PASS** | `0` TS errors across `tsconfig.app.json` and `tsconfig.node.json` |
| `npm --prefix frontend run lint` | **PASS** | `0` ESLint errors or warnings |
| `npm --prefix frontend run test:run` | **PASS** | `9` Vitest files, `33` passed (`11.27s`; includes 6 tests in [`resultsExplorer.test.tsx`](../../frontend/src/test/resultsExplorer.test.tsx) built from verbatim fixtures [`publishedBundleFixtures.ts`](../../frontend/src/test/fixtures/publishedBundleFixtures.ts)) |
| `npm --prefix frontend run build` | **PASS** | `5.70s` clean Vite production build |
| `npm --prefix frontend run test:e2e` | **PASS** | All `5` Playwright Chromium specs passed (`10.6s`): `foundation.spec.ts`, `logic-explorer.spec.ts`, `scenario-lab.spec.ts`, `game-explorer.spec.ts`, and `results-explorer.spec.ts` |
| Live FastAPI (`uvicorn`) + Vite (`:5173`) E2E | **PASS** | Discovered `3` published bundles (`2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47`, `2026-12-10T12-37-06Z_custom_hospital_scenario_6dbb1580`, `baseline_stage_f_mp2`); verified `Simulated results`, `Based on 3 scenarios`, `PoA = 1.7997`, `0 × M0: 11,800 cost units`, baseline `"No valid punishment threshold"`, teaching `0.4` transition `"Sustainable (δ ≥ 0.4)"`, `mobileOverflow: false`, `consoleErrors: []`, `pageErrors: []` |

---

## 10. Backend & Core Regression Results

| Check | Outcome | Observed Result |
|---|---|---|
| `uv lock --check` | **PASS** | `Resolved 59 packages in 2ms` |
| `uv run ruff check core api cli` | **PASS** | `All checks passed!` |
| `uv run ruff format --check core api cli` | **PASS** | `72 files already formatted` |
| `uv run mypy core api cli` | **PASS** | `Success: no issues found in 72 source files` |
| `.venv\Scripts\python.exe -m pytest cli/tests -q` | **PASS** | `4 passed in 14.67s` |
| `.venv\Scripts\python.exe -m pytest core/tests -q` | **PASS** | `194 passed in 410.90s (0:06:50)` |
| `.venv\Scripts\python.exe -m pytest api/tests -v` | **122 passed, 1 skipped, 0 failed** | Ran sequentially (`76.52s`); Windows host skipped `test_experiments_real_os_symlinks_rejected` due to `[WinError 1314]` privilege requirement |

---

## 11. Captured Visual Evidence

### Light Theme Desktop (`1280×860`, Live `/api/experiments`)
![Results Explorer Desktop Light](assets/phase_8e_desktop_light.png)

### Dark Theme Desktop (`1280×860`, PoA & PoS Comparison)
![Results Explorer Desktop Dark](assets/phase_8e_desktop_dark.png)

### E7 CRN Sensitivity Heatmap
![Sensitivity Heatmap](assets/phase_8e_heatmap.png)

### Repeated Game & Grim Trigger Explorer
![Repeated Game and Grim Trigger](assets/phase_8e_repeated_game.png)

### Mobile Layout (`390×844`, Zero Horizontal Overflow)
![Results Explorer Mobile](assets/phase_8e_mobile.png)

---

## 12. Exact Added & Modified Files (Phase 8E)

### Frontend Source, Fixtures & Static Archive
- [`frontend/package.json`](../../frontend/package.json), [`frontend/package-lock.json`](../../frontend/package-lock.json) (`recharts@^3.11.3`)
- [`frontend/public/data/baseline_published.json`](../../frontend/public/data/baseline_published.json) (verbatim offline published bundle from `2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47`)
- [`frontend/src/api/types.ts`](../../frontend/src/api/types.ts) (`RunManifest`, `PublishedBundle`, `MechanismCode` re-exports)
- [`frontend/src/app/routes.ts`](../../frontend/src/app/routes.ts), [`frontend/src/app/App.tsx`](../../frontend/src/app/App.tsx) (activated `/results` route)
- [`frontend/src/features/results/ResultsPage.tsx`](../../frontend/src/features/results/ResultsPage.tsx)
- [`frontend/src/features/results/hooks/usePublishedExperiments.ts`](../../frontend/src/features/results/hooks/usePublishedExperiments.ts)
- [`frontend/src/features/results/utils/resultsPresentation.ts`](../../frontend/src/features/results/utils/resultsPresentation.ts)
- [`frontend/src/features/results/components/ExperimentRunSelector.tsx`](../../frontend/src/features/results/components/ExperimentRunSelector.tsx)
- [`frontend/src/features/results/components/ExperimentOverviewBanner.tsx`](../../frontend/src/features/results/components/ExperimentOverviewBanner.tsx)
- [`frontend/src/features/results/components/MechanismComparisonSection.tsx`](../../frontend/src/features/results/components/MechanismComparisonSection.tsx)
- [`frontend/src/features/results/components/PoaPosSection.tsx`](../../frontend/src/features/results/components/PoaPosSection.tsx)
- [`frontend/src/features/results/components/SensitivitySection.tsx`](../../frontend/src/features/results/components/SensitivitySection.tsx)
- [`frontend/src/charts/MechanismComparisonChart.tsx`](../../frontend/src/charts/MechanismComparisonChart.tsx)
- [`frontend/src/charts/PoaPosChart.tsx`](../../frontend/src/charts/PoaPosChart.tsx)
- [`frontend/src/charts/SensitivityHeatmap.tsx`](../../frontend/src/charts/SensitivityHeatmap.tsx)
- [`frontend/src/features/repeated-game/utils/repeatedGamePresentation.ts`](../../frontend/src/features/repeated-game/utils/repeatedGamePresentation.ts)
- [`frontend/src/features/repeated-game/components/RepeatedGamePanel.tsx`](../../frontend/src/features/repeated-game/components/RepeatedGamePanel.tsx)
- [`frontend/src/features/repeated-game/components/GrimTriggerDiagram.tsx`](../../frontend/src/features/repeated-game/components/GrimTriggerDiagram.tsx)

### Tests & Verification Documentation
- [`frontend/src/test/fixtures/publishedBundleFixtures.ts`](../../frontend/src/test/fixtures/publishedBundleFixtures.ts)
- [`frontend/src/test/navigation.test.tsx`](../../frontend/src/test/navigation.test.tsx)
- [`frontend/src/test/resultsExplorer.test.tsx`](../../frontend/src/test/resultsExplorer.test.tsx)
- [`frontend/e2e/results-explorer.spec.ts`](../../frontend/e2e/results-explorer.spec.ts)
- [`docs/reports/PHASE_8E_VERIFICATION.md`](PHASE_8E_VERIFICATION.md)
- [`docs/reports/assets/phase_8e_desktop_light.png`](assets/phase_8e_desktop_light.png), [`docs/reports/assets/phase_8e_desktop_dark.png`](assets/phase_8e_desktop_dark.png), [`docs/reports/assets/phase_8e_heatmap.png`](assets/phase_8e_heatmap.png), [`docs/reports/assets/phase_8e_repeated_game.png`](assets/phase_8e_repeated_game.png), [`docs/reports/assets/phase_8e_mobile.png`](assets/phase_8e_mobile.png)

---

## 13. Final Git Status

Nothing committed or pushed. `core/`, `cli/`, `api/`, `api-client/`, and Phases 0–8D remain untouched (`git status --short` and `git diff --check` verified clean).
