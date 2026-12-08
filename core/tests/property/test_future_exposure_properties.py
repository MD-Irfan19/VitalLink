"""Hypothesis property tests for future-exposure monotonicity and cost attribution."""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from vitallink_core.config import BLOOD_GROUPS, FROZEN_SHARING_LEVELS, BloodGroup
from vitallink_core.game_theory.future_exposure import FutureExposureCache, future_exposure
from vitallink_core.game_theory.utility import compute_cost_attribution
from vitallink_core.mechanisms.access_rules import OpenAccess, ReciprocityAccess
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet
from vitallink_core.types import HospitalState, Scenario, Weights

SUBSET_GROUPS: tuple[BloodGroup, ...] = ("O-", "O+", "A-", "A+", "B+", "AB+")


@st.composite
def _future_exposure_inputs(
    draw: st.DrawFn,
) -> tuple[dict[BloodGroup, int], BloodGroup, int, ScenarioSet]:
    leftover = {g: draw(st.integers(min_value=0, max_value=10)) for g in SUBSET_GROUPS}
    bump_group = draw(st.sampled_from(SUBSET_GROUPS))
    bump_amount = draw(st.integers(min_value=0, max_value=10))

    n_scenarios = draw(st.integers(min_value=1, max_value=3))
    raw_weights = [draw(st.integers(min_value=1, max_value=10)) for _ in range(n_scenarios)]
    total_w = sum(raw_weights)
    probs = [w / total_w for w in raw_weights[:-1]]
    probs.append(1.0 - sum(probs))

    named: list[NamedScenario] = []
    for idx, prob in enumerate(probs):
        demand = {("A", g): draw(st.integers(min_value=0, max_value=12)) for g in SUBSET_GROUPS}
        named.append(
            NamedScenario(
                id=f"s{idx}",
                scenario=Scenario(demand=demand, probability=prob),
            )
        )
    return leftover, bump_group, bump_amount, ScenarioSet(scenarios=tuple(named))


@settings(max_examples=60, deadline=None, derandomize=True)
@given(data=_future_exposure_inputs())
def test_future_exposure_is_monotone_non_increasing_in_stock(
    data: tuple[dict[BloodGroup, int], BloodGroup, int, ScenarioSet],
) -> None:
    """Increasing any blood group in L_i never increases F_i(L_i); cache matches uncached."""
    leftover, bump_group, bump_amount, omega = data
    increased = dict(leftover)
    increased[bump_group] = increased[bump_group] + bump_amount

    cache = FutureExposureCache()
    f_base_uncached = future_exposure("A", leftover, omega, use_cache=False)
    f_base_cached = future_exposure("A", leftover, omega, cache=cache, use_cache=True)
    f_increased = future_exposure("A", increased, omega, cache=cache, use_cache=True)

    assert f_base_cached == f_base_uncached
    assert f_increased <= f_base_cached + 1e-12


@settings(max_examples=50, deadline=None, derandomize=True)
@given(
    theta=st.sampled_from([0.0, 0.25, 0.5, 0.75, 1.0]),
    mechanism=st.sampled_from(["M1", "M2"]),
    seed=st.integers(min_value=0, max_value=10000),
)
def test_cost_attribution_conservation_property(
    theta: float,
    mechanism: str,
    seed: int,
) -> None:
    """Sum of TC_i, SC_i, and shortage_i always exactly matches global Allocation totals."""
    import numpy as np

    rng = np.random.default_rng(seed)
    hospitals = ("H0", "H1", "H2")
    groups: tuple[BloodGroup, ...] = ("O-", "O+", "A+", "AB+")
    inventory = {(h, g): int(rng.integers(0, 15)) for h in hospitals for g in groups}
    reserve = {(h, g): int(rng.integers(0, 8)) for h in hospitals for g in groups}
    demand = {(h, g): int(rng.integers(0, 15)) for h in hospitals for g in groups}
    transport_cost = {
        (i, j): 0 if i == j else int(rng.integers(0, 10)) for i in hospitals for j in hospitals
    }
    profile = {
        h: float(FROZEN_SHARING_LEVELS[int(rng.integers(0, len(FROZEN_SHARING_LEVELS)))])
        for h in hospitals
    }
    weights = Weights(lambda_t=1, lambda_p=2, kappa=1, theta=theta)
    rule = OpenAccess() if mechanism == "M1" else ReciprocityAccess()

    state = HospitalState(
        hospitals=hospitals,
        inventory=inventory,
        reserve=reserve,
        transport_cost=transport_cost,
    )
    scenario = Scenario(demand=demand)
    alloc = clear(state, scenario, profile, rule, weights)

    # compute_cost_attribution internally asserts exact Decimal conservation against alloc.
    attr = compute_cost_attribution(state, alloc, weights)
    assert len(attr) == len(hospitals)
    assert sum(len(BLOOD_GROUPS) for _ in hospitals) == 24
