# Phase 8C Verification Report: Scenario Lab & Interactive Network View

**Status:** PASS (Phase 8C Scenario Lab & Network View Complete; Ready for Review before Phase 8D)  
**Date:** 2026-12-16  
**Route:** `/lab` ([`ScenarioLabPage.tsx`](../../frontend/src/features/scenario-lab/ScenarioLabPage.tsx), lazy-loaded via `React.lazy` in [`App.tsx`](../../frontend/src/app/App.tsx))  
**Source of Truth:** `GET /api/presets` & `POST /api/clear` (`vitallink_core` min-cost flow + local-first + reserve/reciprocity rules)  
**Screenshots:** [`phase_8c_desktop_light.png`](assets/phase_8c_desktop_light.png) · [`phase_8c_desktop_dark.png`](assets/phase_8c_desktop_dark.png) · [`phase_8c_m1_comparison.png`](assets/phase_8c_m1_comparison.png) · [`phase_8c_m2_reciprocity.png`](assets/phase_8c_m2_reciprocity.png) · [`phase_8c_m0_empty_transfers.png`](assets/phase_8c_m0_empty_transfers.png) · [`phase_8c_transfer_selected.png`](assets/phase_8c_transfer_selected.png) · [`phase_8c_what_changed.png`](assets/phase_8c_what_changed.png) · [`phase_8c_mobile.png`](assets/phase_8c_mobile.png)

> [!IMPORTANT]
> **Mathematical Source of Truth & Package Isolation:** Zero allocation optimizations, substitution solvers, or min-cost flow computations execute in browser JavaScript. Every local exact match (`local_first`), local substitution (`local_subs`), inter-hospital shipment (`transfers`), `unmet`, `leftover`, `export_caps`, `inflow_caps`, `objective`, and per-hospital cost attribution (`hospital_attributions`) comes directly from `POST /api/clear`. `git diff --name-only -- core cli api api-client` confirmed zero changes to backend or contract packages.

---

## 1. Implemented Architecture & Components

1. **Generated OpenAPI Types (`frontend/src/api/types.ts`):**
   - Re-exported `DemoPreset`, `PresetsResponse`, `ClearRequest`, `ClearResponse`, `ClearMechanismCode`, `HospitalConfig`, `HospitalGroupQty`, `LocalSubRecord`, `TransferRecord`, `HospitalClearAttributionRecord`, `DemandScenarioConfig`, `WeightsConfig`, and `SharingLevel` directly from `@vitallink/api-types` (`api-client/src/generated/openapi.d.ts`).
2. **Zustand Store (`frontend/src/features/scenario-lab/store/scenarioStore.ts`):**
   - Owns all user-controlled Scenario Lab state (loaded presets, active preset ID, `isCustomEdited` dirty state, working `draftConfig`, editor tab, selected hospital node, and selected directed transfer corridor) with zero `localStorage` persistence.
   - Exposes `hydratePresets`, `selectPreset`, `resetActivePreset`, `setMechanism`, `setHospitalSharing`, `setAllHospitalsSharing`, `setBloodCellValue`, `setTransportCost`, and `setWeightValue`.
3. **Configuration Workspace (`frontend/src/features/scenario-lab/components/`):**
   - [`ScenarioPresetSelector.tsx`](../../frontend/src/features/scenario-lab/components/ScenarioPresetSelector.tsx): Switch between server presets (`worked_example`, `baseline_normal`, `baseline_surge_h2`), view custom-edit status, and reset cleanly.
   - [`MechanismSelector.tsx`](../../frontend/src/features/scenario-lab/components/MechanismSelector.tsx): Toggle between `M0`, `M1`, `M2`, and `M3-pool` (`M3-opt` excluded per `ClearRequest` schema), showing the exact documented cap rules.
   - [`StrategyControls.tsx`](../../frontend/src/features/scenario-lab/components/StrategyControls.tsx): Per-hospital `{0, 0.5, 1}` commitment toggles plus quick `All 0`, `All 0.5`, and `All 1` buttons.
   - [`HospitalEditor.tsx`](../../frontend/src/features/scenario-lab/components/HospitalEditor.tsx) & [`ConfigurationPanel.tsx`](../../frontend/src/features/scenario-lab/components/ConfigurationPanel.tsx): Tabbed editors for all 8 ABO/Rh groups across up to 3 hospitals (`Inventory`, `Demand`, `Reserve`, `Weights & Costs`) plus immediate client validation guarding non-negative integers and `MAX_LIVE_HOSPITALS = 3`.
