"""Efficiency metrics (PoA, PoS, zero-denominator & regret fallbacks) and core metrics."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from typing import Literal

from vitallink_core.config import BLOOD_GROUPS
from vitallink_core.evaluation.social_cost import (
    ExpectedSocialCost,
    evaluate_social_costs_and_benchmarks,
    social_cost,
)
from vitallink_core.game_theory.equilibrium import (
    Equilibrium,
    GameEvaluation,
    RegretResult,
    analyze_equilibria,
    evaluate_strategic_game,
)
from vitallink_core.game_theory.future_exposure import FutureExposureCache, future_exposure
from vitallink_core.game_theory.strategies import STRATEGY_LEVELS, StrategyTuple, profile_to_dict
from vitallink_core.game_theory.utility import hospital_leftover_vector
from vitallink_core.mechanisms.access_rules import AccessRule, NoSharingAccess, OpenAccess
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import ScenarioSet
from vitallink_core.types import Allocation, HospitalState, Weights

MetricKind = Literal[
    "ratio",
    "absolute_gap",
    "epsilon_fallback_ratio",
    "epsilon_fallback_absolute_gap",
]


@dataclass(frozen=True)
class EfficiencyGapResult:
    """PoA and PoS over pure Nash equilibria, or explicit epsilon-regret fallback."""

    has_pure_equilibrium: bool
    metric_kind: MetricKind
    social_optimum_profile: StrategyTuple
    social_optimum_cost: Decimal
    worst_equilibrium_profile: StrategyTuple | None = None
    worst_equilibrium_cost: Decimal | None = None
    best_equilibrium_profile: StrategyTuple | None = None
    best_equilibrium_cost: Decimal | None = None
    poa: Decimal | None = None
    pos: Decimal | None = None
    poa_gap: Decimal | None = None
    pos_gap: Decimal | None = None
    epsilon_fallback: RegretResult | None = None
    fallback_social_cost: Decimal | None = None
    fallback_ratio: Decimal | None = None
    fallback_gap: Decimal | None = None


@dataclass(frozen=True)
class ProfileMetrics:
    """Expected core metrics from PROJECT_OVERVIEW.md §9 for a fixed profile and mechanism."""

    total_demand: Decimal
    unmet_demand: Decimal
    demand_fulfillment_rate: Decimal
    transport_cost: Decimal
    substitution_cost: Decimal
    retained_inventory: Decimal
    future_exposure: Decimal
    social_cost: Decimal


@dataclass(frozen=True)
class MechanismEvaluationSummary:
    """Complete Phase 4 evaluation summary for an access mechanism alongside M0/M3 benchmarks."""

    mechanism: str
    equilibrium_count: int
    strict_equilibrium_count: int
    weak_equilibrium_count: int
    equilibria: tuple[Equilibrium, ...]
    efficiency: EfficiencyGapResult
    m3_pool_profile: StrategyTuple
    m3_pool_cost: Decimal
    m3_opt_profile: StrategyTuple
    m3_opt_cost: Decimal
    headline_profile: StrategyTuple
    headline_metrics: ProfileMetrics
    m0_metrics: ProfileMetrics
    m3_pool_metrics: ProfileMetrics
    m3_opt_metrics: ProfileMetrics
    cooperation_efficiency: Decimal | None


def _build_efficiency_gap_result(
    equilibria: Sequence[Equilibrium],
    social_optimum_profile: StrategyTuple,
    opt_cost: Decimal,
    cost_lookup: Mapping[StrategyTuple, Decimal],
    epsilon_fallback: RegretResult | None,
) -> EfficiencyGapResult:
    """Shared PoA/PoS/absolute-gap/epsilon-fallback builder."""
    if not equilibria:
        if epsilon_fallback is None:
            raise ValueError(
                "epsilon_fallback (from min_regret_profile) is required when equilibria is empty."
            )
        fb_cost = cost_lookup[epsilon_fallback.profile]
        fb_gap = fb_cost - opt_cost
        if opt_cost > Decimal("0"):
            return EfficiencyGapResult(
                has_pure_equilibrium=False,
                metric_kind="epsilon_fallback_ratio",
                social_optimum_profile=social_optimum_profile,
                social_optimum_cost=opt_cost,
                epsilon_fallback=epsilon_fallback,
                fallback_social_cost=fb_cost,
                fallback_ratio=fb_cost / opt_cost,
                fallback_gap=fb_gap,
            )
        return EfficiencyGapResult(
            has_pure_equilibrium=False,
            metric_kind="epsilon_fallback_absolute_gap",
            social_optimum_profile=social_optimum_profile,
            social_optimum_cost=opt_cost,
            epsilon_fallback=epsilon_fallback,
            fallback_social_cost=fb_cost,
            fallback_ratio=None,
            fallback_gap=fb_gap,
        )

    eq_costs = [(eq.profile, cost_lookup[eq.profile]) for eq in equilibria]
    worst_prof, worst_cost = max(eq_costs, key=lambda item: item[1])
    best_prof, best_cost = min(eq_costs, key=lambda item: item[1])
    poa_gap = worst_cost - opt_cost
    pos_gap = best_cost - opt_cost

    if opt_cost > Decimal("0"):
        poa = worst_cost / opt_cost
        pos = best_cost / opt_cost
        assert poa >= pos >= Decimal("1")
        return EfficiencyGapResult(
            has_pure_equilibrium=True,
            metric_kind="ratio",
            social_optimum_profile=social_optimum_profile,
            social_optimum_cost=opt_cost,
            worst_equilibrium_profile=worst_prof,
            worst_equilibrium_cost=worst_cost,
            best_equilibrium_profile=best_prof,
            best_equilibrium_cost=best_cost,
            poa=poa,
            pos=pos,
            poa_gap=poa_gap,
            pos_gap=pos_gap,
        )

    return EfficiencyGapResult(
        has_pure_equilibrium=True,
        metric_kind="absolute_gap",
        social_optimum_profile=social_optimum_profile,
        social_optimum_cost=opt_cost,
        worst_equilibrium_profile=worst_prof,
        worst_equilibrium_cost=worst_cost,
        best_equilibrium_profile=best_prof,
        best_equilibrium_cost=best_cost,
        poa=None,
        pos=None,
        poa_gap=poa_gap,
        pos_gap=pos_gap,
    )


def price_of_anarchy_and_stability(
    equilibria: Sequence[Equilibrium],
    social_costs: Mapping[StrategyTuple, Decimal | ExpectedSocialCost],
    social_optimum_profile: StrategyTuple,
    *,
    epsilon_fallback: RegretResult | None = None,
) -> EfficiencyGapResult:
    """Compute PoA and PoS (or absolute gaps at zero optimum, or epsilon fallback if no NE)."""
    if social_optimum_profile not in social_costs:
        raise ValueError(
            f"social_optimum_profile {social_optimum_profile!r} not present in social_costs."
        )

    cost_lookup: dict[StrategyTuple, Decimal] = {}
    for prof, val in social_costs.items():
        cost = val.total_expected_cost if isinstance(val, ExpectedSocialCost) else val
        if cost < Decimal("0"):
            raise ValueError(f"Social cost at {prof!r} cannot be negative ({cost}).")
        cost_lookup[prof] = cost

    opt_cost = cost_lookup[social_optimum_profile]
    for prof, c in cost_lookup.items():
        if opt_cost > c:
            raise ValueError(
                f"social_optimum_profile {social_optimum_profile!r} (cost={opt_cost}) "
                f"is not minimum; profile {prof!r} has cost={c}."
            )

    return _build_efficiency_gap_result(
        equilibria=equilibria,
        social_optimum_profile=social_optimum_profile,
        opt_cost=opt_cost,
        cost_lookup=cost_lookup,
        epsilon_fallback=epsilon_fallback,
    )


def cooperation_efficiency(
    unmet_no_sharing: Decimal,
    unmet_mechanism: Decimal,
    unmet_pool: Decimal,
) -> Decimal | None:
    """Compute (UD_M0 - UD_k) / (UD_M0 - UD_pool), returning None when denominator <= 0."""
    denom = unmet_no_sharing - unmet_pool
    if denom <= Decimal("0"):
        return None
    return (unmet_no_sharing - unmet_mechanism) / denom


def compute_profile_metrics(
    state: HospitalState,
    scenario_set: ScenarioSet,
    allocations_by_scenario: Mapping[str, Allocation],
    weights: Weights,
    *,
    future_scenarios: ScenarioSet | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> ProfileMetrics:
    """Compute expected §9 metrics for a single profile's cleared allocations."""
    target_future = scenario_set if future_scenarios is None else future_scenarios
    sc_exp = social_cost(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=allocations_by_scenario,
        weights=weights,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
    )

    exp_demand = Decimal("0")
    exp_unmet = Decimal("0")
    exp_tc = Decimal("0")
    exp_sc = Decimal("0")
    exp_retained = Decimal("0")
    exp_fe = Decimal("0")

    for ns in scenario_set.scenarios:
        prob = Decimal(str(ns.scenario.probability))
        alloc = allocations_by_scenario[ns.id]

        scen_demand = sum(ns.scenario.demand.values())
        scen_unmet = sum(alloc.unmet.values())
        scen_tc = Decimal(alloc.transport_cost) / Decimal(alloc.cost_scale)
        scen_sc = Decimal(alloc.substitution_cost) / Decimal(alloc.cost_scale)
        # PROJECT_OVERVIEW.md §9: Inventory retained = sum_{i,g} L_{ig} (before replenishment).
        scen_retained = sum(
            alloc.leftover.get((h, g), 0) - state.replenishment.get((h, g), 0)
            for h in state.hospitals
            for g in BLOOD_GROUPS
        )
        scen_fe = sum(
            (
                Decimal(
                    str(
                        future_exposure(
                            h,
                            hospital_leftover_vector(h, alloc),
                            target_future,
                            cache=exposure_cache,
                            use_cache=use_cache,
                        )
                    )
                )
                for h in state.hospitals
            ),
            Decimal("0"),
        )

        exp_demand += prob * Decimal(scen_demand)
        exp_unmet += prob * Decimal(scen_unmet)
        exp_tc += prob * scen_tc
        exp_sc += prob * scen_sc
        exp_retained += prob * Decimal(scen_retained)
        exp_fe += prob * scen_fe

    dfr = (
        Decimal("100")
        if exp_demand == Decimal("0")
        else Decimal("100") * (exp_demand - exp_unmet) / exp_demand
    )

    return ProfileMetrics(
        total_demand=exp_demand,
        unmet_demand=exp_unmet,
        demand_fulfillment_rate=dfr,
        transport_cost=exp_tc,
        substitution_cost=exp_sc,
        retained_inventory=exp_retained,
        future_exposure=exp_fe,
        social_cost=sc_exp.total_expected_cost,
    )


