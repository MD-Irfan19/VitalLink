# Phase 8D Verification Report: Interactive Game Explorer

**Status:** PASS (Phase 8D + 8D.1 Backend Best-Response Contract Complete; Ready for Review before Phase 8E)  
**Date:** 2026-12-19  
**Route:** `/game` ([`GameExplorerPage.tsx`](../../frontend/src/features/game-explorer/GameExplorerPage.tsx), lazy-loaded via `React.lazy` in [`App.tsx`](../../frontend/src/app/App.tsx))  
**Source of Truth:** `POST /api/game/solve` (`vitallink_core` strategic game engine, `EquilibriumRecord`, `EfficiencyGapRecord`, `ProfilePayoffRecord.best_responses`)  
**Screenshots:** [`phase_8d_desktop_light.png`](assets/phase_8d_desktop_light.png) · [`phase_8d_desktop_dark.png`](assets/phase_8d_desktop_dark.png) · [`phase_8d_payoff_slice.png`](assets/phase_8d_payoff_slice.png) · [`phase_8d_non_equilibrium_deviations.png`](assets/phase_8d_non_equilibrium_deviations.png) · [`phase_8d_equilibria_table.png`](assets/phase_8d_equilibria_table.png) · [`phase_8d_mobile.png`](assets/phase_8d_mobile.png)

---

## 1. Implementation Summary

Phase 8D delivers the **Interactive Game Explorer** (`/game`), letting researchers inspect all $3^n = 27$ discrete strategy profiles across $\{0, 0.5, 1\}^3$, distinguish strict vs. weak pure-strategy Nash equilibria, evaluate unilateral best responses and deviations, explore interactive $3\times 3$ payoff sub-game slices, inspect Price of Anarchy (PoA) / Price of Stability (PoS), and transfer any selected profile directly into Scenario Lab (`/lab`).

---

## 2. API Contract & Integration Details

- **Endpoint:** `POST /api/game/solve` (`VitalLinkApiClient.postGameSolve`)
- **Generated Type Re-Exports ([`types.ts`](../../frontend/src/api/types.ts)):** `GameSolveRequest`, `GameSolveResponse`, `GameMechanismCode`, `ProfilePayoffRecord`, `ProfilePlayerBestResponseRecord`, `ProfileDeviationAlternativeRecord`, `EquilibriumRecord`, `PlayerDeviationsRecord`, `AlternativePayoffRecord`, `EfficiencyGapRecord`, `RegretRecord`, `WeakDominanceRecord`, `DominanceAlternativeStatusRecord`, `DominanceCounterexampleRecord`, and `ProfileMetricsRecord` — all imported directly from `@vitallink/api-types`.
- **Hook ([`useGameSolve.ts`](../../frontend/src/features/game-explorer/hooks/useGameSolve.ts)):**
  - Uses TanStack React Query keyed by the canonical `GameSolveRequest` JSON fingerprint so changing mechanism (`M1` ↔ `M2`) or scenario set cancels any in-flight `POST` via `AbortSignal` and never renders stale results under updated controls.
  - Explicitly sets `retry: false` (no automatic POST retries), runs client-side pre-validation (`validateGameSolveRequest`), shows `LoadingIndicator` / `BackendWakingState`, and provides an explicit manual retry button on error.
- **Scenario Set Configuration ([`baselineGameConfigs.ts`](../../frontend/src/features/game-explorer/utils/baselineGameConfigs.ts), [`GameConfigBar.tsx`](../../frontend/src/features/game-explorer/components/GameConfigBar.tsx)):**
  - Supports `baseline_ensemble` ($|\Omega| = 3$: `normal` $0.50$, `surge_h2` $0.30$, `surge_o_neg` $0.20$ matching `baseline_sample.yaml`), `baseline_surge_h2`, `worked_example`, and `lab_draft` (active Scenario Lab draft), across `M1` and `M2`.

---

