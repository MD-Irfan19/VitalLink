# Phase 4 Verification Report: Game Engine, Social Cost, PoA, and PoS

**Status:** PASS  
**Date:** 2026-12-09  
**Modules:** `game_theory/strategies.py`, `game_theory/equilibrium.py`, `evaluation/social_cost.py`, `evaluation/metrics.py`  
**Tests:** `core/tests/unit/test_strategies.py`, `core/tests/unit/test_equilibrium.py`, `core/tests/unit/test_social_cost.py`, `core/tests/unit/test_metrics.py`, `core/tests/unit/test_h1.py`

---

## 1. Implementation Summary

Phase 4 builds the strategic game engine, social-cost and benchmark evaluators, Price of Anarchy / Price of Stability metrics, core Section 9 evaluation metrics, and the baseline H1 hypothesis evaluation directly on top of Phases 0–3 without duplicating allocation, cost attribution, future-exposure, or utility logic.

| Module | Responsibility |
|---|---|
| `core/src/vitallink_core/game_theory/strategies.py` | Frozen `Decimal` strategy levels `STRATEGY_LEVELS = (Decimal("0"), Decimal("0.5"), Decimal("1"))`, `enumerate_profiles(n_hospitals)`, `normalize_strategy_level`, `normalize_strategy_subset`, and `profile_to_dict`. |
| `core/src/vitallink_core/game_theory/equilibrium.py` | Immutable `PayoffTable`, `evaluate_strategic_game`, `build_payoff_table`, `find_pure_nash` (all equilibria, strict vs weak), `min_regret_profile` fallback, `analyze_equilibria`, and `check_weak_dominance`. |
| `core/src/vitallink_core/evaluation/social_cost.py` | System-weighted `scenario_social_cost` ($S(a,\omega)$), `social_cost` ($\bar{\mathcal{S}}(a)$), and `evaluate_social_costs_and_benchmarks` (`M3-pool` and `M3-opt` over M1). |
| `core/src/vitallink_core/evaluation/metrics.py` | `price_of_anarchy_and_stability` (with zero-denominator absolute gap and labeled epsilon-fallback), `cooperation_efficiency`, `compute_profile_metrics`, and `evaluate_mechanism`. |

---

## 2. Strategy Enumeration Verification

- `STRATEGY_LEVELS` encodes $A_i = \{0, 0.5, 1\}$ as `(Decimal("0"), Decimal("0.5"), Decimal("1"))`.
- `enumerate_profiles(n_hospitals)` validates positive non-bool integer hospital counts and yields deterministic lexicographic Cartesian product tuples:
  - $n = 1 \Rightarrow 3^1 = 3$ profiles
  - $n = 2 \Rightarrow 3^2 = 9$ profiles
  - $n = 3 \Rightarrow 3^3 = 27$ profiles (`('0','0','0')` first, `('1','1','1')` last)
  - $n = 4 \Rightarrow 3^4 = 81$ profiles
- Invalid inputs (`0`, `-1`, `-3`, `True`, `False`, `2.5`, non-frozen commitment levels such as `-0.5`, `0.25`, `1.5`, `nan`) are rejected with `ValueError`.

---

## 3. Payoff Table and Game Engine Design

- `PayoffTable` stores immutable `(players, strategy_sets, payoffs)` backed by `MappingProxyType`, rejecting missing profiles, duplicate profiles, mismatched player counts, non-unique/blank player IDs, and non-finite payoffs. Supports both full `(0, 0.5, 1)` games and 2-strategy subsets `(0, 1)` for classic fixtures.
- `evaluate_strategic_game(...)` evaluates every profile once across all $\omega \in \Omega$ via Phase 2 `clear(...)` and Phase 3 `expected_utility(...)` (plus shared `FutureExposureCache`), returning both the `PayoffTable` and cached per-profile scenario allocations for downstream social-cost and §9 metric evaluation.

---

## 4. Pure Nash Equilibrium Verification

