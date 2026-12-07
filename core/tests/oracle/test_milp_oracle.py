"""Independent MILP oracle cross-checks over >= 500 deterministic randomized instances."""

from __future__ import annotations

import numpy as np

from vitallink_core.config import BLOOD_GROUPS, FROZEN_SHARING_LEVELS, BloodGroup
from vitallink_core.mechanisms.access_rules import (
    AccessRule,
    NoSharingAccess,
    OpenAccess,
    PooledAccess,
    ReciprocityAccess,
)
from vitallink_core.optimization.allocator import clear, compute_caps
from vitallink_core.optimization.local_first import local_first
from vitallink_core.optimization.oracle_milp import compute_oracle_caps, solve_milp_oracle
from vitallink_core.types import HospitalState, Scenario, Weights


def test_milp_oracle_matches_flow_solver_on_500_random_instances() -> None:
    """Cross-check OR-Tools min-cost flow against independent SciPy MILP on 500 instances."""
    rng = np.random.default_rng(20261207)
    rules: tuple[AccessRule, ...] = (
        NoSharingAccess(),
        OpenAccess(),
        ReciprocityAccess(),
        PooledAccess(),
    )

    n_instances = 500
    mismatches = 0
    max_obj_gap = 0

    for idx in range(n_instances):
        n_hospitals = int(rng.integers(2, 5))  # 2 to 4 hospitals
        hospitals = tuple(f"H{h}" for h in range(n_hospitals))

        n_groups = int(rng.integers(2, 5))  # 2 to 4 distinct blood groups
        group_indices = rng.choice(len(BLOOD_GROUPS), size=n_groups, replace=False)
        groups: tuple[BloodGroup, ...] = tuple(BLOOD_GROUPS[int(g_i)] for g_i in group_indices)

        inventory: dict[tuple[str, BloodGroup], int] = {}
        reserve: dict[tuple[str, BloodGroup], int] = {}
        demand: dict[tuple[str, BloodGroup], int] = {}
        for h in hospitals:
            for g in groups:
                # Exercise zero values, normal values, and reserve > stock edge cases
                inventory[(h, g)] = 0 if rng.random() < 0.2 else int(rng.integers(1, 21))
                reserve[(h, g)] = 0 if rng.random() < 0.25 else int(rng.integers(1, 16))
                demand[(h, g)] = 0 if rng.random() < 0.2 else int(rng.integers(1, 21))

        transport_cost: dict[tuple[str, str], int] = {}
        for i in hospitals:
            for j in hospitals:
                transport_cost[(i, j)] = 0 if i == j else int(rng.integers(0, 16))

        profile = {
            h: float(FROZEN_SHARING_LEVELS[int(rng.integers(0, len(FROZEN_SHARING_LEVELS)))])
            for h in hospitals
        }
        weights = Weights(
            lambda_t=int(rng.integers(0, 4)),
            lambda_p=int(rng.integers(0, 4)),
            kappa=int(rng.integers(0, 3)),
        )
        rule = rules[idx % len(rules)]
        state = HospitalState(
            hospitals=hospitals,
            inventory=inventory,
            reserve=reserve,
            transport_cost=transport_cost,
        )
        scenario = Scenario(demand=demand)

        flow_alloc = clear(state, scenario, profile, rule, weights)
        oracle_res = solve_milp_oracle(state, scenario, profile, rule, weights)

        gap = abs(flow_alloc.objective - oracle_res.objective)
        if gap != 0:
            mismatches += 1
        if gap > max_obj_gap:
            max_obj_gap = gap

        assert sum(flow_alloc.unmet.values()) == oracle_res.total_unmet
        assert flow_alloc.lambda_s_used == oracle_res.lambda_s_used
        assert flow_alloc.export_caps == oracle_res.export_caps
        assert flow_alloc.inflow_caps == oracle_res.inflow_caps

    assert mismatches == 0
    assert max_obj_gap == 0


def test_oracle_caps_match_production_caps_across_mechanisms_and_commitments() -> None:
    """Independent oracle capacity calculation matches compute_caps() on all rules & commitments."""
    rng = np.random.default_rng(987654)
    rules: tuple[AccessRule, ...] = (
        NoSharingAccess(),
        OpenAccess(),
        ReciprocityAccess(),
        PooledAccess(),
    )

    for _ in range(100):
        hospitals = ("H0", "H1", "H2")
        inventory = {(h, g): int(rng.integers(0, 25)) for h in hospitals for g in BLOOD_GROUPS}
        reserve = {(h, g): int(rng.integers(0, 15)) for h in hospitals for g in BLOOD_GROUPS}
        demand = {(h, g): int(rng.integers(0, 25)) for h in hospitals for g in BLOOD_GROUPS}
        state = HospitalState(hospitals=hospitals, inventory=inventory, reserve=reserve)
        scenario = Scenario(demand=demand)
        residual = local_first(state, scenario)

        for commitment in FROZEN_SHARING_LEVELS:
            profile = {h: float(commitment) for h in hospitals}
            for rule in rules:
                prod_e, prod_v = compute_caps(state, residual, profile, rule)
                oracle_e, oracle_v = compute_oracle_caps(
                    mechanism=rule.name,
                    hospitals=hospitals,
                    profile=profile,
                    i_hat=residual.residual_inventory,
                    q_hat=residual.residual_demand,
                    reserve=state.reserve,
                )
                assert oracle_e == prod_e
                assert oracle_v == prod_v
