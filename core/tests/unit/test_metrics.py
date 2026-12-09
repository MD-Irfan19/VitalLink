"""Unit and property tests for PoA, PoS, zero-optimum fallback, regret fallback, and §9 metrics."""

from __future__ import annotations

from decimal import Decimal

from hypothesis import given, settings
from hypothesis import strategies as st

from vitallink_core.evaluation.metrics import (
    compute_profile_metrics,
    cooperation_efficiency,
    evaluate_mechanism,
    price_of_anarchy_and_stability,
)
from vitallink_core.game_theory.equilibrium import (
    Equilibrium,
    PayoffTable,
    analyze_equilibria,
)
from vitallink_core.game_theory.strategies import enumerate_profiles
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet
from vitallink_core.types import HospitalState, Scenario, Weights


def _dummy_equilibria(*profiles: tuple[int, int]) -> list[Equilibrium]:
    return [
        Equilibrium(
            profile=tuple(Decimal(str(v)) for v in prof),
            payoffs=(Decimal("0"), Decimal("0")),
            strict=True,
            deviations={},
        )
        for prof in profiles
    ]


def test_poa_and_pos_multiple_equilibria_ordering() -> None:
    """PoA uses worst equilibrium and PoS uses best equilibrium with PoA >= PoS >= 1."""
    profiles = enumerate_profiles(2, levels=(0, 1))
    social_costs = {
        profiles[0]: Decimal("150"),  # (0, 0) worst NE
        profiles[1]: Decimal("120"),  # (0, 1) best NE
        profiles[2]: Decimal("200"),  # (1, 0) non-NE
        profiles[3]: Decimal("100"),  # (1, 1) social optimum
    }
    equilibria = _dummy_equilibria((0, 0), (0, 1))

    res = price_of_anarchy_and_stability(equilibria, social_costs, profiles[3])

    assert res.has_pure_equilibrium is True
    assert res.metric_kind == "ratio"
    assert res.worst_equilibrium_profile == profiles[0]
    assert res.best_equilibrium_profile == profiles[1]
    assert res.poa == Decimal("1.5")
    assert res.pos == Decimal("1.2")
    assert res.poa >= res.pos >= Decimal("1")


def test_zero_denominator_uses_absolute_gap_including_all_zero() -> None:
    """Zero social optimum reports absolute gap without dividing by zero."""
    profiles = enumerate_profiles(2, levels=(0, 1))

    # Case 1: opt = 0, equilibrium > 0 => absolute gap > 0
    costs_pos_eq = {
        profiles[0]: Decimal("25"),
        profiles[1]: Decimal("10"),
        profiles[2]: Decimal("30"),
        profiles[3]: Decimal("0"),
    }
    res_gap = price_of_anarchy_and_stability(
        _dummy_equilibria((0, 0), (0, 1)), costs_pos_eq, profiles[3]
    )
    assert res_gap.metric_kind == "absolute_gap"
    assert res_gap.poa is None
    assert res_gap.pos is None
    assert res_gap.poa_gap == Decimal("25")
    assert res_gap.pos_gap == Decimal("10")

    # Case 2: both opt = 0 and equilibrium = 0 => gap == 0
    costs_all_zero = {prof: Decimal("0") for prof in profiles}
    res_zero = price_of_anarchy_and_stability(
        _dummy_equilibria((1, 1)), costs_all_zero, profiles[3]
    )
    assert res_zero.metric_kind == "absolute_gap"
    assert res_zero.poa is None and res_zero.pos is None
    assert res_zero.poa_gap == Decimal("0")
    assert res_zero.pos_gap == Decimal("0")


