"""Independent MILP oracle using scipy.optimize.milp (TECH_STACK_AND_ARCHITECTURE.md §7.4).

Formulates the Model 2 constraints (C1-C5) directly over integer decision variables
(y_{igr}, x_{ijgr}, s_{ir}) without sharing network construction code with flow_network.py.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from decimal import ROUND_FLOOR, Decimal
from types import MappingProxyType

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.logic.compatibility import compatible, substitution_penalty
from vitallink_core.mechanisms.access_rules import AccessRule
from vitallink_core.types import (
    HospitalState,
    Scenario,
    StrategyProfile,
    Weights,
    validate_strategy_profile,
)


@dataclass(frozen=True)
class MilpOracleResult:
    """Optimal objective and cost decomposition from the independent MILP oracle."""

    objective: int
    total_unmet: int
    transport_cost: int
    substitution_cost: int
    lambda_s_used: int
    status: int
    export_caps: Mapping[tuple[str, BloodGroup], int]
    inflow_caps: Mapping[tuple[str, BloodGroup], int]

    def __post_init__(self) -> None:
        object.__setattr__(self, "export_caps", MappingProxyType(dict(self.export_caps)))
        object.__setattr__(self, "inflow_caps", MappingProxyType(dict(self.inflow_caps)))


def _floor_decimal_product(commitment: float, quantity: int) -> int:
    """Compute exact floor(commitment * quantity) independently of production helpers."""
    return int(
        (Decimal(str(commitment)) * Decimal(quantity)).to_integral_value(rounding=ROUND_FLOOR)
    )


def compute_oracle_caps(
    mechanism: str,
    hospitals: tuple[str, ...],
    profile: Mapping[str, float],
    i_hat: Mapping[tuple[str, BloodGroup], int],
    q_hat: Mapping[tuple[str, BloodGroup], int],
    reserve: Mapping[tuple[str, BloodGroup], int],
) -> tuple[dict[tuple[str, BloodGroup], int], dict[tuple[str, BloodGroup], int]]:
    """Independently compute export caps E_{ig} and inflow caps V_{jr} from spec definitions."""
    if mechanism not in ("M0", "M1", "M2", "M3-pool"):
        raise ValueError(f"Unsupported mechanism {mechanism!r} for MILP oracle.")

    e_cap: dict[tuple[str, BloodGroup], int] = {}
    v_cap: dict[tuple[str, BloodGroup], int] = {}
    for h in hospitals:
        a_h = profile[h]
        for g in BLOOD_GROUPS:
            key = (h, g)
            surplus = max(0, i_hat[key] - reserve.get(key, 0))
            demand = q_hat[key]
            if mechanism == "M0":
                e_cap[key] = 0
                v_cap[key] = 0
            elif mechanism == "M1":
                e_cap[key] = _floor_decimal_product(a_h, surplus)
                v_cap[key] = demand
            elif mechanism == "M2":
                e_cap[key] = _floor_decimal_product(a_h, surplus)
                v_cap[key] = _floor_decimal_product(a_h, demand)
            else:  # M3-pool: a = (1, ..., 1), open access
                e_cap[key] = surplus
                v_cap[key] = demand
    return e_cap, v_cap


def _scale_exact(value: int | float, scale: int, name: str) -> int:
    if isinstance(scale, bool) or not isinstance(scale, int) or scale < 1:
        raise ValueError(f"Scale factor must be a positive integer; got {scale!r}.")
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    if value != value or value == float("inf") or value == float("-inf") or value < 0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    scaled = Decimal(str(value)) * Decimal(scale)
    if scaled != scaled.to_integral_value():
        raise ValueError(f"{name}={value!r} is not an exact integer at scale={scale}.")
    return int(scaled)


def solve_milp_oracle(
    state: HospitalState,
    scenario: Scenario,
    a: StrategyProfile,
    rule: AccessRule,
    weights: Weights,
    *,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> MilpOracleResult:
    """Independently solve the Model 2 allocation problem as an integer linear program."""
    profile = validate_strategy_profile(state.hospitals, a)
    hospitals = state.hospitals

    known_hospitals = set(hospitals)
    unknown = sorted({h for h, _ in scenario.demand} - known_hospitals)
    if unknown:
        raise ValueError(f"Scenario demand references unknown hospitals: {unknown}.")

    # Independent Step 0 local-first residuals and mechanism capacities
    i_hat: dict[tuple[str, BloodGroup], int] = {}
    q_hat: dict[tuple[str, BloodGroup], int] = {}
    for h in hospitals:
        for g in BLOOD_GROUPS:
            key = (h, g)
            stock = state.inventory.get(key, 0)
            demand = scenario.demand.get(key, 0)
            y0 = min(stock, demand)
            i_hat[key] = stock - y0
            q_hat[key] = demand - y0

    mechanism = rule.name
    transfers_enabled = mechanism != "M0"
    e_cap, v_cap = compute_oracle_caps(
        mechanism=mechanism,
        hospitals=hospitals,
        profile=profile,
        i_hat=i_hat,
        q_hat=q_hat,
        reserve=state.reserve,
    )

    # Independent integer scaling and shortage-first bound
    lambda_t = _scale_exact(weights.lambda_t, weight_scale, "lambda_t")
    lambda_p = _scale_exact(weights.lambda_p, weight_scale, "lambda_p")
    kappa = _scale_exact(weights.kappa, cost_scale, "kappa")
    c_int: dict[tuple[str, str], int] = {
        (i, j): _scale_exact(state.transport_cost.get((i, j), 0), cost_scale, "transport_cost")
        for i in hospitals
        for j in hospitals
    }
    p_int: dict[tuple[BloodGroup, BloodGroup], int] = {}
    for g in BLOOD_GROUPS:
        for r in BLOOD_GROUPS:
            if compatible(g, r):
                pen = substitution_penalty(g, r, kappa)
                assert isinstance(pen, int)
                p_int[(g, r)] = pen

    c_max = (
        max((c_int[(i, j)] for i in hospitals for j in hospitals if i != j), default=0)
        if transfers_enabled and len(hospitals) > 1
        else 0
    )
    p_max = max(p_int.values(), default=0)
    total_q_hat = sum(q_hat.values())
    min_lambda_s = total_q_hat * (lambda_t * c_max + lambda_p * p_max) + 1
    if weights.lambda_s is None:
        lambda_s = min_lambda_s
    else:
        lambda_s = _scale_exact(weights.lambda_s, cost_scale * weight_scale, "lambda_s")
        if lambda_s < min_lambda_s:
            raise ValueError(
                f"Scaled lambda_s ({lambda_s}) violates shortage-first bound (>= {min_lambda_s})."
            )

    # Decision variable indexing: y_{igr}, x_{ijgr}, s_{ir}
    y_vars: list[tuple[str, BloodGroup, BloodGroup]] = []
    x_vars: list[tuple[str, str, BloodGroup, BloodGroup]] = []
    s_vars: list[tuple[str, BloodGroup]] = []

    for i in hospitals:
        for g in BLOOD_GROUPS:
            for r in BLOOD_GROUPS:
                if compatible(g, r):
                    y_vars.append((i, g, r))

    if transfers_enabled and len(hospitals) > 1:
        for i in hospitals:
            for j in hospitals:
                if i == j:
                    continue
                for g in BLOOD_GROUPS:
                    for r in BLOOD_GROUPS:
                        if compatible(g, r):
                            x_vars.append((i, j, g, r))

    for i in hospitals:
        for r in BLOOD_GROUPS:
            s_vars.append((i, r))

    y_idx = {key: idx for idx, key in enumerate(y_vars)}
    x_offset = len(y_vars)
    x_idx = {key: x_offset + idx for idx, key in enumerate(x_vars)}
    s_offset = x_offset + len(x_vars)
    s_idx = {key: s_offset + idx for idx, key in enumerate(s_vars)}
    n_vars = s_offset + len(s_vars)

    c_vec = np.zeros(n_vars, dtype=np.float64)
    ub_vec = np.zeros(n_vars, dtype=np.float64)

    for y_key, idx in y_idx.items():
        i, g, r = y_key
        c_vec[idx] = float(lambda_p * p_int[(g, r)])
        ub_vec[idx] = float(min(i_hat[(i, g)], q_hat[(i, r)]))

    for x_key, idx in x_idx.items():
        i, j, g, r = x_key
        c_vec[idx] = float(lambda_t * c_int[(i, j)] + lambda_p * p_int[(g, r)])
        ub_vec[idx] = float(min(e_cap[(i, g)], v_cap[(j, r)]))

    for s_key, idx in s_idx.items():
        c_vec[idx] = float(lambda_s)
        ub_vec[idx] = float(q_hat[s_key])

    rows: list[np.ndarray] = []
    lb: list[float] = []
    ub: list[float] = []

    # (C1) Stock constraints: sum_r y_{igr} + sum_{j != i, r} x_{ijgr} <= I_hat_{ig}
    for i in hospitals:
        for g in BLOOD_GROUPS:
            row = np.zeros(n_vars, dtype=np.float64)
            for r in BLOOD_GROUPS:
                if (i, g, r) in y_idx:
                    row[y_idx[(i, g, r)]] = 1.0
                for j in hospitals:
                    if j != i and (i, j, g, r) in x_idx:
                        row[x_idx[(i, j, g, r)]] = 1.0
            rows.append(row)
            lb.append(-np.inf)
            ub.append(float(i_hat[(i, g)]))

    # (C2) Demand balance: sum_g y_{igr} + sum_{k != i, g} x_{kigr} + s_{ir} = q_hat_{ir}
    for i in hospitals:
        for r in BLOOD_GROUPS:
            row = np.zeros(n_vars, dtype=np.float64)
            for g in BLOOD_GROUPS:
                if (i, g, r) in y_idx:
                    row[y_idx[(i, g, r)]] = 1.0
                for k in hospitals:
                    if k != i and (k, i, g, r) in x_idx:
                        row[x_idx[(k, i, g, r)]] = 1.0
            row[s_idx[(i, r)]] = 1.0
            rows.append(row)
            rhs = float(q_hat[(i, r)])
            lb.append(rhs)
            ub.append(rhs)

    if transfers_enabled and len(hospitals) > 1:
        # (C4) Export caps: sum_{j != i, r} x_{ijgr} <= E_{ig}
        for i in hospitals:
            for g in BLOOD_GROUPS:
                row = np.zeros(n_vars, dtype=np.float64)
                for j in hospitals:
                    if j == i:
                        continue
                    for r in BLOOD_GROUPS:
                        if (i, j, g, r) in x_idx:
                            row[x_idx[(i, j, g, r)]] = 1.0
                rows.append(row)
                lb.append(-np.inf)
                ub.append(float(e_cap[(i, g)]))

        # (C5) Inflow caps: sum_{k != j, g} x_{kjgr} <= V_{jr}
        for j in hospitals:
            for r in BLOOD_GROUPS:
                row = np.zeros(n_vars, dtype=np.float64)
                for k in hospitals:
                    if k == j:
                        continue
                    for g in BLOOD_GROUPS:
                        if (k, j, g, r) in x_idx:
                            row[x_idx[(k, j, g, r)]] = 1.0
                rows.append(row)
                lb.append(-np.inf)
                ub.append(float(v_cap[(j, r)]))

    a_mat = np.vstack(rows)
    constraints = LinearConstraint(a_mat, lb=np.array(lb), ub=np.array(ub))
    bounds = Bounds(lb=np.zeros(n_vars, dtype=np.float64), ub=ub_vec)
    integrality = np.ones(n_vars, dtype=np.int64)

    result = milp(
        c=c_vec,
        integrality=integrality,
        bounds=bounds,
        constraints=constraints,
    )
    if not result.success or result.status != 0 or result.x is None:
        raise RuntimeError(f"SciPy MILP oracle failed (status={result.status}): {result.message}")

    x_sol = result.x
    rounded = np.rint(x_sol)
    if not np.allclose(x_sol, rounded, atol=1e-6, rtol=0.0):
        raise RuntimeError("SciPy MILP returned non-integral values for integer variables.")
    int_sol = rounded.astype(np.int64)

    total_unmet = int(sum(int(int_sol[idx]) for idx in s_idx.values()))
    tc = int(sum(c_int[(i, j)] * int(int_sol[idx]) for (i, j, _, _), idx in x_idx.items()))
    sc = int(
        sum(p_int[(g, r)] * int(int_sol[idx]) for (_, g, r), idx in y_idx.items())
        + sum(p_int[(g, r)] * int(int_sol[idx]) for (_, _, g, r), idx in x_idx.items())
    )
    objective = lambda_s * total_unmet + lambda_t * tc + lambda_p * sc

    return MilpOracleResult(
        objective=objective,
        total_unmet=total_unmet,
        transport_cost=tc,
        substitution_cost=sc,
        lambda_s_used=lambda_s,
        status=int(result.status),
        export_caps=e_cap,
        inflow_caps=v_cap,
    )
