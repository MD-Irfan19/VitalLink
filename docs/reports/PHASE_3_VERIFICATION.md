# Phase 3 Verification Report: Scenarios, Cost Attribution, Utilities & Future Exposure

**Status:** PASS  
**Date:** 2026-12-08  
**Modules:** `simulation/demand.py`, `simulation/scenarios.py`, `game_theory/future_exposure.py`, `game_theory/utility.py`  
**Tests:** `core/tests/unit/test_demand_and_scenarios.py`, `core/tests/unit/test_future_exposure.py`, `core/tests/unit/test_utility.py`, `core/tests/property/test_future_exposure_properties.py`

---

## 1. Implementation Summary

Phase 3 converts Phase 2 allocations into per-hospital cost attributions, one-step future-exposure retention incentives $F_i(L_i)$, single-scenario utilities $U_i(a, \omega)$, and expected utilities $EU_i(a)$ over validated finite scenario sets $\Omega$, alongside seeded Poisson demand sampling.

| Module | Responsibility |
|---|---|
| `core/src/vitallink_core/simulation/demand.py` | Explicit-seed `numpy.random.Generator` factory (`make_rng`), seeded `sample_poisson_demand`, and `Decimal` `scale_deterministic_demand`. |
| `core/src/vitallink_core/simulation/scenarios.py` | Immutable `NamedScenario` and `ScenarioSet` (with deterministic SHA-256 `omega_set_id`), builders for `normal`, `single_hospital_surge`, `multi_hospital_surge`, `single_group_surge`, `build_standard_scenario_set`, and `scenario_set_from_config`. |
| `core/src/vitallink_core/game_theory/future_exposure.py` | `local_unmet_demand` (reusing Phase 2 `clear` with `NoSharingAccess`), `future_exposure` ($F_i(L_i)$), and `FutureExposureCache` keyed by `(hospital, leftover_vector, omega_set_id)`. |
| `core/src/vitallink_core/game_theory/utility.py` | `HospitalWeights`, exact `Decimal` `compute_cost_attribution` ($TC_i$, $SC_i$, $s_i$ with conservation assertions), `hospital_leftover_vector`, `scenario_utilities`, `hospital_utility`, and `expected_utility` ($EU_i(a)$). |

---

## 2. Hand-Verified Two-Hospital Utility Example

The following example is derived independently by hand (`core/tests/unit/test_utility.py::test_hand_verified_two_hospital_utility_and_expected_utility`).

### Inputs
- **Hospitals:** `A`, `B` (blood groups `O-`, `O+`)
- **Initial inventory:** $I_A = (8\text{ O}^-, 4\text{ O}^+)$, $I_B = (1\text{ O}^-, 2\text{ O}^+)$
- **Reserves:** $M_A = (2\text{ O}^-, 1\text{ O}^+)$, $M_B = (0, 0)$
- **Replenishment:** $\rho_A = (1\text{ O}^-, 0\text{ O}^+)$, $\rho_B = (0, 0)$
- **Transport cost:** $c_{AB} = c_{BA} = 3$
- **System / hospital weights:** $\alpha = \lambda_s = 100$, $\beta = \lambda_t = 1$, $\gamma = \lambda_p = 2$, $\eta = \bar\eta = 10$, $\kappa = 1$, $\theta = 0.5$
- **Sharing profile & rule:** $a = (a_A = 0.5, a_B = 1.0)$ under **M1 (Open Access)**
- **Scenarios ($\Omega$, used for both period 1 and period-2 $F_i$):**
  - `w1` ($P = 0.6$): $q_A = (2\text{ O}^-, 4\text{ O}^+)$, $q_B = (0\text{ O}^-, 10\text{ O}^+)$
  - `w2` ($P = 0.4$): $q_A = (4\text{ O}^-, 4\text{ O}^+)$, $q_B = (0\text{ O}^-, 4\text{ O}^+)$

### Step-by-Step Calculations

