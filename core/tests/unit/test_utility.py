"""Unit tests for cost attribution, leftover consistency, hospital utility, and EU_i."""

from __future__ import annotations

from dataclasses import replace
from decimal import Decimal

import pytest

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.game_theory.utility import (
    HospitalWeights,
    compute_cost_attribution,
    expected_utility,
    hospital_utility,
    scenario_utilities,
)
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet
from vitallink_core.types import HospitalState, Scenario, Weights


def _hand_verified_fixture() -> tuple[HospitalState, ScenarioSet, Weights, dict[str, float]]:
    """Two-hospital (A, B), two-group (O-, O+) hand-verified example."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 8, ("A", "O+"): 4, ("B", "O-"): 1, ("B", "O+"): 2},
        reserve={("A", "O-"): 2, ("A", "O+"): 1},
        transport_cost={("A", "B"): 3, ("B", "A"): 3},
        replenishment={("A", "O-"): 1},
    )
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="w1",
                scenario=Scenario(
                    demand={("A", "O-"): 2, ("A", "O+"): 4, ("B", "O+"): 10},
                    probability=0.6,
                ),
            ),
            NamedScenario(
                id="w2",
                scenario=Scenario(
                    demand={("A", "O-"): 4, ("A", "O+"): 4, ("B", "O+"): 4},
                    probability=0.4,
                ),
            ),
        )
    )
    weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, eta_bar=10, kappa=1, theta=0.5)
    profile = {"A": 0.5, "B": 1.0}
    return state, omega, weights, profile


def test_cost_attribution_theta_extremes_and_conservation() -> None:
    """Verify theta = 0, 0.5, 1 split transport cost accurately and conserve global TC/SC/unmet."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 8, ("A", "O+"): 4, ("B", "O-"): 1, ("B", "O+"): 2},
        reserve={("A", "O-"): 2, ("A", "O+"): 1},
        transport_cost={("A", "B"): 3, ("B", "A"): 3},
    )
    scenario = Scenario(demand={("A", "O-"): 2, ("A", "O+"): 4, ("B", "O+"): 10})
    base_weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, eta_bar=10, kappa=1, theta=0.5)
    alloc = clear(state, scenario, {"A": 0.5, "B": 1.0}, OpenAccess(), base_weights)

    for theta, exp_a_tc, exp_b_tc in [
        (1.0, Decimal("6"), Decimal("0")),
        (0.0, Decimal("0"), Decimal("6")),
        (0.5, Decimal("3"), Decimal("3")),
    ]:
        w = replace(base_weights, theta=theta)
        attr = compute_cost_attribution(state, alloc, w)
        assert attr["A"].transport_cost == exp_a_tc
        assert attr["B"].transport_cost == exp_b_tc
        assert attr["A"].transport_cost + attr["B"].transport_cost == Decimal(alloc.transport_cost)
        # A owns 2 exported O- -> O+ units (SC_A = 2); B owns 1 local O- -> O+ unit (SC_B = 1).
        assert attr["A"].substitution_cost == Decimal("2")
        assert attr["B"].substitution_cost == Decimal("1")
        assert attr["A"].substitution_cost + attr["B"].substitution_cost == Decimal(
            alloc.substitution_cost
        )
        assert attr["A"].shortage_units == 0
        assert attr["B"].shortage_units == 5
        assert attr["A"].shortage_units + attr["B"].shortage_units == sum(alloc.unmet.values())