## 3. Profile Table Behavior ([`ProfileTable.tsx`](../../frontend/src/features/game-explorer/components/ProfileTable.tsx))

- Renders all `27` discrete profiles from `GameSolveResponse.payoff_table`.
- **Sorting:** Supports profile tuple (`compareNumericTuples` matching numeric ordering `0 < 0.5 < 1`), expected social cost $\bar{\mathcal{S}}(a)$, equilibrium status rank, and individual hospital expected utility $EU_i(a)$.
- **Filtering:** Supports `All Profiles`, `Pure NE Only`, `Strict NE`, `Weak NE`, and `Non-Equilibria`, showing a structured `EmptyState` reset prompt when zero rows match (for example, `Strict NE (0)` under the M1 baseline).
- **Highlighting:** Uses restrained crimson tinting and text badges (`Strict NE`, `Weak NE`, `Min-Regret Fallback (Non-NE)`, `M3-opt`, `M3-pool`) — never color alone.

---

## 4. Equilibrium, Best-Response & PoA/PoS Behavior

- **Summary & Efficiency ([`EquilibriumAndEfficiencySummary.tsx`](../../frontend/src/features/game-explorer/components/EquilibriumAndEfficiencySummary.tsx), [`gamePresentation.ts`](../../frontend/src/features/game-explorer/utils/gamePresentation.ts)):**
  - Reports evaluated profiles (`27`), `equilibrium_count`, `strict_equilibrium_count`, `weak_equilibrium_count`, and retain (`a_i = 0`) weak-dominance diagnostics directly from `weak_dominance_zero`.
  - When `has_pure_equilibrium === false`, displays a warning banner stating that **no pure-strategy Nash equilibrium exists**, labels the minimum-maximum regret fallback explicitly as `not a Nash equilibrium`, and leaves PoA/PoS undefined (`Undefined (no pure NE)`).
  - When `metric_kind === "absolute_gap"` (`social_optimum_cost === 0`), displays `Undefined (0 optimum)` plus `poa_gap` / `pos_gap` rather than dividing by zero or displaying `0`.
- **Phase 8D.1 Architectural Remediation (Backend-Authoritative Best Responses):**
  - **Original Issue:** During the Phase 8D audit, non-equilibrium unilateral deviation flags, best-response ties (`PAYOFF_TIE_TOL = 1e-9`), and `buildBestResponseForPlayer()` were computed client-side from serialized `payoff_table` floats, alongside a client-side `EquilibriumRecord.deviations` tie check.
  - **Core Contract ([`equilibrium.py`](../../core/src/vitallink_core/game_theory/equilibrium.py)):** Extracted shared internal `_evaluate_player_deviations()` in `vitallink_core.game_theory.equilibrium` and added `UnilateralDeviationOption`, `PlayerBestResponse`, and `evaluate_profile_best_responses(payoff_table, tol=Decimal("0"))`. Both `find_pure_nash()` and `evaluate_profile_best_responses()` use identical exact `Decimal` conditions (`is_profitable = delta > tol_dec`, `is_payoff_equivalent = abs(delta) <= tol_dec`, `is_best_response = not has_profitable_deviation`, `is_strict_best_response = is_best_response and not has_payoff_equivalent_alternative`) plus exact `regret = max(0, max(delta))`, while preserving `find_pure_nash()` early-exit behavior and `Equilibrium.deviations` semantics unchanged. No `best_alternative_strategies` field is emitted.
  - **API Schema & Worker ([`schemas.py`](../../api/app/schemas.py), [`workers.py`](../../api/app/workers.py)):** Added strict `ProfileDeviationAlternativeRecord` and `ProfilePlayerBestResponseRecord`, extended `ProfilePayoffRecord` with backward-compatible `best_responses: list[ProfilePlayerBestResponseRecord] = Field(default_factory=list)`, wired `game_solve_worker()` to call `evaluate_profile_best_responses(mech_eval.payoff_table, tol=Decimal(str(request.tol)))`, and regenerated [`openapi.json`](../../api-client/openapi.json) and [`openapi.d.ts`](../../api-client/src/generated/openapi.d.ts).
  - **Frontend Presentation Migration:** Deleted `PAYOFF_TIE_TOL`, `buildBestResponseForPlayer()`, and client-side payoff comparisons from [`gamePresentation.ts`](../../frontend/src/features/game-explorer/utils/gamePresentation.ts). [`ProfileTable.tsx`](../../frontend/src/features/game-explorer/components/ProfileTable.tsx), [`SelectedProfileInspector.tsx`](../../frontend/src/features/game-explorer/components/SelectedProfileInspector.tsx), and [`PayoffSliceExplorer.tsx`](../../frontend/src/features/game-explorer/components/PayoffSliceExplorer.tsx) now consume backend boolean flags (`is_best_response`, `is_strict_best_response`, `is_profitable`, `is_payoff_equivalent`) and precomputed `delta`/`alternative_payoff`/`regret` directly. When `best_responses` is empty/absent, the UI displays an explicit `"Unavailable"` diagnostic state and suppresses fabricated `BR`/`Δ→` badges and slice arrows.