4. **Debounced Solver Integration & Race Safety (`frontend/src/features/scenario-lab/hooks/`):**
   - [`useScenarioPresets.ts`](../../frontend/src/features/scenario-lab/hooks/useScenarioPresets.ts): Consumes `GET /api/presets` via TanStack Query with `BackendWakingState` and manual retry.
   - [`useScenarioClear.ts`](../../frontend/src/features/scenario-lab/hooks/useScenarioClear.ts): Canonical request fingerprinting (`fingerprintClearRequest`), `350ms` edit debounce, `AbortController` cancellation + monotonic sequence ID (`requestSeqRef`) dropping stale out-of-order responses, zero automatic retries on `POST`, client-side block on invalid inputs, and preservation of the last valid `ClearResponse` on API failure.
5. **Interactive Network View & Results Breakdown (`frontend/src/features/network/` & `scenario-lab/components/`):**
   - [`HospitalNetwork.tsx`](../../frontend/src/features/network/HospitalNetwork.tsx), [`HospitalNode.tsx`](../../frontend/src/features/network/HospitalNode.tsx), [`TransferEdge.tsx`](../../frontend/src/features/network/TransferEdge.tsx): `@xyflow/react` desktop graph displaying hospital summaries, directional edges with unit-scaled thickness, clickable edge badges, and non-error empty-transfer status banner when `transfers.length === 0`.
   - [`TransferList.tsx`](../../frontend/src/features/network/TransferList.tsx): Accessible transfer schedule rendered across viewports and used as the primary compact view below `768px`, with corridor filtering synchronized with clicked network edges.
   - [`ResultsSummary.tsx`](../../frontend/src/features/scenario-lab/components/ResultsSummary.tsx), [`ShortagePanel.tsx`](../../frontend/src/features/scenario-lab/components/ShortagePanel.tsx), [`WhatChangedPanel.tsx`](../../frontend/src/features/scenario-lab/components/WhatChangedPanel.tsx): KPI totals, explicit separation of `local_first`, `local_subs`, incoming/outgoing `transfers`, `export_caps`, `inflow_caps`, `unmet`, `leftover`, and strict before/after deltas across consecutive valid `ClearResponse` snapshots (never comparing pending or failed runs).

---

## 2. Mathematical Verification Against Live FastAPI Backend

Executed end-to-end against live `uvicorn app.main:app --app-dir api` (`http://127.0.0.1:8000`) + built Vite preview (`http://localhost:5173`) using the `PROJECT_OVERVIEW.md §11` worked-example preset (`O+`, A=`30/10/8`, B=`5/20/0`, C=`15/12/5`):

| Mechanism & Profile | Transferred (`A → B`) | Total Unmet (`B`) | Observed UI Assertion |
|---|---|---|---|
| `M1`, `A=0, B=0, C=0` | `0u` | `15u` | `kpi-transferred-units = "0u"`, `kpi-total-unmet = "15u"` |
| `M1`, `A=0.5, B=0, C=0` | `6u` | `9u` | `kpi-transferred-units = "6u"`, `kpi-total-unmet = "9u"` |
| `M1`, `A=1, B=0, C=0` | `12u` | `3u` | `kpi-transferred-units = "12u"`, `kpi-total-unmet = "3u"` |
| `M2`, `A=1, B=0, C=0` | `0u` received | `15u` | `kpi-transferred-units = "0u"`, `kpi-total-unmet = "15u"` |
| `M2`, `A=1, B=0.5, C=0` | `7u` received | `8u` | `kpi-transferred-units = "7u"`, `kpi-total-unmet = "8u"` |
| `M2`, `A=1, B=1, C=0` | `12u` received | `3u` | `kpi-transferred-units = "12u"`, `kpi-total-unmet = "3u"` |
| `M0`, `A=1, B=1, C=0` | `0u` transfers | `15u` | `network-empty-transfers-banner` visible, `0` transfers |

