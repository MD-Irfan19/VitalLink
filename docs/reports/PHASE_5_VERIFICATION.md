# Phase 5 Verification Report: Repeated Game and Cooperation Stability

**Status:** PASS  
**Date:** 2026-12-09  
**Module:** `core/src/vitallink_core/game_theory/repeated_game.py`  
**Tests:** `core/tests/unit/test_repeated_game.py`

---

## 1. Implementation Summary

Phase 5 implements Model 4 Grim Trigger cooperation-threshold evaluation and Prisoner's Dilemma validity checks directly on top of the immutable Phase 4 `PayoffTable`, `find_pure_nash`, and `SocialCostProfileEvaluation` (`M3-opt`) interfaces without modifying any Phase 0–4 source files or fixtures.

- **Grim Trigger threshold (`grim_trigger_threshold`):**
  $$\delta_i^* = \frac{u_i^T - u_i^C}{u_i^T - u_i^P}$$
  computed in exact `Decimal` arithmetic without silent clamping to $[0, 1]$, distinguishing:
  - `undefined_zero_denominator` ($u_i^T = u_i^P$, returning `threshold = None`),
  - `cooperation_already_best_response` ($u_i^T \le u_i^C$ with $u_i^T > u_i^P$, returning $\delta_i^* \le 0$),
  - `valid_threshold` ($u_i^T > u_i^C > u_i^P$, returning $\delta_i^* \in (0, 1)$), and
  - `invalid_threshold` ($u_i^C \le u_i^P$ or $u_i^P > u_i^T$).
- **Target cooperation profiles (`target`):** supports `"full_sharing"` ($a^C = (1, \dots, 1)$, default) and `"social_optimum"` ($a^C = a^{\text{M3-opt}}$ from Phase 4).
- **Punishment profiles:** evaluates all stage-game pure Nash equilibria from `find_pure_nash` separately (`No` fallback to minimum-maximum regret when no pure NE exists).
- **Separated `u_sucker` and `u_security`:**
  - **Sucker payoff (`u_sucker`, used in Model 4 validity checks):**
    $$u_i^{\text{sucker}} = EU_i\big(1,\, (0,\dots,0)_{-i}\big)$$
    computed from the Phase 4 payoff table (the evaluated hospital plays full sharing `1` while all others retain `0`, independent of both the selected target action and the punishment equilibrium).
  - **Pure-strategy security payoff (`u_security`, informational metadata only):**
    $$u_i^{\text{security}} = \max_{a_i \in A_i} \min_{a_{-i} \in A_{-i}} EU_i(a_i, a_{-i})$$
    over the finite strategy space $A_i$ and opponent product $A_{-i}$. Never substitutes for `u_sucker`.