- **Best-Response Diagnostics ([`SelectedProfileInspector.tsx`](../../frontend/src/features/game-explorer/components/SelectedProfileInspector.tsx)):**
  - Displays backend-reported profitable deviations (`a_i' (EU=..., +Δ)`) when `has_profitable_deviation` is true, strict vs. weak best-response confirmation driven solely by `is_strict_best_response`, or an explicit unavailable message if omitted.

---

## 5. `3×3` Payoff-Slice Implementation ([`PayoffSliceExplorer.tsx`](../../frontend/src/features/game-explorer/components/PayoffSliceExplorer.tsx))

- Selects two variable hospitals (automatically swapping if the same hospital is chosen on both axes and auto-assigning the remaining third hospital as fixed) plus a `ToggleGroup` over `{0, 0.5, 1}` for the fixed hospital.
- Looks up every cell strictly from the enriched `payoff_table` rows (`buildPayoffSliceGrid`), guaranteeing 100% parity with the 27-profile table (verified in Vitest, Playwright, and live backend runs).
- Renders directional improvement arrows (`↑`/`↓` along the vertical hospital axis, `←`/`→` along the horizontal axis) strictly by mapping discrete strategy coordinates from backend-provided `is_profitable` deviation records (`profitableAlternatives`). If `best_responses` is empty, arrows are omitted and an unavailable legend note is displayed.

---

## 6. Scenario Lab Integration

- Extends the existing Phase 8C Zustand store ([`scenarioStore.ts`](../../frontend/src/features/scenario-lab/store/scenarioStore.ts)) with `loadFromGameProfile(...)` and `gameHandoffNotice` — introducing zero duplicate Scenario Lab stores and zero `localStorage` usage.
- Preserves exact strategy levels $(a_1, a_2, a_3) \in \{0, 0.5, 1\}^3$ (explicitly verified with `0.5`), mechanism (`M1` or `M2`), hospitals, weights, transport costs, and chosen scenario $\omega \in \Omega$, displays `"Imported from Game Explorer (Custom)"` in [`ScenarioPresetSelector.tsx`](../../frontend/src/features/scenario-lab/components/ScenarioPresetSelector.tsx), and renders a dismissible multi-scenario context notice ([`ScenarioLabPage.tsx`](../../frontend/src/features/scenario-lab/ScenarioLabPage.tsx)) explaining when single-scenario clearing differs from a multi-scenario game expectation.

---

## 7. Accessibility & Responsive Behavior

- Semantic `<table>` with `<caption>`, `<th scope="col">` / `<th scope="row">`, accessible sort buttons, `aria-pressed` filter pills and slice cells, `Tooltip` triggers with `aria-describedby` explaining PoA/PoS and best-response cells, and icons/badges paired with text labels.
- At `< 768px` (`390×844` mobile), the 27-profile desktop table switches cleanly to stacked mobile profile cards (`data-testid="mobile-profile-cards"`), and the 3×3 payoff slice stays contained in `relative overflow-x-auto` with verified zero page horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).