1. **Scenario `w1` ($P = 0.6$):**
   - Local-first: $y^0_A = (2, 4) \Rightarrow \hat I_A = (6, 0), \hat q_A = (0, 0)$; $y^0_B = (0, 2) \Rightarrow \hat I_B = (1, 0), \hat q_B = (0, 8)$.
   - Caps: $E_A(\text{O}^-) = \lfloor 0.5(6 - 2) \rfloor = 2$, $V_B(\text{O}^+) = 8$.
   - Clearing: `B` uses $1\text{ O}^-$ locally for $\text{O}^+$ ($y_{B,\text{O}^-,\text{O}^+} = 1$); `A` transfers $2\text{ O}^-$ to `B` for $\text{O}^+$ ($x_{A,B,\text{O}^-,\text{O}^+} = 2$); unmet $s_A = 0$, $s_B = 8 - 1 - 2 = 5$.
   - Leftover: $L_A(\text{O}^-) = 6 - 0 - 2 + 1 = 5$, $L_A(\text{O}^+) = 0$; $L_B = (0, 0)$.
   - Cost attribution ($\theta = 0.5$, global $TC = 2 \cdot 3 = 6$, global $SC = (1 + 2)\cdot 1 = 3$):
     - `A`: $TC_A = 0.5 \cdot 6 = 3.0$, $SC_A = 2 \cdot 1 = 2.0$, $s_A = 0$.
     - `B`: $TC_B = 0.5 \cdot 6 = 3.0$, $SC_B = 1 \cdot 1 = 1.0$, $s_B = 5$.

2. **Scenario `w2` ($P = 0.4$):**
   - Local-first: $y^0_A = (4, 4) \Rightarrow \hat I_A = (4, 0)$; $y^0_B = (0, 2) \Rightarrow \hat I_B = (1, 0), \hat q_B = (0, 2)$.
   - Caps: $E_A(\text{O}^-) = \lfloor 0.5(4 - 2) \rfloor = 1$, $V_B(\text{O}^+) = 2$.
   - Clearing: $y_{B,\text{O}^-,\text{O}^+} = 1$, $x_{A,B,\text{O}^-,\text{O}^+} = 1$; unmet $s_A = 0$, $s_B = 0$.
   - Leftover: $L_A(\text{O}^-) = 4 - 0 - 1 + 1 = 4$, $L_B = (0, 0)$.
   - Cost attribution (global $TC = 3$, global $SC = 2$):
     - `A`: $TC_A = 1.5$, $SC_A = 1.0$, $s_A = 0$.
     - `B`: $TC_B = 1.5$, $SC_B = 1.0$, $s_B = 0$.

3. **Future Exposure $F_i(L_i)$:**
   - $L_A = \{O^-: 5\}$: $\mathrm{unmet}_A(\{5\}, w1) = 6 - 5 = 1$; $\mathrm{unmet}_A(\{5\}, w2) = 8 - 5 = 3 \implies F_A = 0.6(1) + 0.4(3) = \mathbf{1.8}$.
   - $L_A = \{O^-: 4\}$: $\mathrm{unmet}_A(\{4\}, w1) = 6 - 4 = 2$; $\mathrm{unmet}_A(\{4\}, w2) = 8 - 4 = 4 \implies F_A = 0.6(2) + 0.4(4) = \mathbf{2.8}$.
   - $L_B = \{0\}$: $\mathrm{unmet}_B(\{0\}, w1) = 10$; $\mathrm{unmet}_B(\{0\}, w2) = 4 \implies F_B = 0.6(10) + 0.4(4) = \mathbf{7.6}$.