- `find_pure_nash(payoff_table)` checks every profile $a \in A$ against all unilateral deviations $a_i' \in A_i \setminus \{a_i\}$ and returns every profile satisfying $EU_i(a_i^*, a_{-i}^*) \ge EU_i(a_i', a_{-i}^*)$ along with per-player `Equilibrium` records.
- `core/tests/unit/test_equilibrium.py` and `core/tests/unit/test_h1.py` include `_independent_brute_force_nash`, which independently enumerates every profile and unilateral deviation without calling `find_pure_nash` and asserts exact equality on equilibrium profiles and `strict` flags across all fixtures and all 27 baseline profiles.

---

## 5. Strict vs Weak Equilibrium Classification

A pure Nash equilibrium is classified `strict=True` if and only if every unilateral deviation for every player yields strictly lower expected utility ($EU_i(a_i^*, a_{-i}^*) > EU_i(a_i', a_{-i}^*)$); if any alternative deviation yields equal expected utility while no deviation strictly improves, it is classified `strict=False`. Exact `Decimal` comparisons are used by default (`tolerance=Decimal("0")`).

---

## 6. Classic Game Fixture Verification

Verified in `core/tests/unit/test_equilibrium.py` using strategy labels `(0, 1)`:

| Fixture | Equilibria Found | Strict/Weak | Expected Behavior | Result |
|---|---|---|---|---|
| Prisoner's Dilemma | `((0, 0),)` (Defect, Defect) | 1 strict, 0 weak | Unique strict NE; Defect strictly dominates Cooperate | PASS |
| Coordination Game | `((0, 0), (1, 1))` | 2 strict, 0 weak | Two distinct equilibria correctly identified | PASS |
| Tied-payoff game | Weak equilibrium identified | Weak (`strict=False`) | Equal alternative payoff triggers weak classification | PASS |
| Matching Pennies | None (`()`) | 0 pure NE | Activates min-max regret fallback (`max_regret = 2`) | PASS |

---

## 7. Minimum-Maximum Regret Fallback Verification

- `min_regret_profile(payoff_table)` evaluates $R_i(a) = \max_{a_i'} [EU_i(a_i', a_{-i}) - EU_i(a)]_+$ and $R_{\max}(a) = \max_i R_i(a)$ across all profiles, breaking ties deterministically by lexicographic profile order.
- Returns `RegretResult(..., is_pure_nash=False)`. In `analyze_equilibria(payoff_table)`, pure equilibria take precedence whenever `equilibria` is non-empty; `epsilon_fallback` is populated only when no pure Nash equilibrium exists.

---

## 8. Social Cost and Social Optimum (`M3-opt`) vs `M3-pool` Benchmark

Using `PROJECT_OVERVIEW.md` Model 5 with common system weights:
$$S(a, \omega) = \lambda_s \sum_{i} s_i + \lambda_t TC + \lambda_p SC + \bar{\eta} \sum_{i} F_i(L_i), \qquad \bar{\mathcal{S}}(a) = \sum_{\omega \in \Omega} P(\omega)\,S(a, \omega)$$

- Independent component recomputation passes in `core/tests/unit/test_social_cost.py`.
- `evaluate_social_costs_and_benchmarks` keeps `OpenAccess` (M1) clearing rules intact and separates mechanism rules from benchmark profile selection:
  - `M3-pool`: fixed profile $(1, \dots, 1)$ under M1.
  - `M3-opt`: $\arg\min_{a \in A} \bar{\mathcal{S}}(a)$ over all $3^n$ profiles under M1 (deterministic lexicographic tie-breaking).
  - Verified $\bar{\mathcal{S}}(a^{M3\text{-opt}}) \le \bar{\mathcal{S}}(a^{M3\text{-pool}})$.

---

## 9. PoA and PoS Evaluation

- When pure Nash equilibria exist and $\bar{\mathcal{S}}(a^{M3\text{-opt}}) > 0$:
  $$\text{PoA} = \frac{\max_{a \in NE} \bar{\mathcal{S}}(a)}{\bar{\mathcal{S}}(a^{M3\text{-opt}})}, \qquad \text{PoS} = \frac{\min_{a \in NE} \bar{\mathcal{S}}(a)}{\bar{\mathcal{S}}(a^{M3\text{-opt}})}, \qquad \text{PoA} \ge \text{PoS} \ge 1$$
- **Zero-denominator fallback:** when $\bar{\mathcal{S}}(a^{M3\text{-opt}}) = 0$, ratio fields are omitted (`None`), `metric_kind="absolute_gap"`, and `poa_gap` / `pos_gap` report $\bar{\mathcal{S}}(a) - \bar{\mathcal{S}}(a^{M3\text{-opt}})$ (`0` when both costs are `0`).
- **No pure NE fallback:** never divides by an empty set or reports the fallback as a pure NE; uses `epsilon_fallback = min_regret_profile(...)` with `has_pure_equilibrium=False` and `metric_kind="epsilon_fallback_ratio"` or `"epsilon_fallback_absolute_gap"`.

---

## 10. Core Section 9 Evaluation Metrics

Verified in `core/tests/unit/test_metrics.py`:

- `ProfileMetrics`: `total_demand`, `unmet_demand`, `demand_fulfillment_rate`, `transport_cost`, `substitution_cost`, `retained_inventory` ($\sum_i \sum_g L_{ig}^{\text{before } \rho}$), `future_exposure`, and `social_cost`.
- `cooperation_efficiency`: $(UD_{M0} - UD_k) / (UD_{M0} - UD_{M3\text{-pool}})$, returning `None` when $UD_{M0} = UD_{M3\text{-pool}}$ (zero improvement denominator).

---

## 11. Baseline H1 Hypothesis Analysis (`experiments/configs/baseline_sample.yaml`)

Evaluated under **M1 (`OpenAccess`)** with $\lambda_s = 1000$, $\lambda_t = 1$, $\lambda_p = 2$, $\bar{\eta} = 50$, $\kappa = 1$, $\theta = 0.5$, and scenarios `normal` ($0.5$), `surge_h2` ($0.3$), `surge_o_neg` ($0.2$).

### All 27 Strategy Profiles

| Profile `(H1, H2, H3)` | `EU_H1` | `EU_H2` | `EU_H3` | Social Cost $\bar{\mathcal{S}}(a)$ | Pure NE? |
|---|---:|---:|---:|---:|---|
| `(0, 0, 0)` | `-365.0` | `-13640.0` | `-1460.0` | `15465.000` | Yes (Weak) |
| `(0, 0, 0.5)` | `-365.0` | `-13640.0` | `-1460.0` | `15465.000` | Yes (Weak) |
| `(0, 0, 1)` | `-365.0` | `-12443.0` | `-1523.0` | `14331.0000` | No |
| `(0, 0.5, 0)` | `-365.0` | `-13640.0` | `-1460.0` | `15465.000` | Yes (Weak) |
| `(0, 0.5, 0.5)` | `-365.0` | `-13640.0` | `-1460.0` | `15465.000` | Yes (Weak) |
| `(0, 0.5, 1)` | `-365.0` | `-12443.0` | `-1523.0` | `14331.0000` | No |
| `(0, 1, 0)` | `-365.0` | `-13640.0` | `-1460.0` | `15465.000` | Yes (Weak) |
| `(0, 1, 0.5)` | `-365.0` | `-13640.0` | `-1460.0` | `15465.000` | Yes (Weak) |
| `(0, 1, 1)` | `-365.0` | `-12443.0` | `-1523.0` | `14331.0000` | No |
| `(0.5, 0, 0)` | `-451.4` | `-10945.4` | `-1460.0` | `12856.8000` | No |
| `(0.5, 0, 0.5)` | `-451.4` | `-10945.4` | `-1460.0` | `12856.8000` | No |
| `(0.5, 0, 1)` | `-451.4` | `-9748.4` | `-1523.0` | `11722.8000` | No |
| `(0.5, 0.5, 0)` | `-451.4` | `-10945.4` | `-1460.0` | `12856.8000` | No |
| `(0.5, 0.5, 0.5)` | `-451.4` | `-10945.4` | `-1460.0` | `12856.8000` | No |
| `(0.5, 0.5, 1)` | `-451.4` | `-9748.4` | `-1523.0` | `11722.8000` | No |
| `(0.5, 1, 0)` | `-451.4` | `-10945.4` | `-1460.0` | `12856.8000` | No |
| `(0.5, 1, 0.5)` | `-451.4` | `-10945.4` | `-1460.0` | `12856.8000` | No |
| `(0.5, 1, 1)` | `-451.4` | `-9748.4` | `-1523.0` | `11722.8000` | No |
| `(1, 0, 0)` | `-631.1` | `-7352.6` | `-1460.0` | `9443.7000` | No |
| `(1, 0, 0.5)` | `-631.1` | `-7352.6` | `-1460.0` | `9443.7000` | No |
| `(1, 0, 1)` | `-631.1` | `-6454.85` | `-1507.25` | `8593.2000` | No (`M3-opt`) |
| `(1, 0.5, 0)` | `-631.1` | `-7352.6` | `-1460.0` | `9443.7000` | No |
| `(1, 0.5, 0.5)` | `-631.1` | `-7352.6` | `-1460.0` | `9443.7000` | No |
| `(1, 0.5, 1)` | `-631.1` | `-6454.85` | `-1507.25` | `8593.2000` | No |
| `(1, 1, 0)` | `-631.1` | `-7352.6` | `-1460.0` | `9443.7000` | No |
| `(1, 1, 0.5)` | `-631.1` | `-7352.6` | `-1460.0` | `9443.7000` | No |
| `(1, 1, 1)` | `-631.1` | `-6454.85` | `-1507.25` | `8593.2000` | No (`M3-pool`) |

### Unilateral Deviations from All-Retain `(0, 0, 0)`

- Baseline payoffs at `(0, 0, 0)`: `EU = (-365.0, -13640.0, -1460.0)`.
- `H1`: deviating to `0.5` yields `-451.4` ($\Delta = -86.4$); deviating to `1` yields `-631.1` ($\Delta = -266.1$).
- `H2`: deviating to `0.5` yields `-13640.0` ($\Delta = 0.0$); deviating to `1` yields `-13640.0` ($\Delta = 0.0$).
- `H3`: deviating to `0.5` yields `-1460.0` ($\Delta = 0.0$); deviating to `1` yields `-1523.0` ($\Delta = -63.0$).

### Weak Dominance and Summary Benchmarks

- All 6 pure Nash equilibria (every one `strict=False`): `(0,0,0)`, `(0,0,0.5)`, `(0,0.5,0)`, `(0,0.5,0.5)`, `(0,1,0)`, `(0,1,0.5)` — all with $\bar{\mathcal{S}}(a) = 15465.000$.
- `check_weak_dominance(..., strategy=0)` across all 9 opponent profiles $a_{-i}$:
  - `H1`: `weakly_dominant = True`, `weakly_best_everywhere = True` (strictly beats `0.5` and `1` against all opponent profiles).
  - `H2`: `weakly_dominant = False`, `weakly_best_everywhere = True` (`H2` has 0 surplus above reserves under all 3 scenarios, so `0`, `0.5`, and `1` yield identical payoffs against every $a_{-H2}$).
  - `H3`: `weakly_dominant = False`, `weakly_best_everywhere = True` (`H3` has `floor(0.5 * 1) = 0` in `surge_h2`, tying `0` and `0.5` against every opponent profile while strictly beating `1`).
- Benchmarks and PoA/PoS:
  - `M3-opt = (1, 0, 1)` (tied minimum social cost with `(1, 0.5, 1)` and `(1, 1, 1)` broken deterministically), $\bar{\mathcal{S}} = 8593.2000$.
  - `M3-pool = (1, 1, 1)`, $\bar{\mathcal{S}} = 8593.2000$.
  - $\text{PoA} = \text{PoS} = 15465 / 8593.2 \approx 1.799678815807848065912582042$ ($\text{Gap} = 6871.8000$).
  - Expected unmet demand: `M0 = 11.8`, headline `(0, 0, 0)` under M1 = `11.8`, `M3-pool = 4.6`, cooperation efficiency = `0`.
- **H1 Verdict:** **Mixed / Partially Supported** — `(0, 0, 0)` is indeed a pure (weak) Nash equilibrium and strategy `0` is a weak best response everywhere for all 3 hospitals (`weakly_best_everywhere=True`), producing substantial inefficiency ($\text{PoA} = \text{PoS} \approx 1.80$), but strict-inequality weak dominance holds only for `H1` because `H2` and `H3` never achieve a strict-gap (`>`) against `0.5` or `1`.

---

## 12. Manual Verification Checklist

- [x] **Spot-checked 3 profiles across all 3 scenarios** on `baseline_sample.yaml`:
  - `(0, 0, 0)`: `normal(0.5): unmet=0, TC=0, SC=0, S=3700.00, U=(-455.0, -2130.0, -1115.0)`; `surge_h2(0.3): unmet=36, TC=0, SC=0, S=39530.00, U=(-135.0, -38430.0, -965.0)`; `surge_o_neg(0.2): unmet=5, TC=0, SC=0, S=8780.00, U=(-485.0, -5230.0, -3065.0)` $\Rightarrow \bar{\mathcal{S}} = 15465.000$.
  - `(0, 0, 1)`: `normal(0.5): S=3700.00, U=(-455.0, -2130.0, -1115.0)`; `surge_h2(0.3): unmet=32, TC=20, SC=0, S=35750.000, U=(-135.0, -34440.0, -1175.0)`; `surge_o_neg(0.2): S=8780.00, U=(-485.0, -5230.0, -3065.0)` $\Rightarrow \bar{\mathcal{S}} = 14331.0000$.
  - `(1, 0, 1)`: `normal(0.5): S=3700.00, U=(-455.0, -2130.0, -1115.0)`; `surge_h2(0.3): unmet=12, TC=99, SC=0, S=16624.000, U=(-1022.0, -14479.5, -1122.5)`; `surge_o_neg(0.2): S=8780.00, U=(-485.0, -5230.0, -3065.0)` $\Rightarrow \bar{\mathcal{S}} = 8593.2000$.
- [x] **Verified unilateral deviations at `(0, 0, 0)`** (`H1` strictly worse by `86.4` and `266.1`; `H2` indifferent at `0.0`; `H3` ties at `0.0` and loses `63.0` at `1`).
- [x] **Confirmed $\bar{\mathcal{S}}(a^{M3\text{-opt}}) \le \bar{\mathcal{S}}(a^{M3\text{-pool}})$** ($8593.2000 \le 8593.2000$).
- [x] **Verified Prisoner's Dilemma** produces unique strict equilibrium `(0, 0)`.
- [x] **Recorded honest H1 verdict** without modifying `baseline_sample.yaml` or any parameters.

---

## 13. Full Regression & Quality Check Outputs

- `uv run --no-sync ruff check .` -> `All checks passed!`
- `uv run --no-sync ruff format --check .` -> `46 files already formatted`
- `uv run --no-sync mypy` -> `Success: no issues found in 41 source files`
- `uv run --no-sync pytest core/tests/unit/test_strategies.py core/tests/unit/test_equilibrium.py core/tests/unit/test_social_cost.py core/tests/unit/test_metrics.py core/tests/unit/test_h1.py -v` -> `36 passed in 1.54s`
- `uv run --no-sync pytest -q` -> `156 passed in 13.56s` (Phases 0–4 complete suite)

---

## 14. Files Created / Modified

**Created source modules:**
- `core/src/vitallink_core/game_theory/strategies.py`
- `core/src/vitallink_core/game_theory/equilibrium.py`
- `core/src/vitallink_core/evaluation/social_cost.py`
- `core/src/vitallink_core/evaluation/metrics.py`

**Created test modules:**
- `core/tests/unit/test_strategies.py`
- `core/tests/unit/test_equilibrium.py`
- `core/tests/unit/test_social_cost.py`
- `core/tests/unit/test_metrics.py`
- `core/tests/unit/test_h1.py`

**Created verification report:**
- `docs/reports/PHASE_4_VERIFICATION.md`

**Modified Phase 0–3 implementation/tests/fixtures:** None.

---

## 15. Assumptions, Deviations, or Limitations

- **`access_rules.py` left untouched:** `OpenAccess` (M1) and `PooledAccess` (M3-pool) were already implemented cleanly in Phase 2; `M3-opt` is exposed as benchmark profile selection over M1 in `evaluation/social_cost.py`, preserving strict separation between mechanism rules and profile selection.
- **No mixed-strategy equilibria computed:** Consistent with the Phase 4 specification, pure-strategy Nash equilibria are enumerated and games with empty pure equilibrium sets activate the `min_regret_profile` epsilon-equilibrium fallback.

---

## 16. Readiness Verdict

**READY FOR MANUAL REVIEW**
