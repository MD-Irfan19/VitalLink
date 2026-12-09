"""System-level social cost S(a, omega), expected S_bar(a), and M3-pool / M3-opt benchmarks."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from types import MappingProxyType

from vitallink_core.game_theory.equilibrium import GameEvaluation, evaluate_strategic_game
from vitallink_core.game_theory.future_exposure import FutureExposureCache, future_exposure
from vitallink_core.game_theory.strategies import STRATEGY_LEVELS, StrategyTuple
from vitallink_core.game_theory.utility import (
    compute_cost_attribution,
    hospital_leftover_vector,
    resolve_hospital_weights,
)
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.simulation.scenarios import ScenarioSet
from vitallink_core.types import Allocation, HospitalState, Weights


@dataclass(frozen=True)
class ScenarioSocialCost:
    """Single-scenario social cost S(a, omega) using common system weights."""

    shortage_cost: Decimal
    transport_cost: Decimal
    substitution_cost: Decimal
    future_exposure_cost: Decimal
    total_cost: Decimal
    per_hospital_components: Mapping[str, Decimal]

    def __post_init__(self) -> None:
        object.__setattr__(
            self,
            "per_hospital_components",
            MappingProxyType(dict(self.per_hospital_components)),
        )


@dataclass(frozen=True)
class ExpectedSocialCost:
    """Probability-weighted expected social cost S_bar(a) across Omega."""

    expected_shortage_cost: Decimal
    expected_transport_cost: Decimal
    expected_substitution_cost: Decimal
    expected_future_exposure_cost: Decimal
    total_expected_cost: Decimal


@dataclass(frozen=True)
class SocialCostProfileEvaluation:
    """Social costs across all profiles under M1 plus M3-pool and M3-opt benchmarks."""

    social_costs: Mapping[StrategyTuple, ExpectedSocialCost]
    m3_pool_profile: StrategyTuple
    m3_pool_cost: Decimal
    m3_opt_profile: StrategyTuple
    m3_opt_cost: Decimal

    def __post_init__(self) -> None:
        object.__setattr__(self, "social_costs", MappingProxyType(dict(self.social_costs)))


def scenario_social_cost(
    state: HospitalState,
    allocation: Allocation,
    weights: Weights,
    future_scenarios: ScenarioSet,
    *,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> ScenarioSocialCost:
    """Compute S(a, omega) = lambda_s * sum s + lambda_t * TC + lambda_p * SC + eta_bar * sum F_i.

    Uses system-level weights exclusively (never per-hospital overrides).
    """
    sys_weights = resolve_hospital_weights(weights, allocation=allocation, override=None)
    lambda_s_dec = Decimal(str(sys_weights.alpha))
    lambda_t_dec = Decimal(str(sys_weights.beta))
    lambda_p_dec = Decimal(str(sys_weights.gamma))
    eta_bar_dec = Decimal(str(sys_weights.eta))

    attributions = compute_cost_attribution(state, allocation, weights)

    per_hospital: dict[str, Decimal] = {}
    sum_shortage = 0
    sum_tc = Decimal("0")
    sum_sc = Decimal("0")
    sum_fe = Decimal("0")

    for h in state.hospitals:
        attr = attributions[h]
        leftover_i = hospital_leftover_vector(h, allocation)
        f_i = future_exposure(
            h,
            leftover_i,
            future_scenarios,
            cache=exposure_cache,
            use_cache=use_cache,
        )
        f_i_dec = Decimal(str(f_i))

        sum_shortage += attr.shortage_units
        sum_tc += attr.transport_cost
        sum_sc += attr.substitution_cost
        sum_fe += f_i_dec

        per_hospital[h] = (
            lambda_s_dec * Decimal(attr.shortage_units)
            + lambda_t_dec * attr.transport_cost
            + lambda_p_dec * attr.substitution_cost
            + eta_bar_dec * f_i_dec
        )

    shortage_cost = lambda_s_dec * Decimal(sum_shortage)
    transport_cost = lambda_t_dec * sum_tc
    substitution_cost = lambda_p_dec * sum_sc
    future_exposure_cost = eta_bar_dec * sum_fe
    total_cost = shortage_cost + transport_cost + substitution_cost + future_exposure_cost

    component_sum = sum(per_hospital.values(), Decimal("0"))
    if component_sum != total_cost:
        raise ValueError(
            f"Social cost decomposition mismatch: sum_i={component_sum} != total={total_cost}."
        )

    return ScenarioSocialCost(
        shortage_cost=shortage_cost,
        transport_cost=transport_cost,
        substitution_cost=substitution_cost,
        future_exposure_cost=future_exposure_cost,
        total_cost=total_cost,
        per_hospital_components=per_hospital,
    )


def social_cost(
    state: HospitalState,
    scenario_set: ScenarioSet,
    allocations_by_scenario: Mapping[str, Allocation],
    weights: Weights,
    *,
    future_scenarios: ScenarioSet | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> ExpectedSocialCost:
    """Compute S_bar(a) = sum_{omega in Omega} P(omega) * S(a, omega)."""
    expected_ids = {ns.id for ns in scenario_set.scenarios}
    supplied_ids = set(allocations_by_scenario)
    if supplied_ids != expected_ids:
        missing = sorted(expected_ids - supplied_ids)
        extra = sorted(supplied_ids - expected_ids)
        raise ValueError(
            "allocations_by_scenario must match scenario_set IDs exactly "
            f"(missing={missing}, extra={extra})."
        )

    target_future = scenario_set if future_scenarios is None else future_scenarios
    exp_shortage = Decimal("0")
    exp_tc = Decimal("0")
    exp_sc = Decimal("0")
    exp_fe = Decimal("0")
    exp_total = Decimal("0")

    for ns in scenario_set.scenarios:
        prob_dec = Decimal(str(ns.scenario.probability))
        sc_res = scenario_social_cost(
            state=state,
            allocation=allocations_by_scenario[ns.id],
            weights=weights,
            future_scenarios=target_future,
            exposure_cache=exposure_cache,
            use_cache=use_cache,
        )
        exp_shortage += prob_dec * sc_res.shortage_cost
        exp_tc += prob_dec * sc_res.transport_cost
        exp_sc += prob_dec * sc_res.substitution_cost
        exp_fe += prob_dec * sc_res.future_exposure_cost
        exp_total += prob_dec * sc_res.total_cost

    return ExpectedSocialCost(
        expected_shortage_cost=exp_shortage,
        expected_transport_cost=exp_tc,
        expected_substitution_cost=exp_sc,
        expected_future_exposure_cost=exp_fe,
        total_expected_cost=exp_total,
    )


def evaluate_social_costs_and_benchmarks(
    state: HospitalState,
    scenario_set: ScenarioSet,
    weights: Weights,
    *,
    m1_evaluation: GameEvaluation | None = None,
    levels: Sequence[Decimal | int | float] = STRATEGY_LEVELS,
    future_scenarios: ScenarioSet | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> SocialCostProfileEvaluation:
    """Evaluate S_bar(a) across all profiles under M1 and identify M3-pool and M3-opt."""
    evaluation = (
        m1_evaluation
        if m1_evaluation is not None
        else evaluate_strategic_game(
            state=state,
            scenario_set=scenario_set,
            rule=OpenAccess(),
            weights=weights,
            levels=levels,
            future_scenarios=future_scenarios,
            exposure_cache=exposure_cache,
            use_cache=use_cache,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )
    )
    if evaluation.payoff_table.players != state.hospitals:
        raise ValueError("m1_evaluation players do not match state.hospitals.")

    costs_by_profile: dict[StrategyTuple, ExpectedSocialCost] = {}
    opt_profile: StrategyTuple | None = None
    opt_cost: Decimal | None = None

    for profile in evaluation.payoff_table.profiles():
        sc = social_cost(
            state=state,
            scenario_set=scenario_set,
            allocations_by_scenario=evaluation.allocations[profile],
            weights=weights,
            future_scenarios=future_scenarios,
            exposure_cache=exposure_cache,
            use_cache=use_cache,
        )
        costs_by_profile[profile] = sc
        if opt_cost is None or sc.total_expected_cost < opt_cost:
            opt_profile = profile
            opt_cost = sc.total_expected_cost

    assert opt_profile is not None and opt_cost is not None
    pool_profile = tuple(Decimal("1") for _ in state.hospitals)
    if pool_profile not in costs_by_profile:
        raise ValueError(
            f"M3-pool profile {pool_profile!r} is missing from evaluated strategy space."
        )
    pool_cost = costs_by_profile[pool_profile].total_expected_cost
    if opt_cost > pool_cost:
        raise AssertionError(f"M3-opt cost ({opt_cost}) cannot exceed M3-pool cost ({pool_cost}).")

    return SocialCostProfileEvaluation(
        social_costs=costs_by_profile,
        m3_pool_profile=pool_profile,
        m3_pool_cost=pool_cost,
        m3_opt_profile=opt_profile,
        m3_opt_cost=opt_cost,
    )
