"""Unit tests for social cost S(a, omega), S_bar(a), M3-pool, and M3-opt."""

from __future__ import annotations

from decimal import Decimal

from vitallink_core.evaluation.social_cost import (
    evaluate_social_costs_and_benchmarks,
    scenario_social_cost,
    social_cost,
)
from vitallink_core.game_theory.future_exposure import FutureExposureCache, future_exposure
from vitallink_core.game_theory.utility import hospital_leftover_vector
from vitallink_core.mechanisms.access_rules import OpenAccess, PooledAccess
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet
from vitallink_core.types import HospitalState, Scenario, Weights


def test_social_cost_matches_independent_component_recomputation() -> None:
    """Verify S(a, omega) and S_bar(a) match independent component sums with system weights."""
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
    allocs = {
        ns.id: clear(state, ns.scenario, profile, OpenAccess(), weights) for ns in omega.scenarios
    }

    # Independent hand calculation from Phase 3 example (shared system weights):
    # w1: s=5 (500), TC=6 (6), SC=3 (6), sum(F)=1.8 + 7.6 = 9.4 (94) => S(w1) = 606.0
    # w2: s=0 (0),   TC=3 (3), SC=2 (4), sum(F)=2.8 + 7.6 = 10.4 (104) => S(w2) = 111.0
    # S_bar = 0.6 * 606 + 0.4 * 111 = 363.6 + 44.4 = 408.0
    cache = FutureExposureCache()
    sc_w1 = scenario_social_cost(state, allocs["w1"], weights, omega, exposure_cache=cache)
    assert sc_w1.total_cost == Decimal("606.0")

    for ns in omega.scenarios:
        alloc = allocs[ns.id]
        recomputed = (
            Decimal("100") * Decimal(sum(alloc.unmet.values()))
            + Decimal("1") * (Decimal(alloc.transport_cost) / Decimal(alloc.cost_scale))
            + Decimal("2") * (Decimal(alloc.substitution_cost) / Decimal(alloc.cost_scale))
            + Decimal("10")
            * sum(
                (
                    Decimal(str(future_exposure(h, hospital_leftover_vector(h, alloc), omega)))
                    for h in state.hospitals
                ),
                Decimal("0"),
            )
        )
        assert scenario_social_cost(state, alloc, weights, omega).total_cost == recomputed

    exp_sc = social_cost(state, omega, allocs, weights, exposure_cache=cache)
    assert exp_sc.total_expected_cost == Decimal("408.0")


def test_m3_opt_is_minimum_over_all_profiles_and_m3_pool_matches_all_ones() -> None:
    """M3-opt <= M3-pool and M3-opt <= every profile; M3-pool matches PooledAccess."""
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={("A", "O-"): 10, ("B", "O+"): 6, ("C", "O+"): 8},
        reserve={("A", "O-"): 2, ("B", "O+"): 2, ("C", "O+"): 2},
        transport_cost={
            ("A", "B"): 4,
            ("B", "A"): 4,
            ("A", "C"): 6,
            ("C", "A"): 6,
            ("B", "C"): 5,
            ("C", "B"): 5,
        },
    )
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="s1",
                scenario=Scenario(
                    demand={("A", "O-"): 4, ("B", "O+"): 10, ("C", "O+"): 6}, probability=0.7
                ),
            ),
            NamedScenario(
                id="s2",
                scenario=Scenario(
                    demand={("A", "O-"): 8, ("B", "O+"): 6, ("C", "O+"): 10}, probability=0.3
                ),
            ),
        )
    )
    weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, eta_bar=10, kappa=1, theta=0.5)

    bench = evaluate_social_costs_and_benchmarks(state, omega, weights)
    assert len(bench.social_costs) == 27
    assert bench.m3_pool_profile == (Decimal("1"), Decimal("1"), Decimal("1"))
    assert bench.m3_opt_cost <= bench.m3_pool_cost
    for sc in bench.social_costs.values():
        assert bench.m3_opt_cost <= sc.total_expected_cost

    # Verify M3-pool social cost equals clearing directly with PooledAccess().
    pool_allocs = {
        ns.id: clear(state, ns.scenario, {"A": 0.0, "B": 0.0, "C": 0.0}, PooledAccess(), weights)
        for ns in omega.scenarios
    }
    assert social_cost(state, omega, pool_allocs, weights).total_expected_cost == bench.m3_pool_cost
