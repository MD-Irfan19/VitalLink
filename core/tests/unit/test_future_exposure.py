"""Unit and cache-verification tests for one-step future exposure F_i(L_i)."""

from __future__ import annotations

import pytest

from vitallink_core.config import BloodGroup
from vitallink_core.game_theory.future_exposure import (
    FutureExposureCache,
    future_exposure,
    local_unmet_demand,
)
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet
from vitallink_core.types import Scenario


def _make_two_scenario_omega(p1: float = 0.6, p2: float = 0.4) -> ScenarioSet:
    return ScenarioSet(
        scenarios=(
            NamedScenario(
                id="w1",
                scenario=Scenario(demand={("A", "O-"): 2, ("A", "O+"): 4}, probability=p1),
            ),
            NamedScenario(
                id="w2",
                scenario=Scenario(demand={("A", "O-"): 4, ("A", "O+"): 4}, probability=p2),
            ),
        )
    )


def test_future_exposure_matches_manual_calculations() -> None:
    """Verify F_A(L_A) against hand-computed period-2 local compatibility matching."""
    omega = _make_two_scenario_omega()

    # L_A = {O-: 5}: w1 unmet = 1, w2 unmet = 3 => 0.6*1 + 0.4*3 = 1.8
    assert future_exposure("A", {"O-": 5}, omega, use_cache=False) == pytest.approx(1.8)
    # L_A = {O-: 4}: w1 unmet = 2, w2 unmet = 4 => 0.6*2 + 0.4*4 = 2.8
    assert future_exposure("A", {"O-": 4}, omega, use_cache=False) == pytest.approx(2.8)


def test_future_exposure_worked_example_manual_check() -> None:
    """Manual check #1: worked-example A leftover 20 vs 8 gives F_A = 0 vs 2."""
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="worked",
                scenario=Scenario(demand={("A", "O+"): 10}, probability=1.0),
            ),
        )
    )
    f_no_export = future_exposure("A", {"O+": 20}, omega, use_cache=False)
    f_full_export = future_exposure("A", {"O+": 8}, omega, use_cache=False)

    assert f_no_export == 0.0
    assert f_full_export == 2.0
    assert f_full_export >= f_no_export  # Manual check #2: exporting more never lowers F_A


def test_future_exposure_edge_cases_and_compatibility() -> None:
    """Verify zero inventory, zero demand, excess stock, and compatibility matching."""
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="s1",
                scenario=Scenario(
                    demand={("A", "O-"): 2, ("A", "A+"): 3, ("A", "AB+"): 4},
                    probability=1.0,
                ),
            ),
        )
    )
    # Zero inventory => all 9 demand units unmet
    assert future_exposure("A", {}, omega, use_cache=False) == 9.0

    # Zero future demand => 0 unmet
    zero_omega = ScenarioSet(
        scenarios=(NamedScenario(id="zero", scenario=Scenario(demand={}, probability=1.0)),)
    )
    assert future_exposure("A", {"O-": 5}, zero_omega, use_cache=False) == 0.0

    # Incompatible AB+ cannot serve O- or A+; only AB+ demand (4) is served => 5 unmet
    assert future_exposure("A", {"AB+": 20}, omega, use_cache=False) == 5.0

    # Inventory greater than demand (O- universal donor 12 >= 9) => 0 unmet
    assert future_exposure("A", {"O-": 12}, omega, use_cache=False) == 0.0

    # Single-scenario local_unmet_demand check: A- cannot donate to B+
    s_incompat = Scenario(demand={("A", "B+"): 3})
    assert local_unmet_demand("A", {"A-": 5}, s_incompat) == 3


def test_future_exposure_cache_correctness_and_key_isolation() -> None:
    """Cached and uncached outputs match exactly; keys isolate hospital, stock, and Omega."""
    cache = FutureExposureCache()
    omega_a = _make_two_scenario_omega(0.6, 0.4)
    omega_b = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="w1",
                scenario=Scenario(demand={("A", "O-"): 3, ("A", "O+"): 4}, probability=0.6),
            ),
            NamedScenario(
                id="w2",
                scenario=Scenario(demand={("A", "O-"): 4, ("A", "O+"): 4}, probability=0.4),
            ),
        )
    )
    # Add hospital B demand to omega_a copy so hospital isolation is verified on same ScenarioSet.
    omega_both = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="w1",
                scenario=Scenario(
                    demand={("A", "O-"): 2, ("A", "O+"): 4, ("B", "O+"): 10}, probability=0.6
                ),
            ),
            NamedScenario(
                id="w2",
                scenario=Scenario(
                    demand={("A", "O-"): 4, ("A", "O+"): 4, ("B", "O+"): 4}, probability=0.4
                ),
            ),
        )
    )

    leftover_a: dict[BloodGroup, int] = {"O-": 5}
    uncached = future_exposure("A", leftover_a, omega_both, use_cache=False)
    cached_miss = future_exposure("A", leftover_a, omega_both, cache=cache, use_cache=True)
    cached_hit = future_exposure("A", leftover_a, omega_both, cache=cache, use_cache=True)

    assert cached_miss == uncached
    assert cached_hit == uncached
    assert cache.misses == 1
    assert cache.hits == 1

    # Different hospital with identical leftover vector must not collide
    f_b = future_exposure("B", leftover_a, omega_both, cache=cache, use_cache=True)
    assert f_b == pytest.approx(0.6 * 5 + 0.4 * 0)  # B needs 10 O+ in w1 (5 left), 4 in w2 (0)
    assert f_b != uncached

    # Different leftover vector must not collide
    f_a_4 = future_exposure("A", {"O-": 4}, omega_both, cache=cache, use_cache=True)
    assert f_a_4 == pytest.approx(2.8)

    # Different omega_set_id must not collide
    f_omega_b = future_exposure("A", leftover_a, omega_b, cache=cache, use_cache=True)
    assert f_omega_b == pytest.approx(0.6 * 2 + 0.4 * 3)  # w1 demand 7 - 5 = 2; w2 demand 8 - 5 = 3
    assert cache.misses == 4
    assert len(cache) == 4
    assert omega_a.omega_set_id != omega_b.omega_set_id