4. **Utilities $U_i$ and Expected Utilities $EU_i$:**
   - $C_A(w1) = 100(0) + 1(3.0) + 2(2.0) + 10(1.8) = 25.0 \implies U_A(w1) = \mathbf{-25.0}$
   - $C_B(w1) = 100(5) + 1(3.0) + 2(1.0) + 10(7.6) = 581.0 \implies U_B(w1) = \mathbf{-581.0}$
   - $C_A(w2) = 100(0) + 1(1.5) + 2(1.0) + 10(2.8) = 31.5 \implies U_A(w2) = \mathbf{-31.5}$
   - $C_B(w2) = 100(0) + 1(1.5) + 2(1.0) + 10(7.6) = 79.5 \implies U_B(w2) = \mathbf{-79.5}$
   - $EU_A = 0.6(-25.0) + 0.4(-31.5) = \mathbf{-27.6}$
   - $EU_B = 0.6(-581.0) + 0.4(-79.5) = \mathbf{-380.4}$

All values above matched `clear()`, `scenario_utilities()`, and `expected_utility()` in `test_hand_verified_two_hospital_utility_and_expected_utility`.

---

## 3. Future-Exposure Cache Measurement

Measured across all $3^3 = 27$ strategy profiles on `experiments/configs/baseline_sample.yaml` (3 hospitals, 3 scenarios, `OpenAccess()`):

| Metric | Measured Value |
|---|---|
| Future-exposure evaluations | 243 |
| Cache hits | 230 |
| Cache misses (unique cache keys) | 13 |
| Cache hit rate | 94.65% (`0.9465`) |
| Exact parity (`cached_eus == uncached_eus`) | `True` |
| Measured elapsed time (cached vs. uncached) | `0.0164s` vs. `0.2265s` |

---

## 4. Manual Verification Checklist

- [x] **Worked example $F_A$ by hand for two leftover levels (`test_future_exposure_worked_example_manual_check`):** With $q_A(\text{O}^+) = 10$ ($P=1$), $L_A(\text{O}^+) = 20 \implies F_A = 0.0$ and $L_A(\text{O}^+) = 8 \implies F_A = 2.0$.
- [x] **Exporting more units never lowers $F_A$:** Verified on worked example ($2.0 \ge 0.0$) and via Hypothesis monotonicity property (`test_future_exposure_is_monotone_non_increasing_in_stock`, 60 randomized multi-scenario checks).
- [x] **Transport cost sums match across hospitals at $\theta = 0.5$ (and extremes $\theta = 0, 1$):** Verified in `test_cost_attribution_theta_extremes_and_conservation` and Hypothesis property test (`test_cost_attribution_conservation_property`, 50 randomized checks) using exact `Decimal` equality.
- [x] **Hospital with zero shortage, zero exports/TC, and zero SC has $U_i = -\eta_i F_i$ only (`test_utility_with_zero_shortage_tc_sc_equals_minus_eta_times_future_exposure`):** Observed $U_A = -14.0 = -7 \times 2.0$.

---

## 5. Quality, Regression & Test Results

Executed after the final edit:
- `uv run --no-sync ruff check .` — **Passed** (`All checks passed!`)
- `uv run --no-sync ruff format --check .` — **Passed** (`41 files already formatted`)
- `uv run --no-sync mypy` (`strict = true`) — **Passed** (`Success: no issues found in 36 source files`)
- `uv run --no-sync pytest -q` — **120 passed** (0 failed, 0 skipped, 0 xfailed):
  - All Phase 0–2 tests (including golden worked example and 500 MILP oracle checks): **100/100 PASSED**
  - Phase 3 tests (`test_demand_and_scenarios.py`, `test_future_exposure.py`, `test_utility.py`, `test_future_exposure_properties.py`): **20/20 PASSED**

---

## 6. Assumptions, Deviations, and Limitations

- **Runtime dependency declaration:** Added `"numpy>=2.0,<3"` explicitly to `core/pyproject.toml` (already locked at `numpy==2.5.5` in `uv.lock`) because `simulation/demand.py` uses `numpy.random.Generator` directly.
- **Scope:** Strictly limited to demand sampling, finite scenario builders, cost attribution, leftover consistency, one-step future exposure with caching, and hospital/expected utility. No equilibrium search, PoA/PoS, repeated games, Monte Carlo orchestration, API, or frontend code was added.