def evaluate_mechanism(
    state: HospitalState,
    scenario_set: ScenarioSet,
    rule: AccessRule,
    weights: Weights,
    *,
    levels: Sequence[Decimal | int | float] = STRATEGY_LEVELS,
    future_scenarios: ScenarioSet | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
    cost_scale: int = 1,
    weight_scale: int = 1,
    tol: Decimal = Decimal("0"),
) -> MechanismEvaluationSummary:
    """Run full Phase 4 equilibrium, social-cost, PoA/PoS, and §9 benchmark evaluation."""
    target_future = scenario_set if future_scenarios is None else future_scenarios

    m1_eval: GameEvaluation = evaluate_strategic_game(
        state=state,
        scenario_set=scenario_set,
        rule=OpenAccess(),
        weights=weights,
        levels=levels,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    )
    benchmarks = evaluate_social_costs_and_benchmarks(
        state=state,
        scenario_set=scenario_set,
        weights=weights,
        m1_evaluation=m1_eval,
        levels=levels,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    )

    if rule.name == "M1":
        mech_eval = m1_eval
        mech_social_costs = benchmarks.social_costs
    else:
        mech_eval = evaluate_strategic_game(
            state=state,
            scenario_set=scenario_set,
            rule=rule,
            weights=weights,
            levels=levels,
            future_scenarios=target_future,
            exposure_cache=exposure_cache,
            use_cache=use_cache,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )
        mech_social_costs = {
            prof: social_cost(
                state=state,
                scenario_set=scenario_set,
                allocations_by_scenario=mech_eval.allocations[prof],
                weights=weights,
                future_scenarios=target_future,
                exposure_cache=exposure_cache,
                use_cache=use_cache,
            )
            for prof in mech_eval.payoff_table.profiles()
        }

    eq_analysis = analyze_equilibria(mech_eval.payoff_table, tol=tol)
    combined_costs = dict(mech_social_costs)
    combined_costs[benchmarks.m3_opt_profile] = benchmarks.social_costs[benchmarks.m3_opt_profile]

    efficiency = _build_efficiency_gap_result(
        equilibria=eq_analysis.equilibria,
        social_optimum_profile=benchmarks.m3_opt_profile,
        opt_cost=benchmarks.m3_opt_cost,
        cost_lookup={p: sc.total_expected_cost for p, sc in mech_social_costs.items()},
        epsilon_fallback=eq_analysis.epsilon_fallback,
    )

    if eq_analysis.equilibria:
        # Headline strategic profile: worst equilibrium (consistent with PoA).
        assert efficiency.worst_equilibrium_profile is not None
        headline_profile = efficiency.worst_equilibrium_profile
    else:
        assert eq_analysis.epsilon_fallback is not None
        headline_profile = eq_analysis.epsilon_fallback.profile

    headline_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=mech_eval.allocations[headline_profile],
        weights=weights,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
    )

    zero_profile = tuple(Decimal("0") for _ in state.hospitals)
    zero_dict = profile_to_dict(state.hospitals, zero_profile)
    m0_allocs = {
        ns.id: clear(
            state=state,
            scenario=ns.scenario,
            a=zero_dict,
            rule=NoSharingAccess(),
            weights=weights,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )
        for ns in scenario_set.scenarios
    }
    m0_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=m0_allocs,
        weights=weights,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
    )
    m3_pool_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=m1_eval.allocations[benchmarks.m3_pool_profile],
        weights=weights,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
    )
    m3_opt_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=m1_eval.allocations[benchmarks.m3_opt_profile],
        weights=weights,
        future_scenarios=target_future,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
    )

    strict_count = sum(1 for eq in eq_analysis.equilibria if eq.strict)
    weak_count = len(eq_analysis.equilibria) - strict_count

    return MechanismEvaluationSummary(
        mechanism=rule.name,
        equilibrium_count=len(eq_analysis.equilibria),
        strict_equilibrium_count=strict_count,
        weak_equilibrium_count=weak_count,
        equilibria=eq_analysis.equilibria,
        efficiency=efficiency,
        m3_pool_profile=benchmarks.m3_pool_profile,
        m3_pool_cost=benchmarks.m3_pool_cost,
        m3_opt_profile=benchmarks.m3_opt_profile,
        m3_opt_cost=benchmarks.m3_opt_cost,
        headline_profile=headline_profile,
        headline_metrics=headline_metrics,
        m0_metrics=m0_metrics,
        m3_pool_metrics=m3_pool_metrics,
        m3_opt_metrics=m3_opt_metrics,
        cooperation_efficiency=cooperation_efficiency(
            m0_metrics.unmet_demand,
            headline_metrics.unmet_demand,
            m3_pool_metrics.unmet_demand,
        ),
    )
