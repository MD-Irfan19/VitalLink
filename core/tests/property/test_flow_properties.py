"""Hypothesis property tests verifying all §8 flow invariants."""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from vitallink_core.config import BLOOD_GROUPS, FROZEN_SHARING_LEVELS, BloodGroup
from vitallink_core.logic.compatibility import compatible
from vitallink_core.mechanisms.access_rules import (
    AccessRule,
    NoSharingAccess,
    OpenAccess,
    PooledAccess,
    ReciprocityAccess,
    export_cap,
)
from vitallink_core.optimization.allocator import allocation_sha256, clear
from vitallink_core.types import HospitalState, Scenario, Weights

SUBSET_GROUPS: tuple[BloodGroup, ...] = ("O-", "O+", "A-", "A+", "B+", "AB+")


@st.composite
def _flow_problem(draw: st.DrawFn) -> tuple[HospitalState, Scenario, dict[str, float], Weights]:
    n_hospitals = draw(st.integers(min_value=1, max_value=4))
    hospitals = tuple(f"H{i}" for i in range(n_hospitals))
    groups = draw(
        st.lists(
            st.sampled_from(SUBSET_GROUPS),
            min_size=1,
            max_size=4,
            unique=True,
        )
    )

    inventory: dict[tuple[str, BloodGroup], int] = {}
    reserve: dict[tuple[str, BloodGroup], int] = {}
    demand: dict[tuple[str, BloodGroup], int] = {}
    for h in hospitals:
        for g in groups:
            inventory[(h, g)] = draw(st.integers(min_value=0, max_value=20))
            reserve[(h, g)] = draw(st.integers(min_value=0, max_value=15))
            demand[(h, g)] = draw(st.integers(min_value=0, max_value=20))

    transport_cost: dict[tuple[str, str], int] = {}
    for i in hospitals:
        for j in hospitals:
            transport_cost[(i, j)] = 0 if i == j else draw(st.integers(min_value=0, max_value=12))

    profile = {h: draw(st.sampled_from(FROZEN_SHARING_LEVELS)) for h in hospitals}
    weights = Weights(
        lambda_t=draw(st.integers(min_value=0, max_value=5)),
        lambda_p=draw(st.integers(min_value=0, max_value=5)),
        kappa=draw(st.integers(min_value=0, max_value=3)),
    )
    state = HospitalState(
        hospitals=hospitals,
        inventory=inventory,
        reserve=reserve,
        transport_cost=transport_cost,
    )
    scenario = Scenario(demand=demand)
    return state, scenario, profile, weights


@settings(max_examples=75, deadline=None, derandomize=True)
@given(problem=_flow_problem(), mechanism=st.sampled_from(["M0", "M1", "M2", "M3-pool"]))
def test_flow_invariants_hold_across_mechanisms(
    problem: tuple[HospitalState, Scenario, dict[str, float], Weights],
    mechanism: str,
) -> None:
    """Verify compatibility, stock/demand balance, caps, integrality, and determinism."""
    state, scenario, profile, weights = problem
    rule_map: dict[str, AccessRule] = {
        "M0": NoSharingAccess(),
        "M1": OpenAccess(),
        "M2": ReciprocityAccess(),
        "M3-pool": PooledAccess(),
    }
    rule = rule_map[mechanism]

    alloc1 = clear(state, scenario, profile, rule, weights)
    alloc2 = clear(state, scenario, profile, rule, weights)

    # Determinism
    assert alloc1 == alloc2
    assert allocation_sha256(alloc1) == allocation_sha256(alloc2)

    # M0 has zero transfers
    if mechanism == "M0":
        assert alloc1.transfers == {}

    # Compatibility and integrality
    for (h, g, r), qty in alloc1.local_subs.items():
        assert isinstance(qty, int) and qty >= 0
        assert compatible(g, r)
        assert h in state.hospitals
    for (i, j, g, r), qty in alloc1.transfers.items():
        assert isinstance(qty, int) and qty >= 0
        assert i != j and compatible(g, r)

    # Independent stock, reserve, export, local-first, and demand checks
    for h in state.hospitals:
        for g in BLOOD_GROUPS:
            key = (h, g)
            stock = state.inventory.get(key, 0)
            dem = scenario.demand.get(key, 0)
            y0 = alloc1.local_first[key]
            assert y0 == min(stock, dem)
            if stock >= dem:
                assert y0 == dem
                assert alloc1.unmet[key] == 0

            local_sub_out = sum(
                q for (hi, dg, _), q in alloc1.local_subs.items() if hi == h and dg == g
            )
            export_out = sum(
                q for (hi, _, dg, _), q in alloc1.transfers.items() if hi == h and dg == g
            )
            assert local_sub_out + export_out <= stock - y0

            expected_cap = (
                export_cap(
                    rule.effective_commitment(profile[h]),
                    stock - y0,
                    state.reserve.get(key, 0),
                )
                if rule.transfers_allowed()
                else 0
            )
            assert alloc1.export_caps[key] == expected_cap
            assert export_out <= expected_cap

            local_sub_in = sum(
                q for (hi, _, rg), q in alloc1.local_subs.items() if hi == h and rg == g
            )
            transfer_in = sum(
                q for (_, hj, _, rg), q in alloc1.transfers.items() if hj == h and rg == g
            )
            assert y0 + local_sub_in + transfer_in + alloc1.unmet[key] == dem
            assert transfer_in <= alloc1.inflow_caps[key]


@settings(max_examples=50, deadline=None, derandomize=True)
@given(problem=_flow_problem())
def test_m1_equals_m2_at_full_sharing_and_m3_pool_equals_m1_full(
    problem: tuple[HospitalState, Scenario, dict[str, float], Weights],
) -> None:
    """When all a_j=1, M1 == M2; M3-pool == M1 with a=(1,...,1)."""
    state, scenario, _, weights = problem
    full_profile = {h: 1.0 for h in state.hospitals}

    m1_full = clear(state, scenario, full_profile, OpenAccess(), weights)
    m2_full = clear(state, scenario, full_profile, ReciprocityAccess(), weights)
    m3_pool = clear(state, scenario, {h: 0.0 for h in state.hospitals}, PooledAccess(), weights)

    assert m1_full == m2_full
    assert m1_full == m3_pool


@settings(max_examples=50, deadline=None, derandomize=True)
@given(problem=_flow_problem())
def test_raising_commitment_never_increases_unmet_under_m1(
    problem: tuple[HospitalState, Scenario, dict[str, float], Weights],
) -> None:
    """Under M1, raising any hospital's a_i weakly decreases total unmet demand."""
    state, scenario, profile, weights = problem
    rule = OpenAccess()
    target_hospital = state.hospitals[0]

    low_profile = dict(profile)
    low_profile[target_hospital] = 0.0
    mid_profile = dict(profile)
    mid_profile[target_hospital] = 0.5
    high_profile = dict(profile)
    high_profile[target_hospital] = 1.0

    unmet_low = sum(clear(state, scenario, low_profile, rule, weights).unmet.values())
    unmet_mid = sum(clear(state, scenario, mid_profile, rule, weights).unmet.values())
    unmet_high = sum(clear(state, scenario, high_profile, rule, weights).unmet.values())

    assert unmet_low >= unmet_mid >= unmet_high