def test_no_pure_equilibrium_activates_labeled_epsilon_fallback() -> None:
    """Empty equilibrium list never produces pure PoA/PoS and uses epsilon regret fallback."""
    mp = PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (1, -1),
            (0, 1): (-1, 1),
            (1, 0): (-1, 1),
            (1, 1): (1, -1),
        },
    )
    analysis = analyze_equilibria(mp)
    assert analysis.equilibria == ()
    assert analysis.epsilon_fallback is not None

    profiles = mp.profiles()
    costs = {
        profiles[0]: Decimal("40"),
        profiles[1]: Decimal("30"),
        profiles[2]: Decimal("30"),
        profiles[3]: Decimal("20"),
    }
    res = price_of_anarchy_and_stability(
        analysis.equilibria,
        costs,
        profiles[3],
        epsilon_fallback=analysis.epsilon_fallback,
    )
    assert res.has_pure_equilibrium is False
    assert res.metric_kind == "epsilon_fallback_ratio"
    assert res.poa is None and res.pos is None
    assert (
        res.fallback_profile
        if hasattr(res, "fallback_profile")
        else res.epsilon_fallback is not None
    )
    assert res.epsilon_fallback is not None
    assert res.epsilon_fallback.profile == profiles[0]
    assert res.fallback_social_cost == Decimal("40")
    assert res.fallback_ratio == Decimal("2")
    assert res.fallback_gap == Decimal("20")


@settings(max_examples=40, deadline=None, derandomize=True)
@given(
    opt=st.integers(min_value=1, max_value=500),
    delta_best=st.integers(min_value=0, max_value=500),
    delta_extra=st.integers(min_value=0, max_value=500),
)
def test_poa_ge_pos_ge_one_property(opt: int, delta_best: int, delta_extra: int) -> None:
    """For positive social optimum and equilibria >= optimum, PoA >= PoS >= 1."""
    profiles = enumerate_profiles(2, levels=(0, 1))
    best_c = Decimal(opt + delta_best)
    worst_c = Decimal(opt + delta_best + delta_extra)
    costs = {
        profiles[0]: worst_c,
        profiles[1]: best_c,
        profiles[2]: worst_c,
        profiles[3]: Decimal(opt),
    }
    res = price_of_anarchy_and_stability(_dummy_equilibria((0, 0), (0, 1)), costs, profiles[3])
    assert res.poa is not None and res.pos is not None
    assert res.poa >= res.pos >= Decimal("1")


def test_core_metrics_retained_before_replenishment_and_cooperation_efficiency() -> None:
    """Verify §9 retained inventory (before replenishment) and cooperation efficiency guards."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 10, ("B", "O+"): 0},
        replenishment={("A", "O+"): 5, ("B", "O+"): 3},
        transport_cost={("A", "B"): 2, ("B", "A"): 2},
    )
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="s1",
                scenario=Scenario(demand={("A", "O+"): 4, ("B", "O+"): 6}, probability=1.0),
            ),
        )
    )
    weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, eta_bar=0)
    allocs = {
        "s1": clear(state, omega.scenarios[0].scenario, {"A": 1.0, "B": 0.0}, OpenAccess(), weights)
    }
    metrics = compute_profile_metrics(state, omega, allocs, weights)

    # A starts with 10, uses 4 locally, exports 6 => 0 retained before replenishment (not 5+3=8!).
    assert metrics.total_demand == Decimal("10")
    assert metrics.unmet_demand == Decimal("0")
    assert metrics.demand_fulfillment_rate == Decimal("100")
    assert metrics.transport_cost == Decimal("12")
    assert metrics.substitution_cost == Decimal("0")
    assert metrics.retained_inventory == Decimal("0")

    assert cooperation_efficiency(Decimal("6"), Decimal("0"), Decimal("0")) == Decimal("1")
    assert cooperation_efficiency(Decimal("6"), Decimal("6"), Decimal("6")) is None


def test_evaluate_mechanism_end_to_end() -> None:
    """evaluate_mechanism returns consistent counts, benchmarks, and PoA/PoS."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 10, ("B", "O+"): 0},
        reserve={("A", "O+"): 2},
        transport_cost={("A", "B"): 2, ("B", "A"): 2},
    )
    omega = ScenarioSet(
        scenarios=(
            NamedScenario(
                id="s1",
                scenario=Scenario(demand={("A", "O+"): 4, ("B", "O+"): 6}, probability=1.0),
            ),
        )
    )
    weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, eta_bar=10, theta=0.5)
    summary = evaluate_mechanism(state, omega, OpenAccess(), weights)

    assert summary.mechanism == "M1"
    assert (
        summary.equilibrium_count
        == summary.strict_equilibrium_count + summary.weak_equilibrium_count
    )
    assert summary.m3_opt_cost <= summary.m3_pool_cost
    assert summary.m3_pool_metrics.unmet_demand <= summary.m0_metrics.unmet_demand
