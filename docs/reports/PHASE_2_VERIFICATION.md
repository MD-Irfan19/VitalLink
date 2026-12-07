# Phase 2 Verification Report: Local-First and Min-Cost Flow Engine

**Status:** PASS  
**Date:** 2026-12-07  
**Modules:** `types.py`, `optimization/local_first.py`, `mechanisms/access_rules.py`, `optimization/flow_network.py`, `optimization/allocator.py`, `optimization/oracle_milp.py`  
**Tests:** `core/tests/golden/test_worked_example.py`, `core/tests/unit/test_access_rules.py`, `core/tests/unit/test_allocator.py`, `core/tests/property/test_flow_properties.py`, `core/tests/oracle/test_milp_oracle.py`

---

## 1. Implementation Summary

Phase 2 implements the deterministic two-step clearing engine of `PROJECT_OVERVIEW.md` §7 (Model 2) across mechanisms **M0**, **M1**, **M2**, and **M3-pool**, verified against an independent `scipy.optimize.milp` oracle over 500 deterministic randomized instances, Hypothesis property suites, edge-case tests, and the Phase 0 golden worked example.

## 2. Module Responsibilities

| Module | Responsibility |
|---|---|
| `core/src/vitallink_core/types.py` | Immutable domain types (`HospitalState`, `Scenario`, `Weights`, `Allocation`, `StrategyProfile`) and validation helpers (`validate_sharing_commitment`, `validate_strategy_profile`). |
| `core/src/vitallink_core/optimization/local_first.py` | Step 0 exact-match allocation (`local_first`, `LocalFirstResult`) computing $y^0_{ig} = \min(I_{ig}, q_{ig})$, $\hat I_{ig}$, and $\hat q_{ig}$. |
| `core/src/vitallink_core/mechanisms/access_rules.py` | `export_cap`, `AccessRule` protocol, `NoSharingAccess` (M0), `OpenAccess` (M1), `ReciprocityAccess` (M2), `PooledAccess` (M3-pool), and `get_access_rule`. |
| `core/src/vitallink_core/optimization/flow_network.py` | Exact `Decimal` cost scaling, shortage-first $\lambda_s$ bound derivation, deterministic tie-breaking, balanced §7.1 network construction, and OR-Tools `SimpleMinCostFlow` execution. |
| `core/src/vitallink_core/optimization/allocator.py` | End-to-end `clear(...)` pipeline, flow decoding, `TC`/`SC`/`Z` computation, `verify_allocation_invariants`, and canonical JSON/SHA-256 serialization. |
| `core/src/vitallink_core/optimization/oracle_milp.py` | Independent MILP formulation (`solve_milp_oracle`) using `scipy.optimize.milp` over integer variables $(y_{igr}, x_{ijgr}, s_{ir})$ and constraints C1–C5. |

## 3. Mathematical Formulation Implemented

- **Step 0 (Local-first):** $y^0_{ig} = \min(I_{ig}, q_{ig})$, $\hat I_{ig} = I_{ig} - y^0_{ig}$, $\hat q_{ig} = q_{ig} - y^0_{ig}$. Reserves never restrict local use.
- **Export cap:** $E_{ig}(a_i) = \lfloor a_i \cdot \max(0, \hat I_{ig} - M_{ig}) \rfloor$ (0 under M0; $a_i$ overridden to $1$ under M3-pool).
- **Inflow cap:** $V_{jr}(a_j) = 0$ (M0), $\hat q_{jr}$ (M1 and M3-pool), $\lfloor a_j \cdot \hat q_{jr} \rfloor$ (M2).
- **Constraints (C1–C5):**
  - (C1) $\sum_r y_{igr} + \sum_{j \ne i}\sum_r x_{ijgr} \le \hat I_{ig}$
  - (C2) $\sum_g y_{igr} + \sum_{k \ne i}\sum_g x_{kigr} + s_{ir} = \hat q_{ir}$
  - (C3) $y_{igr} = x_{ijgr} = 0$ whenever $\mathrm{Compat}(g, r) = \text{False}$
  - (C4) $\sum_{j \ne i}\sum_r x_{ijgr} \le E_{ig}$
  - (C5) $\sum_{k \ne j}\sum_g x_{kjgr} \le V_{jr}$
- **Leftover & Costs:**
  - $L_{ig} = \hat I_{ig} - \sum_r y_{igr} - \sum_{j \ne i}\sum_r x_{ijgr} + \rho_{ig}$
  - $TC = \sum_i \sum_{j \ne i} \sum_{g,r} c_{ij} x_{ijgr}$
  - $SC = \sum_{i,g,r} p_{gr}\big(y_{igr} + \sum_{j \ne i} x_{ijgr}\big)$
  - $Z = \lambda_s \sum_{i,r} s_{ir} + \lambda_t TC + \lambda_p SC$