- **Validity checks (`HospitalValidityChecks`):**
  - `temptation_beats_coop`: $u_i^T > u_i^C$
  - `coop_beats_punishment`: $u_i^C > u_i^P$ (also satisfies Model 4's repeated $u_i^C > u_i^P$ check, explicitly documented as redundant in `redundancy_note`)
  - `punishment_beats_sucker`: $u_i^P > u_i^{\text{sucker}}$
  - `mutual_coop_beats_alternating`: $2u_i^C > u_i^T + u_i^{\text{sucker}}$
  - `denominator_nonzero`: $u_i^T \neq u_i^P$

---

## 2. Teaching Example and Textbook Prisoner's Dilemma Verification

1. **Direct threshold teaching example:** $(u_T, u_C, u_P) = (10, 8, 5) \implies \delta^* = (10 - 8)/(10 - 5) = \mathbf{0.4}$ (`valid_threshold`).
2. **Textbook Prisoner's Dilemma (`PROJECT_OVERVIEW.md` §7):**
   - Payoffs: `(Share, Share)=(8,8)`, `(Retain, Share)=(10,3)`, `(Share, Retain)=(3,10)`, `(Retain, Retain)=(5,5)`.
   - Unique pure Nash equilibrium: `(0, 0)` with $u_P = 5$.
   - Sucker payoff vs. Security payoff:
     - $u_A^{\text{sucker}} = u_B^{\text{sucker}} = \mathbf{3}$ (play $1$ while opponent plays $0$).
     - $u_A^{\text{security}} = u_B^{\text{security}} = \mathbf{5}$ (maxmin over pure strategies).
   - Validity flags for both `A` and `B`: `u_T > u_C` (`10 > 8`), `u_C > u_P` (`8 > 5`), `u_P > u_sucker` (`5 > 3`), `2*u_C > u_T + u_sucker` (`16 > 13`) all `True`.
   - Conservative headline threshold: $\delta^* = \mathbf{0.4}$ at punishment `(0, 0)` (`overall_status = "valid_cooperation_threshold"`).

---

## 3. Baseline Experiment Results (`experiments/configs/baseline_sample.yaml`)

Evaluated under **M1 (`OpenAccess`)** with $\lambda_s = 1000$, $\lambda_t = 1$, $\lambda_p = 2$, $\bar{\eta} = 50$, $\kappa = 1$, $\theta = 0.5$, scenarios `normal` ($0.5$), `surge_h2` ($0.3$), `surge_o_neg` ($0.2$), and pure Nash punishment set $\{(0,0,0), (0,0,0.5), (0,0.5,0), (0,0.5,0.5), (0,1,0), (0,1,0.5)\}$.

### 3.1 Security Payoffs (Informational, Common Across Targets)

| Hospital | $u_i^{\text{security}}$ | Security Strategy $a_i$ | Worst-Case Profile |
|---|---:|---:|---|
| `H1` | `-365.0` | `0` | `(0, 0, 0)` |
| `H2` | `-13640.0` | `0` | `(0, 0, 0)` |
| `H3` | `-1460.0` | `0` | `(0, 0, 0)` |

### 3.2 Target 1: `full_sharing` — $a^C = (1, 1, 1)$

All 6 pure Nash equilibria yield identical punishment payoffs $(-365.0, -13640.0, -1460.0)$ because `H2` has 0 exportable surplus and `H3` exports 0 units at commitment `0.5` ($\lfloor 0.5 \cdot 1 \rfloor = 0$ in `surge_h2`). Consequently, all 6 punishment profile reports share identical per-hospital results:

| Punishment $a^P$ | `sys_thresh` | `status` | Hospital | $(u_T, u_C, u_P, u_{\text{sucker}})$ | `best_dev` | Flags (`T>C`, `C>P`, `P>S`, `2C>T+S`, `nz`) | $\delta_i^*$ (`thresh_status`) |
|---|---|---|---|---|---:|---|---|
| `(0, 0, 0)` | `None` | `undefined_zero_denominator` | `H1` | `(-365.0, -631.1, -365.0, -631.1)` | `0` | `T, F, T, F, F` | `None` (`undefined_zero_denominator`) |
| `(0, 0, 0)` | `None` | `undefined_zero_denominator` | `H2` | `(-6454.85, -6454.85, -13640.0, -13640.0)` | `0` | `F, T, F, T, T` | `0` (`cooperation_already_best_response`) |
| `(0, 0, 0)` | `None` | `undefined_zero_denominator` | `H3` | `(-1460.0, -1507.25, -1460.0, -1523.0)` | `0` | `T, F, T, F, F` | `None` (`undefined_zero_denominator`) |
| `(0, 0, 0.5)` | `None` | `undefined_zero_denominator` | *(same)* | *(same $(u_T, u_C, u_P, u_{\text{sucker}})$ per hospital)* | `0` | *(same)* | `None` / `0` / `None` |
| `(0, 0.5, 0)` | `None` | `undefined_zero_denominator` | *(same)* | *(same $(u_T, u_C, u_P, u_{\text{sucker}})$ per hospital)* | `0` | *(same)* | `None` / `0` / `None` |
| `(0, 0.5, 0.5)` | `None` | `undefined_zero_denominator` | *(same)* | *(same $(u_T, u_C, u_P, u_{\text{sucker}})$ per hospital)* | `0` | *(same)* | `None` / `0` / `None` |
| `(0, 1, 0)` | `None` | `undefined_zero_denominator` | *(same)* | *(same $(u_T, u_C, u_P, u_{\text{sucker}})$ per hospital)* | `0` | *(same)* | `None` / `0` / `None` |
| `(0, 1, 0.5)` | `None` | `undefined_zero_denominator` | *(same)* | *(same $(u_T, u_C, u_P, u_{\text{sucker}})$ per hospital)* | `0` | *(same)* | `None` / `0` / `None` |

- **Conservative headline:** `None` (`headline_punishment_profile = None`, `overall_status = "no_valid_punishment_threshold"`).

### 3.3 Target 2: `social_optimum` — $a^C = a^{\text{M3-opt}} = (1, 0, 1)$

Because `H2` has 0 exportable surplus above reserves in every scenario, `EU((1, 0, 1)) == EU((1, 1, 1)) == (-631.1, -6454.85, -1507.25)` and unilateral deviation payoffs $(u_T, u_{\text{sucker}})$ match `full_sharing` identically across all 6 punishment equilibria (sucker profiles remain `(1, 0, 0)` for `H1`, `(0, 1, 0)` for `H2`, and `(0, 0, 1)` for `H3`):

- **Per-hospital quadruples for every $a^P$ in all 6 equilibria:**
  - `H1`: $(u_T, u_C, u_P, u_{\text{sucker}}) = (-365.0, -631.1, -365.0, -631.1)$, `best_dev = 0`, `thresh = None` (`undefined_zero_denominator`), `C>P = False`.
  - `H2`: $(u_T, u_C, u_P, u_{\text{sucker}}) = (-6454.85, -6454.85, -13640.0, -13640.0)$, `best_dev = 0`, `thresh = 0` (`cooperation_already_best_response`), `T>C = False`, `P>S = False`.
  - `H3`: $(u_T, u_C, u_P, u_{\text{sucker}}) = (-1460.0, -1507.25, -1460.0, -1523.0)$, `best_dev = 0`, `thresh = None` (`undefined_zero_denominator`), `C>P = False`.
- **Conservative headline:** `None` (`headline_punishment_profile = None`, `overall_status = "no_valid_punishment_threshold"`).

### 3.4 Explanation of Baseline Invalid / Undefined Conditions

Under open access (`M1`) on `baseline_sample.yaml`, Grim Trigger **cannot** sustain either $(1, 1, 1)$ or $(1, 0, 1)$:
1. **Zero denominator & reverse punishment ordering for `H1` and `H3`:** Both `H1` and `H3` serve all their own demand and obtain their highest stage payoff when retaining (`-365.0` and `-1460.0`). Even if all opponents play $a^P$, reverting to $(0, 0, 0)$ pays `H1` and `H3` the exact same amount as their optimal deviation ($u_T = u_P$), giving denominator $u_T - u_P = 0$ and $u_C < u_P$ (cooperation pays *less* than punishment, so punishment cannot deter deviation). Moreover, $2u_C \le u_T + u_{\text{sucker}}$ for `H1` ($-1262.2 \le -996.1$) and `H3` ($-3014.5 \le -2983.0$).
2. **Non-PD ties for `H2`:** `H2` benefits strictly from others sharing (`-6454.85 > -13640.0`) while having 0 surplus to give away ($u_T = u_C = -6454.85$, already a best response, $\delta_{H2}^* = 0$), and $u_P = u_{\text{sucker}} = -13640.0$ fails $u_P > u_{\text{sucker}}$.

---

## 4. Manual Verification of Thresholds from Payoff Quadruples

1. **Baseline `H2` under $(1,1,1)$ and $a^P = (0,0,0)$:**  
   $(u_T, u_C, u_P) = (-6454.85, -6454.85, -13640.0)$:
   $$\delta_{H2}^* = \frac{-6454.85 - (-6454.85)}{-6454.85 - (-13640.0)} = \frac{0}{7185.15} = \mathbf{0}$$
   matching `H2`'s computed threshold (`cooperation_already_best_response`).
2. **Baseline `H1` and `H3`:**  
   $u_T - u_P = -365.0 - (-365.0) = 0$ (`H1`) and $-1460.0 - (-1460.0) = 0$ (`H3`), confirming `undefined_zero_denominator`.
3. **Textbook PD fixture (`A` and `B`):**  
   $$\delta^* = \frac{10 - 8}{10 - 5} = \frac{2}{5} = \mathbf{0.4}$$

---

## 5. Quality Gates and Regression Results

Executed after the final code edit:

- `uv run --no-sync ruff check .` — `All checks passed!`
- `uv run --no-sync ruff format --check .` — `47 files already formatted`
- `uv run --no-sync mypy` — `Success: no issues found in 42 source files`
- `uv run --no-sync pytest core/tests/unit/test_repeated_game.py -v` — `12 passed`
- `uv run --no-sync pytest -q` — `168 passed in 7.58s` (all Phase 0–5 tests green, zero Phase 0–4 files modified)