---

## 8. Dependencies Added

- **None.** Phase 8D added zero new npm or Python dependencies (`npm --prefix frontend ci` verified `312` packages from existing lockfile).

---

## 9. Production Bundle Sizes (`npm --prefix frontend run build`)

- `dist/index.html`: `1.32 kB` (`gzip: 0.66 kB`)
- Entry CSS: `15.19 kB` (`gzip: 2.75 kB`) + `43.38 kB` (`gzip: 8.53 kB`)
- Entry JS: `250.29 kB` (`gzip: 86.83 kB`) + `353.63 kB` (`gzip: 109.65 kB`)
- Shared [`scenarioStore`](../../frontend/src/features/scenario-lab/store/scenarioStore.ts) chunk: `16.24 kB` (`gzip: 5.28 kB`)
- Lazy [`LogicExplorerPage`](../../frontend/src/features/logic-explorer/LogicExplorerPage.tsx): `28.61 kB` (`gzip: 7.83 kB`)
- Lazy [`ScenarioLabPage`](../../frontend/src/features/scenario-lab/ScenarioLabPage.tsx): `49.25 kB` (`gzip: 11.59 kB`)
- Lazy [`GameExplorerPage`](../../frontend/src/features/game-explorer/GameExplorerPage.tsx): `49.67 kB` (`gzip: 12.88 kB`)

---

## 10. Unit, Component, E2E & Live Integration Verification

Verified after all Phase 8D.1 edits:

| Check | Outcome | Observed Result |
|---|---|---|
| `npm --prefix api-client run check` | **PASS** | `openapi.json` match, `openapi.d.ts` up to date, `tsc --noEmit` clean |
| `npm --prefix frontend ci --offline` | **PASS** | `312` packages installed reproducibly from lockfile (`24s`) |
| `npm --prefix frontend run typecheck` | **PASS** | `0` TS errors (`tsconfig.app.json` & `tsconfig.node.json`) |
| `npm --prefix frontend run lint` | **PASS** | `0` ESLint errors/warnings |
| `npm --prefix frontend run test:run` | **PASS** | `8` Vitest files, `27` passed (`9.76s`; [`gameExplorer.test.tsx`](../../frontend/src/test/gameExplorer.test.tsx) uses verbatim backend fixtures [`baselineGameSolveFixtures.ts`](../../frontend/src/test/fixtures/baselineGameSolveFixtures.ts) and tests empty `best_responses` degradation) |
| `npm --prefix frontend run build` | **PASS** | `4.11s`; lazy `GameExplorerPage` chunk `12.88 kB` gzip |
| `npm --prefix frontend run test:e2e` | **PASS** | `4` Playwright specs passed (`10.8s`): `foundation.spec.ts`, `logic-explorer.spec.ts`, `scenario-lab.spec.ts`, `game-explorer.spec.ts` |
| Live FastAPI (`uvicorn`) + Vite preview E2E | **PASS** | `LIVE_8D1_OK M1=[profiles=27,equilibria=6,poa=1.799678815807848,row_101_h1_regret=266.1,row_101_h3_regret=47.25] M2=[profiles=27,equilibria=6,strict=0,weak=6] mobileOverflow=false consoleErrors=0` |

---

## 11. Backend & Core Regression Results

| Check | Outcome | Observed Result |
|---|---|---|
| `uv lock --check`, `ruff check core api cli`, `ruff format --check core api cli`, `uv run mypy core api cli` | **PASS** | `59` locked packages, `72` files formatted, `72` mypy source files clean |
| `.venv\Scripts\python.exe -m pytest cli/tests -q` | **PASS** | `4 passed in 14.49s` |
| `.venv\Scripts\python.exe -m pytest core/tests -q` | **PASS** | `194 passed in 260.74s` (includes exact `find_pure_nash` and `min_regret_profile` consistency invariants at `tol=0` and positive tolerances) |
| `.venv\Scripts\python.exe -m pytest api/tests -v` | **122 passed, 1 skipped, 0 failed** | Ran sequentially (`72.46s`); Windows symlink test skipped (`[WinError 1314]`). All schema, router, `tol > 0` parity, heterogeneous-weight, Stage E2 process-isolation, limit, CORS, scenario-gen, and OpenAPI contract checks passed. |