Live run verification output:  
`LIVE_BACKEND_8C_OK M1=[15,9,3] M2_RECV=[0,7,12] M2_UNMET=[15,8,3] M0_EMPTY=OK MOBILE_OVERFLOW=false CONSOLE_ERRORS=0`

---

## 3. Dependencies & Production Bundle Split

- **Added Dependency (`frontend/package.json`):** `zustand` (`^5.1.0`) for Scenario Lab client configuration/UI state.
- **Production Build (`npm --prefix frontend run build`):**
  - `dist/index.html`: `1.32 kB` (`gzip: 0.66 kB`)
  - Initial entry CSS: `15.19 kB` (`gzip: 2.75 kB`) + `41.59 kB` (`gzip: 8.29 kB`)
  - Initial entry JS: `250.84 kB` (`gzip: 87.08 kB`) + `353.28 kB` (`gzip: 109.54 kB`)
  - Lazy `/logic` chunk (`LogicExplorerPage`): `28.26 kB` (`gzip: 7.75 kB`)
  - Lazy `/lab` chunk (`ScenarioLabPage`): `63.18 kB` (`gzip: 15.35 kB`)

---

## 4. Verification Summary (All Executed After Final Edit)

| Check | Outcome | Observed Result |
|---|---|---|
| `npm --prefix frontend run typecheck` | **PASS** | `0` TS errors across `tsconfig.app.json` & `tsconfig.node.json` |
| `npm --prefix frontend run lint` | **PASS** | `0` ESLint errors/warnings |
| `npm --prefix frontend run build` | **PASS** | Built in `3.56s`; lazy `ScenarioLabPage` chunk emitted (`15.35 kB` gzip) |
| `npm --prefix frontend run test:run` | **PASS** | `7` Vitest files, `23` tests passed (incl. `4` tests in `scenarioLab.test.tsx`) |
| `npm --prefix frontend run test:e2e` | **PASS** | `3` Playwright specs passed (`10.3s`): `foundation.spec.ts`, `logic-explorer.spec.ts`, `scenario-lab.spec.ts` |
| Live backend (`uvicorn` + `vite preview`) E2E | **PASS** | `M1=[15,9,3]`, `M2_RECV=[0,7,12]`, `M2_UNMET=[15,8,3]`, `M0_EMPTY=OK`, `MOBILE_OVERFLOW=false`, `CONSOLE_ERRORS=0` |
| `npm --prefix api-client run check` | **PASS** | `openapi.json` match, `openapi.d.ts` fresh, `tsc --noEmit` clean |
| `uv lock --check`, `ruff`, `mypy` | **PASS** | `59` packages resolved, `74` files formatted, `40` mypy source files clean |
| `uv run pytest api/tests/test_routers_stage_d.py -k "presets or clear" -q` | **PASS** | `4 passed, 11 deselected` (`13.53s`) outside sandbox |
| `git diff --name-only -- core cli api api-client` | **PASS** | Empty output (backend & contract packages completely unmodified) |

---

## 5. Captured Visual Evidence

### Light Theme Desktop (`1280×800`, Live FastAPI `/api/clear` Worked Example)
![Scenario Lab Desktop Light](assets/phase_8c_desktop_light.png)

### Dark Theme Desktop (`1280×800`, `M1` Full Sharing `a_A=1`)
![Scenario Lab Desktop Dark](assets/phase_8c_desktop_dark.png)

### `M1` Before/After Comparison & What Changed Card
![M1 Comparison](assets/phase_8c_m1_comparison.png)
![What Changed Panel](assets/phase_8c_what_changed.png)

### `M2` Reciprocity Cap (`A=1, B=0.5 → 7u transferred, 8u unmet`) & `M0` Empty Transfers
![M2 Reciprocity](assets/phase_8c_m2_reciprocity.png)
![M0 Empty Transfers](assets/phase_8c_m0_empty_transfers.png)

### Clicked Transfer Edge Highlight & Mobile Responsive Layout (`390×844`)
![Transfer Selected](assets/phase_8c_transfer_selected.png)
![Mobile Layout](assets/phase_8c_mobile.png)