## 4. Network Construction Summary (`flow_network.py`)

Follows `TECH_STACK_AND_ARCHITECTURE.md` §7.1 with balanced supplies ($\sum \text{supply} = \sum \hat I + \sum \hat q - \sum \hat q - \sum \hat I = 0$):
- **Nodes:** `S[i,g]` (supply $\hat I_{ig}$), `D[i,r]` (demand $\hat q_{ir}$), `Z` (supply $\sum \hat q$), `W` (demand $\sum \hat I$), plus `X[i,g]` and `T[j,r]` (supply 0) whenever `rule.transfers_allowed() and len(hospitals) > 1`. No `X` or `T` nodes are created for M0 or single-hospital instances.
- **Arcs (created only when `compatible(g, r)` holds):**
  - `S[i,g] -> D[i,r]`: capacity $\hat I_{ig}$, unit cost $\lambda_p p_{gr}$
  - `S[i,g] -> X[i,g]`: capacity $E_{ig}$, unit cost $0$
  - `X[i,g] -> T[j,r]` ($j \ne i$): capacity $E_{ig}$, unit cost $\lambda_t c_{ij} + \lambda_p p_{gr}$
  - `T[j,r] -> D[j,r]`: capacity $V_{jr}$, unit cost $0$
  - `S[i,g] -> W`: capacity $\hat I_{ig}$, unit cost $0$
  - `Z -> D[i,r]`: capacity $\hat q_{ir}$, unit cost $\lambda_s$
  - `Z -> W`: capacity $\sum \hat q$, unit cost $0$

## 5. Integer Scaling and $\lambda_s$ Derivation

- **Exact `Decimal` scaling:** `scale_cost_to_int(value, scale)` computes `Decimal(str(value)) * Decimal(scale)` and requires exact integrality, rejecting negative, boolean, non-finite, or under-scaled values instead of silently rounding.
  - `c_ij` and `kappa` scale by `cost_scale` (default `1`), so `Allocation.transport_cost` and `Allocation.substitution_cost` are reported in units of `1 / cost_scale`.
  - `lambda_t` and `lambda_p` scale by `weight_scale` (default `1`), while `lambda_s` and `Allocation.objective` scale by `cost_scale * weight_scale`. Both `cost_scale` and `weight_scale` are stored separately on `Allocation`.
- **Shortage-first $\lambda_s$ bound (§7.2):**
  $$\lambda_s^{\min} = \left(\sum_{i,r} \hat q_{ir}\right)\left(\lambda_t c_{\max} + \lambda_p p_{\max}\right) + 1$$
  This is the smallest integer strictly exceeding the maximum possible system-wide transport plus substitution cost over all $\sum \hat q$ residual demand units. When `weights.lambda_s is None`, $\lambda_s = \lambda_s^{\min}$ is used; when explicitly provided, `scaled_lambda_s >= min_lambda_s` is enforced.