---

## 12. Captured Visual Evidence

### Light Theme Desktop (`1280×800`, Live `/api/game/solve`)
![Game Explorer Desktop Light](assets/phase_8d_desktop_light.png)

### Dark Theme Desktop (`1280×800`)
![Game Explorer Desktop Dark](assets/phase_8d_desktop_dark.png)

### `3×3` Payoff-Slice Explorer (`H1 × H2`, `H3 = 0.5`, `(0, 0.5, 0.5)` selected)
![Payoff Slice](assets/phase_8d_payoff_slice.png)

### Equilibrium-Highlighted 27-Profile Table
![Equilibria Table](assets/phase_8d_equilibria_table.png)

### Non-Equilibrium Profile Deviation Diagnostics (`(1, 0, 1)`)
![Non-Equilibrium Deviations](assets/phase_8d_non_equilibrium_deviations.png)

### Mobile Layout (`390×844`, Compact Cards, Zero Horizontal Overflow)
![Game Explorer Mobile](assets/phase_8d_mobile.png)

---

## 13. Known Limitations

- **Backward-compatible empty `best_responses` fallback:** `ProfilePayoffRecord.best_responses` defaults to `[]` for legacy/minimal schema construction. Real `/api/game/solve` responses always populate one record per hospital; if a synthetic/legacy response omits `best_responses`, the frontend intentionally shows `"Unavailable"` diagnostics and suppresses `BR`/`Δ→` badges and slice arrows instead of recomputing them client-side.
- **Windows symlink test skip:** In `api/tests/test_routers_stage_d.py`, `test_experiments_real_os_symlinks_rejected` skips cleanly on Windows hosts lacking Developer Mode symlink privilege (`[WinError 1314]`); Linux CI exercises the real OS symlink path.
- **Single-scenario vs. multi-scenario clearing:** Opening a profile from a multi-scenario ensemble ($|\Omega| = 3$) into Scenario Lab (`POST /api/clear`) clears one explicitly chosen scenario at a time, and an explicit notice banner informs the user.

---

## 14. Exact Changed & Added Files (Phase 8D + 8D.1)

### Phase 8D.1 Core, API & OpenAPI Contract Changes
- [`core/src/vitallink_core/game_theory/equilibrium.py`](../../core/src/vitallink_core/game_theory/equilibrium.py) — shared `_evaluate_player_deviations()`, `UnilateralDeviationOption`, `PlayerBestResponse`, and `evaluate_profile_best_responses()`
- [`core/tests/unit/test_equilibrium.py`](../../core/tests/unit/test_equilibrium.py) — 3 comprehensive best-response & `tol` consistency invariant tests
- [`api/app/schemas.py`](../../api/app/schemas.py) — `ProfileDeviationAlternativeRecord`, `ProfilePlayerBestResponseRecord`, and `ProfilePayoffRecord.best_responses`
- [`api/app/workers.py`](../../api/app/workers.py) — `game_solve_worker()` wiring to `evaluate_profile_best_responses()`
- [`api/tests/test_schemas_stage_c.py`](../../api/tests/test_schemas_stage_c.py), [`api/tests/test_routers_stage_d.py`](../../api/tests/test_routers_stage_d.py), [`api/tests/test_openapi_contract_stage_f.py`](../../api/tests/test_openapi_contract_stage_f.py)
- [`api-client/openapi.json`](../../api-client/openapi.json), [`api-client/src/generated/openapi.d.ts`](../../api-client/src/generated/openapi.d.ts)