def test_hand_verified_two_hospital_utility_and_expected_utility() -> None:
    """Verify every cost, leftover, future exposure, U_i, and EU_i against hand calculations."""
    state, omega, weights, profile = _hand_verified_fixture()
    rule = OpenAccess()
    alloc_by_id = {
        ns.id: clear(state, ns.scenario, profile, rule, weights) for ns in omega.scenarios
    }

    # Check leftover consistency directly against Phase 2 allocation output (no double counting).
    assert alloc_by_id["w1"].leftover[("A", "O-")] == 5
    assert alloc_by_id["w1"].leftover[("B", "O-")] == 0
    assert alloc_by_id["w2"].leftover[("A", "O-")] == 4
    assert alloc_by_id["w2"].leftover[("B", "O-")] == 0

    cache = FutureExposureCache()
    u_w1 = scenario_utilities(state, alloc_by_id["w1"], weights, omega, exposure_cache=cache)
    u_w2 = scenario_utilities(state, alloc_by_id["w2"], weights, omega, exposure_cache=cache)

    # w1 hand calculations:
    # A: s=0, TC=3.0, SC=2.0, F_A(5)=1.8 => C_A = 0 + 3 + 4 + 18 = 25.0 => U_A = -25.0
    # B: s=5, TC=3.0, SC=1.0, F_B(0)=7.6 => C_B = 500 + 3 + 2 + 76 = 581.0 => U_B = -581.0
    assert u_w1["A"].shortage_units == 0
    assert u_w1["A"].transport_cost == 3.0
    assert u_w1["A"].substitution_cost == 2.0
    assert u_w1["A"].future_exposure == pytest.approx(1.8)
    assert u_w1["A"].utility == pytest.approx(-25.0)

    assert u_w1["B"].shortage_units == 5
    assert u_w1["B"].transport_cost == 3.0
    assert u_w1["B"].substitution_cost == 1.0
    assert u_w1["B"].future_exposure == pytest.approx(7.6)
    assert u_w1["B"].utility == pytest.approx(-581.0)

    # w2 hand calculations:
    # A: s=0, TC=1.5, SC=1.0, F_A(4)=2.8 => C_A = 0 + 1.5 + 2 + 28 = 31.5 => U_A = -31.5
    # B: s=0, TC=1.5, SC=1.0, F_B(0)=7.6 => C_B = 0 + 1.5 + 2 + 76 = 79.5 => U_B = -79.5
    assert u_w2["A"].transport_cost == 1.5
    assert u_w2["A"].substitution_cost == 1.0
    assert u_w2["A"].future_exposure == pytest.approx(2.8)
    assert u_w2["A"].utility == pytest.approx(-31.5)

    assert u_w2["B"].shortage_units == 0
    assert u_w2["B"].transport_cost == 1.5
    assert u_w2["B"].substitution_cost == 1.0
    assert u_w2["B"].future_exposure == pytest.approx(7.6)
    assert u_w2["B"].utility == pytest.approx(-79.5)

    # Expected utilities:
    # EU_A = 0.6*(-25.0) + 0.4*(-31.5) = -27.6
    # EU_B = 0.6*(-581.0) + 0.4*(-79.5) = -380.4
    eu_cached = expected_utility(state, omega, alloc_by_id, weights, exposure_cache=cache)
    eu_uncached = expected_utility(state, omega, alloc_by_id, weights, use_cache=False)

    assert eu_cached == eu_uncached
    assert eu_cached["A"] == pytest.approx(-27.6)
    assert eu_cached["B"] == pytest.approx(-380.4)


def test_utility_with_zero_shortage_tc_sc_equals_minus_eta_times_future_exposure() -> None:
    """Manual check #4: hospital with 0 shortage, 0 TC, 0 SC has U_i = -eta_i * F_i(L_i)."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 10, ("B", "O+"): 5},
    )
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="s1",
                scenario=Scenario(demand={("A", "O+"): 6, ("B", "O+"): 5}, probability=1.0),
            ),
        )
    )
    weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, eta_bar=7)
    alloc = clear(state, omega.scenarios[0].scenario, {"A": 0.0, "B": 0.0}, OpenAccess(), weights)

    breakdown = hospital_utility("A", state, alloc, weights, omega, use_cache=False)
    # Leftover at A = 4 O+, period-2 demand = 6 O+ => F_A = 2.0 => U_A = -7 * 2.0 = -14.0
    assert breakdown.shortage_units == 0
    assert breakdown.transport_cost == 0.0
    assert breakdown.substitution_cost == 0.0
    assert breakdown.future_exposure == 2.0
    assert breakdown.utility == -14.0


def test_utility_rejects_incomplete_scenarios_and_corrupted_allocations() -> None:
    """Reject missing scenario allocations, invalid weights, and inconsistent cost totals."""
    state, omega, weights, profile = _hand_verified_fixture()
    alloc_w1 = clear(state, omega.scenarios[0].scenario, profile, OpenAccess(), weights)

    with pytest.raises(ValueError, match="missing="):
        expected_utility(state, omega, {"w1": alloc_w1}, weights)

    with pytest.raises(ValueError):
        HospitalWeights(alpha=-1, beta=1, gamma=1, eta=1)

    # Corrupted transport_cost breaks exact Decimal conservation check
    bad_alloc = replace(alloc_w1, transport_cost=alloc_w1.transport_cost + 1)
    with pytest.raises(ValueError, match="Transport cost conservation failed"):
        compute_cost_attribution(state, bad_alloc, weights)

    # Invalid blood group or negative leftover rejected cleanly
    bad_leftover: dict[tuple[str, BloodGroup], int] = {
        (h, g): alloc_w1.leftover[(h, g)] for h in state.hospitals for g in BLOOD_GROUPS
    }
    bad_leftover[("A", "O-")] = -1
    with pytest.raises(ValueError, match="cannot be negative"):
        compute_cost_attribution(state, replace(alloc_w1, leftover=bad_leftover), weights)