- **64-bit integer overflow & OR-Tools `BAD_COST_RANGE` guards (`flow_network.py`):**
  1. **Complete perturbed objective bound:** Each unit of $\hat I_{\text{tot}}$ traverses at most 3 arcs (`S -> X -> T -> D`), and each unit of $\hat q_{\text{tot}}$ traverses 1 arc (`Z -> D` or `Z -> W`). Thus total network arc flow is bounded by $F_{\text{net}} = \max(1, 3\hat I_{\text{tot}} + \hat q_{\text{tot}})$, and the complete perturbed objective satisfies $\sum_e c'_e f_e \le \max_e(c'_e) \cdot F_{\text{net}}$. We require $\max_e(c'_e) \cdot F_{\text{net}} \le 2^{62} - 1$.
  2. **OR-Tools `9.15.6755` `CheckCostRange()` guard:** Empirically on `ortools==9.15.6755`, `SimpleMinCostFlow` returns `BAD_COST_RANGE` (independent of capacity) when internal cost scaling overflows `INT64_MAX = 2^{63}-1`: on single-arc paths with $N$ nodes, the observed exact limit is $\lfloor \mathrm{INT64\_MAX} / (2.4(N+3)) \rfloor$ (e.g., $\mathrm{INT64\_MAX}/12$ at $N=2$, $\mathrm{INT64\_MAX}/396$ at $N=162$); on multi-arc series paths and 5-hospital shortage-dominated graphs ($N=162$, 40 shortage arcs), the threshold tightens with path cost sum ($\mathrm{INT64\_MAX}/146.29$ for 9 series arcs at $N=10$; $\mathrm{INT64\_MAX}/442.81$ on the 5-hospital graph). We pre-check $\left(\sum_e c'_e\right) \cdot 3(N + 3) \le \mathrm{INT64\_MAX}$ before invoking the solver and map any `BAD_COST_RANGE` status to `OverflowError`.

## 6. Deterministic Tie-Breaking

Arcs are constructed in canonical `(hospital, blood_group)` order and indexed $e \in \{0, \dots, M-1\}$. Each unit of supply can traverse at most 3 arcs (`S -> X -> T -> D`, `Z -> D`, or `Z -> W`), so $\sum_e f_e \le 3(\sum \hat I + \sum \hat q)$. Choosing:
$$K = 3 M \cdot \max\left(1, \sum \hat I + \sum \hat q\right) + 1$$
and setting perturbed arc unit cost to $K \cdot \text{base\_cost}_e + e$ guarantees $\sum_e e f_e < K$ for every feasible flow. Therefore, perturbation never alters optimality of $Z$, and `perturbed_optimal_cost // K` recovers the exact unperturbed integer objective $Z$.

## 7. Golden Regression Results

All three previously `xfail` Phase 0 solver acceptance tests in `core/tests/golden/test_worked_example.py` now pass cleanly without modification to `worked_example.json`.

| Case | Quantity | Expected (Spec §11) | Actual (`clear` / `local_first`) | Status |
|---|---|---:|---:|---|
| Local-first | `local_exact_match` (A, B, C) | 10, 5, 12 | 10, 5, 12 | PASS |
| Local-first | `residual_inventory` (A, B, C) | 20, 0, 3 | 20, 0, 3 | PASS |
| Local-first | `residual_demand` (A, B, C) | 0, 15, 0 | 0, 15, 0 | PASS |
| Export caps ($a=1$) | $E_A, E_B, E_C$ | 12, 0, 0 | 12, 0, 0 | PASS |
| M1 Open Access ($a_A = 0$) | Unmet at B (received) | 15 (0) | 15 (0) | PASS |
| M1 Open Access ($a_A = 0.5$) | Unmet at B (received) | 9 (6) | 9 (6) | PASS |
| M1 Open Access ($a_A = 1$) | Unmet at B (received) | 3 (12) | 3 (12) | PASS |
| M2 Reciprocity ($a_A=1, a_B=0$) | Unmet at B (inflow cap, received) | 15 (0, 0) | 15 (0, 0) | PASS |
| M2 Reciprocity ($a_A=1, a_B=0.5$) | Unmet at B (inflow cap, received) | 8 (7, 7) | 8 (7, 7) | PASS |
| M2 Reciprocity ($a_A=1, a_B=1$) | Unmet at B (inflow cap, received) | 3 (15, 12) | 3 (15, 12) | PASS |

## 8. Property-Test Results (`core/tests/property/test_flow_properties.py`)

All 3 Hypothesis suites (`derandomize=True`, 75/50/50 examples) **PASSED**:
- `test_flow_invariants_hold_across_mechanisms`: compatibility, stock/reserve/export bounds, inflow bounds, exact local-first match, demand balance, integrality, M0 zero transfers, and determinism across `M0`, `M1`, `M2`, `M3-pool`.
- `test_m1_equals_m2_at_full_sharing_and_m3_pool_equals_m1_full`: exact equality of `M1(1,...,1)`, `M2(1,...,1)`, and `M3-pool`.
- `test_raising_commitment_never_increases_unmet_under_m1`: raising $a_0$ across $(0, 0.5, 1)$ weakly decreases total unmet demand.

## 9–11. MILP Oracle Methodology and Results (`core/tests/oracle/test_milp_oracle.py`)

- **Methodology:** `solve_milp_oracle` independently computes Step 0 residuals and mechanism capacities (`M0`, `M1`, `M2`, `M3-pool` via `compute_oracle_caps` using `Decimal(..., ROUND_FLOOR)` without importing `export_cap` or calling `AccessRule.inflow_cap` / `effective_commitment`), then independently formulates constraints (C1)–(C5) and integer variables $(y_{igr}, x_{ijgr}, s_{ir}) \in \mathbb{Z}_{\ge 0}$ using `scipy.optimize.milp` (HiGHS) without importing `flow_network.py` or `allocator.py`.
- **Instance distribution:** 500 deterministic instances (`np.random.default_rng(20261207)`), 2–4 hospitals, 2–4 blood groups per instance across all 8 groups, inventories/demands in $[0, 20]$, reserves in $[0, 15]$ (including reserve $>$ stock), transport costs in $[0, 15]$, random commitments in $\{0, 0.5, 1\}$, cycled across `M0`, `M1`, `M2`, and `M3-pool`, plus 100 randomized capacity cross-checks (`test_oracle_caps_match_production_caps_across_mechanisms_and_commitments`).

| Metric | Result |
|---|---|
| Randomized instances | 500 |
| MILP objective mismatches | 0 |
| Maximum objective gap | 0 |
| Invariant violations | 0 |

## 12. Determinism Verification

- **Method:** `allocation_canonical_json(alloc)` serializes sorted lists of tuples for all mappings (`local_first`, non-zero `local_subs`, non-zero `transfers`, `unmet`, `leftover`, `export_caps`, `inflow_caps`) plus scalar fields (`transport_cost`, `substitution_cost`, `objective`, `lambda_s_used`, `cost_scale`, `weight_scale`) with `json.dumps(..., separators=(",", ":"), sort_keys=True)`. `allocation_sha256(alloc)` computes the SHA-256 hex digest of that UTF-8 JSON string (independent of Python's randomized `hash()`).
- **Recorded hashes (`worked_example.json`, `Weights(lambda_t=1, lambda_p=1, kappa=1)`):**
  - `M1` with $a = (1, 0, 0)$ (`objective = 138`, `lambda_s_used = 46`, `cost_scale = 1`, `weight_scale = 1`): `7e4f3597810701cc2ea94575476f865e81e045e862d11e4108bc3ea5ede6d9b8`
  - `M2` with $a = (1, 0.5, 0)$: `e13eac31a15a97dcc2dfdebf53db92a38c2b62f026dc16e48868b9f5d5171140`
- Repeated runs in unit and property tests confirm byte-identical canonical JSON and identical `Allocation` objects.

## 13. Manual Verification Checklist

- [x] **Hand-solved 2-hospital, 2-group (`O-`, `O+`) instance (`test_manual_check_hand_solved_two_hospital_two_group_instance`):**
  - *Inputs:* A: `I=(8, 4), M=(2, 1), q=(2, 4), rho=(1, 0)`, B: `I=(1, 2), M=(0, 0), q=(0, 10)`, `c_AB = 3`, `a = (0.5, 1.0)`, `Weights(lambda_t=1, lambda_p=2, lambda_s=100, kappa=1)`.
  - *Expected:* `y0_A=(2, 4)`, `y0_B=(0, 2)`, `E_A(O-)=2`, `local_subs={('B','O-','O+'): 1}`, `transfers={('A','B','O-','O+'): 2}`, `unmet_B(O+)=5`, `leftover_A(O-)=5`, `TC=6`, `SC=3`, `Z=512`.
  - *Actual:* Exact match on `clear()` and `solve_milp_oracle()` (`Z = 512`).
- [x] **O− not used for O+ when identical O+ stock exists (`test_manual_check_o_minus_not_used_for_o_plus_when_o_plus_available`):**
  - *Inputs:* A: `10 O-, 10 O+`, B: `6 O-, 6 O+`, demand at B: `14 O+`, `c_AB = 4, lambda_t = 1, lambda_p = 10, kappa = 1`.
  - *Expected:* B serves 6 locally from `O+`, imports 8 `O+` from A, burns 0 `O-`.
  - *Actual:* `local_first[('B','O+')]=6`, `local_subs={}`, `transfers={('A','B','O+','O+'): 8}`, `leftover[('B','O-')]=6`, `leftover[('A','O-')]=10`.
- [x] **Demand 15, stock 20, reserve 8 serves all 15 own patients (`test_local_first_reserve_never_blocks_own_patients`):**
  - *Expected:* `local_exact_match = 15`, `residual_inventory = 5`, `residual_demand = 0`, `export_cap(1.0) = 0`.
  - *Actual:* Exact match.
- [x] **Raising $a_A$ from 0 to 1 weakly reduces total unmet under M1 (`test_manual_check_raising_commitment_weakly_reduces_unmet_under_m1`):**
  - *Inputs:* A: `15 O-` (`M=4`), C: `5 O+` (`M=2`), B demand `16 O+`.
  - *Expected & Actual:* Total unmet at B for $a_A \in (0, 0.5, 1)$ is monotonically non-increasing (`15 >= 10 >= 4`).
- [x] **M1 equals M2 when every $a_j = 1$ (`test_edge_m1_equals_m2_at_full_commitments` & Hypothesis property test):**
  - *Expected & Actual:* Exact equality of `Allocation` and SHA-256 hash.

## 14. Deviations or Unresolved Issues

- **OR-Tools internal `CheckCostRange()` limitation:** OR-Tools' compiled C++ `SimpleMinCostFlow` (`ortools==9.15.6755`) does not expose its internal `CheckCostRange()` threshold constant via Python. Our pre-check `(sum_e perturbed_cost_e) * 3 * (num_nodes + 3) <= INT64_MAX` is derived conservatively from observed `BAD_COST_RANGE` behavior on `ortools==9.15.6755` (and backed by a `BAD_COST_RANGE -> OverflowError` fallback); if a future OR-Tools release changes internal cost-scaling constants, the threshold may differ.
- All checks (`ruff check .`, `ruff format --check .`, `mypy` strict across 32 files, and `pytest -v` with **100 passed**, 0 failed, 0 xfailed) pass cleanly.