### Phase 8D & 8D.1 Frontend Files
- [`frontend/src/features/game-explorer/GameExplorerPage.tsx`](../../frontend/src/features/game-explorer/GameExplorerPage.tsx)
- [`frontend/src/features/game-explorer/hooks/useGameSolve.ts`](../../frontend/src/features/game-explorer/hooks/useGameSolve.ts)
- [`frontend/src/features/game-explorer/utils/baselineGameConfigs.ts`](../../frontend/src/features/game-explorer/utils/baselineGameConfigs.ts)
- [`frontend/src/features/game-explorer/utils/gamePresentation.ts`](../../frontend/src/features/game-explorer/utils/gamePresentation.ts)
- [`frontend/src/features/game-explorer/components/GameConfigBar.tsx`](../../frontend/src/features/game-explorer/components/GameConfigBar.tsx)
- [`frontend/src/features/game-explorer/components/EquilibriumAndEfficiencySummary.tsx`](../../frontend/src/features/game-explorer/components/EquilibriumAndEfficiencySummary.tsx)
- [`frontend/src/features/game-explorer/components/ProfileTable.tsx`](../../frontend/src/features/game-explorer/components/ProfileTable.tsx)
- [`frontend/src/features/game-explorer/components/PayoffSliceExplorer.tsx`](../../frontend/src/features/game-explorer/components/PayoffSliceExplorer.tsx)
- [`frontend/src/features/game-explorer/components/SelectedProfileInspector.tsx`](../../frontend/src/features/game-explorer/components/SelectedProfileInspector.tsx)
- [`frontend/src/test/fixtures/baselineGameSolveFixtures.ts`](../../frontend/src/test/fixtures/baselineGameSolveFixtures.ts)
- [`frontend/src/test/gameExplorer.test.tsx`](../../frontend/src/test/gameExplorer.test.tsx)
- [`frontend/e2e/game-explorer.spec.ts`](../../frontend/e2e/game-explorer.spec.ts)
- [`docs/reports/PHASE_8D_VERIFICATION.md`](PHASE_8D_VERIFICATION.md) and [`docs/reports/assets/phase_8d_*.png`](assets/)

### Minimal Integration Edits in Existing Frontend Files
- [`frontend/src/api/types.ts`](../../frontend/src/api/types.ts) (`GameSolve*`, `ProfilePlayerBestResponseRecord`, and `ProfileDeviationAlternativeRecord` generated type re-exports)
- [`frontend/src/app/App.tsx`](../../frontend/src/app/App.tsx) (+5/-1 lines: lazy-loaded `/game` route)
- [`frontend/src/app/routes.ts`](../../frontend/src/app/routes.ts) (+1/-1 lines: `/game` `status: "active"`)
- [`frontend/src/features/scenario-lab/store/scenarioStore.ts`](../../frontend/src/features/scenario-lab/store/scenarioStore.ts) (+41 lines: `loadFromGameProfile`, `gameHandoffNotice`)
- [`frontend/src/features/scenario-lab/components/ScenarioPresetSelector.tsx`](../../frontend/src/features/scenario-lab/components/ScenarioPresetSelector.tsx) (+17/-7 lines: display `"Imported from Game Explorer (Custom)"` cleanly)
- [`frontend/src/features/scenario-lab/ScenarioLabPage.tsx`](../../frontend/src/features/scenario-lab/ScenarioLabPage.tsx) (+36/-1 lines: render dismissible Game Explorer handoff banner)
- [`frontend/src/test/navigation.test.tsx`](../../frontend/src/test/navigation.test.tsx) (+48/-3 lines: update `/game` active test & point placeholder assertion to `/results`)

---

## 15. Final Git Status

Nothing committed or pushed. Core Phases 0–6 mathematical behavior, `cli/`, and all Phase 8A–8C features remain preserved (`git status --short` verified cleanly across `core/`, `api/`, `api-client/`, `frontend/`, and `docs/`).
