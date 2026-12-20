"""Top-level, picklable worker adapters calling ``vitallink_core`` without local math."""

from __future__ import annotations

import json
import os
from collections.abc import Sequence
from decimal import Decimal
from functools import lru_cache
from importlib import metadata
from pathlib import Path
from typing import Literal, cast

import numpy as np

import vitallink_core
from app.schemas import (
    BLOOD_GROUPS,
    AlternativePayoffRecord,
    ClearRequest,
    ClearResponse,
    CompatDerivationRecord,
    CompatResponse,
    CompatTheoremRecord,
    DemandScenarioConfig,
    DemoPreset,
    DominanceAlternativeStatusRecord,
    DominanceCounterexampleRecord,
    EfficiencyGapRecord,
    EquilibriumRecord,
    ExperimentDetailResponse,
    ExperimentListResponse,
    ExperimentSummaryRecord,
    GameSolveRequest,
    GameSolveResponse,
    GeneratedScenarioRecord,
    GrimTriggerThresholdRecord,
    HospitalClearAttributionRecord,
    HospitalConfig,
    HospitalGroupQty,
    HospitalRepeatedGameRecord,
    HospitalValidityChecksRecord,
    LocalSubRecord,
    PlayerDeviationsRecord,
    PresetsResponse,
    ProfileDeviationAlternativeRecord,
    ProfileMetricsRecord,
    ProfilePayoffRecord,
    ProfilePlayerBestResponseRecord,
    PublishedBundle,
    PunishmentProfileRecord,
    RegretRecord,
    RepeatedRequest,
    RepeatedResponse,
    RunManifest,
    ScenarioGenerateRequest,
    ScenarioGenerateResponse,
    SecurityPayoffRecord,
    TransferRecord,
    WeakDominanceRecord,
    WeightsConfig,
)
from vitallink_core.config import BloodGroup, load_config
from vitallink_core.evaluation.metrics import (
    MechanismEvaluationSummary,
    ProfileMetrics,
    _build_efficiency_gap_result,
    compute_profile_metrics,
    cooperation_efficiency,
)
from vitallink_core.evaluation.social_cost import (
    ExpectedSocialCost,
    SocialCostProfileEvaluation,
    evaluate_social_costs_and_benchmarks,
    social_cost,
)
from vitallink_core.game_theory.equilibrium import (
    EquilibriumAnalysis,
    GameEvaluation,
    PayoffTable,
    RegretResult,
    analyze_equilibria,
    check_weak_dominance,
    evaluate_profile_best_responses,
    evaluate_strategic_game,
)
from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.game_theory.repeated_game import RepeatedGameReport, repeated_game_report
from vitallink_core.game_theory.strategies import (
    StrategyTuple,
    normalize_strategy_subset,
    profile_to_dict,
)
from vitallink_core.game_theory.utility import HospitalWeights, compute_cost_attribution
from vitallink_core.logic.compatibility import (
    Antigen,
    antigens,
    compat_matrix,
    derivation,
    substitution_penalty,
)
from vitallink_core.mechanisms.access_rules import NoSharingAccess, OpenAccess, get_access_rule
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.demand import sample_poisson_demand
from vitallink_core.simulation.experiments import (
    build_run_paths,
    load_manifest,
    run_e1_compatibility,
    validate_run_id,
)
from vitallink_core.simulation.scenarios import (
    NamedScenario,
    ScenarioSet,
    build_standard_scenario_set,
)
from vitallink_core.types import HospitalState, Scenario, Weights

_REPO_ROOT = Path(__file__).resolve().parents[2]
_ANTIGEN_ORDER: dict[Antigen, int] = {"A": 0, "B": 1, "RhD": 2}
_THEOREM_DESCRIPTIONS: dict[
    Literal["T1", "T2", "T3", "T4", "T5", "T6", "T7"],
    tuple[str, str],
] = {
    "T1": ("Reflexive", "Every blood group can donate to itself: Ant(g) <= Ant(g)."),
    "T2": ("Transitive", "Compat(g, h) and Compat(h, r) implies Compat(g, r)."),
    "T3": ("Antisymmetric", "Mutual compatibility implies identical blood group g = r."),
    "T4": ("Universal donor", "O- (empty antigen set) is compatible with every group."),
    "T5": ("Universal recipient", "AB+ ({A, B, RhD}) can receive from every group."),
    "T6": (
        "Rh monotonicity",
        "Rh+ donors never supply Rh- recipients because RhD in Ant(g) requires RhD in Ant(r).",
    ),
    "T7": (
        "Exact cardinality",
        "The derived ABO/Rh compatibility relation contains exactly 27 true pairs.",
    ),
}


def get_core_version() -> str:
    """Resolve the active ``vitallink-core`` version from installed package metadata."""
    try:
        return metadata.version("vitallink-core")
    except metadata.PackageNotFoundError:
        return str(getattr(vitallink_core, "__version__", "unknown"))


def resolve_results_dir(override: Path | None = None) -> Path:
    """Resolve the experiment results root from override, env var, or repo default."""
    if override is not None:
        return override
    env_dir = os.environ.get("VITALLINK_RESULTS_DIR")
    if env_dir:
        return Path(env_dir)
    return _REPO_ROOT / "experiments" / "results"


def _ordered_antigens(values: frozenset[Antigen]) -> list[Antigen]:
    return sorted(values, key=_ANTIGEN_ORDER.__getitem__)


def _to_hospital_state(
    hospitals: list[HospitalConfig],
    transport_costs: dict[str, dict[str, float]],
) -> HospitalState:
    hospital_ids = tuple(h.id for h in hospitals)
    inventory = {(h.id, g): qty for h in hospitals for g, qty in h.inventory.items()}
    reserve = {(h.id, g): qty for h in hospitals for g, qty in h.reserve.items()}
    replenishment = {(h.id, g): qty for h in hospitals for g, qty in h.replenishment.items()}
    tc = {(o, d): c for o, row in transport_costs.items() for d, c in row.items()}
    return HospitalState(
        hospitals=hospital_ids,
        inventory=inventory,
        reserve=reserve,
        transport_cost=tc,
        replenishment=replenishment,
    )


def _to_weights(weights: WeightsConfig) -> Weights:
    return Weights(
        lambda_t=weights.lambda_t,
        lambda_p=weights.lambda_p,
        lambda_s=weights.lambda_s,
        eta_bar=weights.eta_bar,
        kappa=weights.kappa,
        theta=weights.theta,
    )


def _to_hospital_weights(
    hospitals: list[HospitalConfig],
    sys_weights: WeightsConfig,
) -> dict[str, HospitalWeights] | None:
    has_override = any(
        any(
            v is not None for v in (h.weights.alpha, h.weights.beta, h.weights.gamma, h.weights.eta)
        )
        for h in hospitals
    )
    if not has_override:
        return None
    return {
        h.id: HospitalWeights(
            alpha=float(sys_weights.lambda_s if h.weights.alpha is None else h.weights.alpha),
            beta=float(sys_weights.lambda_t if h.weights.beta is None else h.weights.beta),
            gamma=float(sys_weights.lambda_p if h.weights.gamma is None else h.weights.gamma),
            eta=float(sys_weights.eta_bar if h.weights.eta is None else h.weights.eta),
        )
        for h in hospitals
    }


def _to_scenario(item: DemandScenarioConfig) -> Scenario:
    demand = {(h, g): qty for h, gmap in item.demand.items() for g, qty in gmap.items()}
    return Scenario(demand=demand, probability=float(item.probability))


def _to_scenario_set(items: Sequence[DemandScenarioConfig]) -> ScenarioSet:
    named = tuple(
        NamedScenario(
            id=item.id,
            scenario=_to_scenario(item),
            kind="custom",
            description=item.name or item.id,
        )
        for item in items
    )
    return ScenarioSet(scenarios=named)


def _format_profile_key(profile: StrategyTuple) -> str:
    return ",".join(str(Decimal(str(float(v))).normalize()) for v in profile)


def _profile_to_floats(profile: StrategyTuple) -> list[float]:
    return [float(v) for v in profile]


def _profile_to_payoffs_dict(
    players: tuple[str, ...],
    values: tuple[Decimal, ...],
) -> dict[str, float]:
    return {p: float(v) for p, v in zip(players, values, strict=True)}


def _to_regret_record(players: tuple[str, ...], reg: RegretResult) -> RegretRecord:
    return RegretRecord(
        profile=_profile_to_floats(reg.profile),
        profile_key=_format_profile_key(reg.profile),
        max_regret=float(reg.max_regret),
        player_regrets={p: float(r) for p, r in zip(players, reg.player_regrets, strict=True)},
        is_pure_nash=reg.is_pure_nash,
        is_epsilon_fallback=reg.is_epsilon_fallback,
    )


def _to_profile_metrics_record(pm: ProfileMetrics) -> ProfileMetricsRecord:
    return ProfileMetricsRecord(
        total_demand=float(pm.total_demand),
        unmet_demand=float(pm.unmet_demand),
        demand_fulfillment_rate=float(pm.demand_fulfillment_rate),
        transport_cost=float(pm.transport_cost),
        substitution_cost=float(pm.substitution_cost),
        retained_inventory=float(pm.retained_inventory),
        future_exposure=float(pm.future_exposure),
        social_cost=float(pm.social_cost),
    )


def compat_worker() -> CompatResponse:
    """Build the ABO/Rh compatibility matrix, derivation traces, and E1 theorem statuses."""
    e1 = run_e1_compatibility()
    matrix = compat_matrix()
    antigen_map = {group: _ordered_antigens(antigens(group)) for group in BLOOD_GROUPS}
    derivations: list[CompatDerivationRecord] = []
    for donor in BLOOD_GROUPS:
        for recipient in BLOOD_GROUPS:
            trace = derivation(donor, recipient)
            penalty = substitution_penalty(donor, recipient, 1)
            derivations.append(
                CompatDerivationRecord(
                    donor=donor,
                    recipient=recipient,
                    donor_antigens=_ordered_antigens(trace.donor_antigens),
                    recipient_antigens=_ordered_antigens(trace.recipient_antigens),
                    missing_antigens=_ordered_antigens(trace.missing_antigens),
                    compatible=trace.compatible,
                    penalty_kappa_1=None if penalty is None else int(penalty),
                )
            )
    theorem_ids: tuple[Literal["T1", "T2", "T3", "T4", "T5", "T6", "T7"], ...] = (
        "T1",
        "T2",
        "T3",
        "T4",
        "T5",
        "T6",
        "T7",
    )
    theorems: list[CompatTheoremRecord] = []
    for key in theorem_ids:
        name, statement = _THEOREM_DESCRIPTIONS[key]
        theorems.append(
            CompatTheoremRecord(
                id=key,
                name=name,
                verified=bool(e1.theorems_verified[key]),
                statement=statement,
            )
        )
    return CompatResponse(
        core_version=get_core_version(),
        antigens=antigen_map,
        matrix=matrix,
        derivations=derivations,
        true_pair_count=e1.true_pair_count,
        theorems=theorems,
    )


@lru_cache(maxsize=1)
def _load_presets_tuple() -> tuple[DemoPreset, ...]:
    worked_path = _REPO_ROOT / "core" / "tests" / "golden" / "worked_example.json"
    worked = json.loads(worked_path.read_text(encoding="utf-8"))
    baseline_cfg = load_config(_REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml")

    worked_inputs = worked["inputs"]
    worked_hospitals = [
        HospitalConfig(
            id=hid,
            name=f"Hospital {hid}",
            inventory=dict(worked_inputs["inventory"][hid]),
            reserve=dict(worked_inputs["reserve"][hid]),
        )
        for hid in worked["hospitals"]
    ]
    worked_preset = DemoPreset(
        id="worked_example",
        name="Three-Hospital Worked Example (O+)",
        description=(
            "Phase 0 / §11 golden mechanics scenario: toggle A sharing between 0, 0.5, and 1 "
            "under M1 to see unmet demand at B drop from 15 to 9 to 3."
        ),
        request=ClearRequest(
            hospitals=worked_hospitals,
            weights=baseline_cfg.weights,
            transport_costs={},
            scenario=DemandScenarioConfig(
                id="worked_o_plus",
                name="Worked Example O+ Demand",
                probability=1.0,
                demand={hid: dict(worked_inputs["demand"][hid]) for hid in worked["hospitals"]},
            ),
            mechanism="M1",
            profile={"A": 0.5, "B": 0.0, "C": 0.0},
        ),
    )

    scenarios_by_id = {s.id: s for s in baseline_cfg.scenarios}
    normal_scenario = scenarios_by_id["normal"]
    surge_h2_scenario = scenarios_by_id["surge_h2"]

    baseline_normal = DemoPreset(
        id="baseline_normal",
        name="Baseline Network — Normal Demand",
        description=(
            "Baseline three-hospital network under normal demand under M1 at retain (0,0,0)."
        ),
        request=ClearRequest(
            hospitals=baseline_cfg.hospitals,
            weights=baseline_cfg.weights,
            transport_costs=baseline_cfg.transport_costs,
            scenario=normal_scenario,
            mechanism="M1",
            profile={h.id: 0.0 for h in baseline_cfg.hospitals},
        ),
    )

    baseline_surge = DemoPreset(
        id="baseline_surge_h2",
        name="Baseline Network — Northside Surge",
        description=(
            "Baseline three-hospital network under Northside General demand surge "
            "with H1 full sharing."
        ),
        request=ClearRequest(
            hospitals=baseline_cfg.hospitals,
            weights=baseline_cfg.weights,
            transport_costs=baseline_cfg.transport_costs,
            scenario=surge_h2_scenario,
            mechanism="M1",
            profile={"H1": 1.0, "H2": 0.0, "H3": 0.0},
        ),
    )

    return (worked_preset, baseline_normal, baseline_surge)


def presets_worker() -> PresetsResponse:
    """Return independent deep copies of the three synthetic presets for the interactive Lab."""
    return PresetsResponse(
        core_version=get_core_version(),
        presets=[preset.model_copy(deep=True) for preset in _load_presets_tuple()],
    )


def clear_worker(request: ClearRequest) -> ClearResponse:
    """Execute core local-first and min-cost flow clearing for one scenario."""
    state = _to_hospital_state(request.hospitals, request.transport_costs)
    scenario = _to_scenario(request.scenario)
    weights = _to_weights(request.weights)
    rule = get_access_rule(request.mechanism)

    alloc = clear(state=state, scenario=scenario, a=request.profile, rule=rule, weights=weights)
    attributions = compute_cost_attribution(state=state, allocation=alloc, weights=weights)

    def _hg_records(mapping: object) -> list[HospitalGroupQty]:
        assert isinstance(mapping, dict) or hasattr(mapping, "items")
        typed_map = cast(dict[tuple[str, str], int], mapping)
        records: list[HospitalGroupQty] = []
        for h in state.hospitals:
            for g in BLOOD_GROUPS:
                qty = typed_map.get((h, g), 0)
                if qty > 0:
                    records.append(HospitalGroupQty(hospital=h, blood_group=g, units=qty))
        return records

    local_subs: list[LocalSubRecord] = []
    for h in state.hospitals:
        for dg in BLOOD_GROUPS:
            for rg in BLOOD_GROUPS:
                qty = alloc.local_subs.get((h, dg, rg), 0)
                if qty > 0:
                    local_subs.append(
                        LocalSubRecord(
                            hospital=h,
                            donor_group=dg,
                            recipient_group=rg,
                            units=qty,
                        )
                    )

    transfers: list[TransferRecord] = []
    for fh in state.hospitals:
        for th in state.hospitals:
            for dg in BLOOD_GROUPS:
                for rg in BLOOD_GROUPS:
                    qty = alloc.transfers.get((fh, th, dg, rg), 0)
                    if qty > 0:
                        transfers.append(
                            TransferRecord(
                                from_hospital=fh,
                                to_hospital=th,
                                donor_group=dg,
                                recipient_group=rg,
                                units=qty,
                            )
                        )

    hospital_attr_records = [
        HospitalClearAttributionRecord(
            hospital=h,
            shortage_units=attributions[h].shortage_units,
            transport_cost=float(attributions[h].transport_cost),
            substitution_cost=float(attributions[h].substitution_cost),
        )
        for h in state.hospitals
    ]

    return ClearResponse(
        core_version=get_core_version(),
        mechanism=request.mechanism,
        scenario_id=request.scenario.id,
        profile=dict(request.profile),
        local_first=_hg_records(alloc.local_first),
        local_subs=local_subs,
        transfers=transfers,
        unmet=_hg_records(alloc.unmet),
        leftover=_hg_records(alloc.leftover),
        export_caps=_hg_records(alloc.export_caps),
        inflow_caps=_hg_records(alloc.inflow_caps),
        total_unmet=sum(alloc.unmet.values()),
        transport_cost=alloc.transport_cost,
        substitution_cost=alloc.substitution_cost,
        objective=alloc.objective,
        lambda_s_used=alloc.lambda_s_used,
        cost_scale=alloc.cost_scale,
        weight_scale=alloc.weight_scale,
        hospital_attributions=hospital_attr_records,
    )


def _solve_strategic_core(
    request: GameSolveRequest,
) -> tuple[
    HospitalState,
    ScenarioSet,
    Weights,
    GameEvaluation,
    SocialCostProfileEvaluation,
    dict[StrategyTuple, ExpectedSocialCost],
    EquilibriumAnalysis,
    MechanismEvaluationSummary,
]:
    state = _to_hospital_state(request.hospitals, request.transport_costs)
    scenario_set = _to_scenario_set(request.scenarios)
    weights = _to_weights(request.weights)
    h_weights = _to_hospital_weights(request.hospitals, request.weights)
    rule = get_access_rule(request.mechanism)
    levels = normalize_strategy_subset(request.sharing_levels)
    cache = FutureExposureCache()

    mech_eval = evaluate_strategic_game(
        state=state,
        scenario_set=scenario_set,
        rule=rule,
        weights=weights,
        levels=levels,
        future_scenarios=scenario_set,
        hospital_weights=h_weights,
        exposure_cache=cache,
    )

    m1_eval = (
        mech_eval
        if request.mechanism == "M1" and h_weights is None
        else evaluate_strategic_game(
            state=state,
            scenario_set=scenario_set,
            rule=OpenAccess(),
            weights=weights,
            levels=levels,
            future_scenarios=scenario_set,
            exposure_cache=cache,
        )
    )
    benchmarks = evaluate_social_costs_and_benchmarks(
        state=state,
        scenario_set=scenario_set,
        weights=weights,
        m1_evaluation=m1_eval,
        levels=levels,
        future_scenarios=scenario_set,
        exposure_cache=cache,
    )

    if request.mechanism == "M1":
        mech_social_costs = dict(benchmarks.social_costs)
    else:
        mech_social_costs = {
            prof: social_cost(
                state=state,
                scenario_set=scenario_set,
                allocations_by_scenario=mech_eval.allocations[prof],
                weights=weights,
                future_scenarios=scenario_set,
                exposure_cache=cache,
            )
            for prof in mech_eval.payoff_table.profiles()
        }

    tol_dec = Decimal(str(request.tol))
    eq_analysis = analyze_equilibria(mech_eval.payoff_table, tol=tol_dec)

    # Match core evaluate_mechanism() semantics directly so valid M2 profiles whose
    # social cost differs from M1's optimum still evaluate PoA/PoS consistently.
    efficiency = _build_efficiency_gap_result(
        equilibria=eq_analysis.equilibria,
        social_optimum_profile=benchmarks.m3_opt_profile,
        opt_cost=benchmarks.m3_opt_cost,
        cost_lookup={p: sc.total_expected_cost for p, sc in mech_social_costs.items()},
        epsilon_fallback=eq_analysis.epsilon_fallback,
    )

    if eq_analysis.equilibria:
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
        future_scenarios=scenario_set,
        exposure_cache=cache,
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
        )
        for ns in scenario_set.scenarios
    }
    m0_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=m0_allocs,
        weights=weights,
        future_scenarios=scenario_set,
        exposure_cache=cache,
    )
    m3_pool_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=m1_eval.allocations[benchmarks.m3_pool_profile],
        weights=weights,
        future_scenarios=scenario_set,
        exposure_cache=cache,
    )
    m3_opt_metrics = compute_profile_metrics(
        state=state,
        scenario_set=scenario_set,
        allocations_by_scenario=m1_eval.allocations[benchmarks.m3_opt_profile],
        weights=weights,
        future_scenarios=scenario_set,
        exposure_cache=cache,
    )

    strict_count = sum(1 for eq in eq_analysis.equilibria if eq.strict)
    weak_count = len(eq_analysis.equilibria) - strict_count
    summary = MechanismEvaluationSummary(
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
    return (
        state,
        scenario_set,
        weights,
        mech_eval,
        benchmarks,
        mech_social_costs,
        eq_analysis,
        summary,
    )


def game_solve_worker(request: GameSolveRequest) -> GameSolveResponse:
    """Solve a finite strategic game via core equilibrium, social cost, and PoA/PoS engines."""
    (
        state,
        _scenario_set,
        _weights,
        mech_eval,
        _benchmarks,
        mech_social_costs,
        eq_analysis,
        summary,
    ) = _solve_strategic_core(request)

    players = mech_eval.payoff_table.players
    tol_dec = Decimal(str(request.tol))
    profile_best_responses = evaluate_profile_best_responses(
        mech_eval.payoff_table,
        tol=tol_dec,
    )
    payoff_records = [
        ProfilePayoffRecord(
            profile=_profile_to_floats(prof),
            profile_key=_format_profile_key(prof),
            payoffs=_profile_to_payoffs_dict(players, mech_eval.payoff_table.payoff_vector(prof)),
            expected_social_cost=float(mech_social_costs[prof].total_expected_cost),
            best_responses=[
                ProfilePlayerBestResponseRecord(
                    hospital=br.player,
                    strategy=float(br.strategy),
                    payoff=float(br.payoff),
                    is_best_response=br.is_best_response,
                    is_strict_best_response=br.is_strict_best_response,
                    has_profitable_deviation=br.has_profitable_deviation,
                    has_payoff_equivalent_alternative=br.has_payoff_equivalent_alternative,
                    regret=float(br.regret),
                    alternatives=[
                        ProfileDeviationAlternativeRecord(
                            strategy=float(opt.strategy),
                            alternative_payoff=float(opt.alternative_payoff),
                            delta=float(opt.delta),
                            is_profitable=opt.is_profitable,
                            is_payoff_equivalent=opt.is_payoff_equivalent,
                        )
                        for opt in br.alternatives
                    ],
                )
                for br in profile_best_responses[prof]
            ],
        )
        for prof in mech_eval.payoff_table.profiles()
    ]

    eq_records = [
        EquilibriumRecord(
            profile=_profile_to_floats(eq.profile),
            profile_key=_format_profile_key(eq.profile),
            payoffs=_profile_to_payoffs_dict(players, eq.payoffs),
            strict=eq.strict,
            expected_social_cost=float(mech_social_costs[eq.profile].total_expected_cost),
            deviations=[
                PlayerDeviationsRecord(
                    hospital=h,
                    alternatives=[
                        AlternativePayoffRecord(strategy=float(alt_s), payoff=float(alt_u))
                        for alt_s, alt_u in eq.deviations[h].items()
                    ],
                )
                for h in players
            ],
        )
        for eq in eq_analysis.equilibria
    ]

    weak_dom_records: list[WeakDominanceRecord] = []
    if 0.0 in request.sharing_levels:
        for player in state.hospitals:
            dc = check_weak_dominance(mech_eval.payoff_table, player, Decimal("0"), tol=tol_dec)
            weak_dom_records.append(
                WeakDominanceRecord(
                    player=dc.player,
                    candidate=float(dc.candidate),
                    weakly_best_everywhere=dc.weakly_best_everywhere,
                    weakly_dominant=dc.weakly_dominant,
                    strict_advantage_over_each_alt=[
                        DominanceAlternativeStatusRecord(
                            alternative_strategy=float(alt_s),
                            strictly_better_somewhere=adv,
                        )
                        for alt_s, adv in dc.strict_advantage_over_each_alt.items()
                    ],
                    counterexamples=[
                        DominanceCounterexampleRecord(
                            alternative_strategy=float(alt_s),
                            counterexample_profile=_profile_to_floats(ce_prof),
                            deviation_gain=float(ce_gain),
                        )
                        for alt_s, (ce_prof, ce_gain) in dc.counterexamples.items()
                    ],
                )
            )

    eff = summary.efficiency
    eff_record = EfficiencyGapRecord(
        has_pure_equilibrium=eff.has_pure_equilibrium,
        metric_kind=eff.metric_kind,
        social_optimum_profile=_profile_to_floats(eff.social_optimum_profile),
        social_optimum_cost=float(eff.social_optimum_cost),
        worst_equilibrium_profile=(
            None
            if eff.worst_equilibrium_profile is None
            else _profile_to_floats(eff.worst_equilibrium_profile)
        ),
        worst_equilibrium_cost=(
            None if eff.worst_equilibrium_cost is None else float(eff.worst_equilibrium_cost)
        ),
        best_equilibrium_profile=(
            None
            if eff.best_equilibrium_profile is None
            else _profile_to_floats(eff.best_equilibrium_profile)
        ),
        best_equilibrium_cost=(
            None if eff.best_equilibrium_cost is None else float(eff.best_equilibrium_cost)
        ),
        poa=None if eff.poa is None else float(eff.poa),
        pos=None if eff.pos is None else float(eff.pos),
        poa_gap=None if eff.poa_gap is None else float(eff.poa_gap),
        pos_gap=None if eff.pos_gap is None else float(eff.pos_gap),
        epsilon_fallback=(
            None
            if eff.epsilon_fallback is None
            else _to_regret_record(players, eff.epsilon_fallback)
        ),
        fallback_social_cost=(
            None if eff.fallback_social_cost is None else float(eff.fallback_social_cost)
        ),
        fallback_ratio=None if eff.fallback_ratio is None else float(eff.fallback_ratio),
        fallback_gap=None if eff.fallback_gap is None else float(eff.fallback_gap),
    )

    return GameSolveResponse(
        core_version=get_core_version(),
        mechanism=request.mechanism,
        players=list(players),
        sharing_levels=_profile_to_floats(mech_eval.payoff_table.strategy_sets[0]),
        payoff_table=payoff_records,
        equilibrium_count=summary.equilibrium_count,
        strict_equilibrium_count=summary.strict_equilibrium_count,
        weak_equilibrium_count=summary.weak_equilibrium_count,
        equilibria=eq_records,
        epsilon_fallback=(
            None
            if eq_analysis.epsilon_fallback is None
            else _to_regret_record(players, eq_analysis.epsilon_fallback)
        ),
        weak_dominance_zero=weak_dom_records,
        efficiency=eff_record,
        m3_pool_profile=_profile_to_floats(summary.m3_pool_profile),
        m3_pool_cost=float(summary.m3_pool_cost),
        m3_opt_profile=_profile_to_floats(summary.m3_opt_profile),
        m3_opt_cost=float(summary.m3_opt_cost),
        headline_profile=_profile_to_floats(summary.headline_profile),
        headline_metrics=_to_profile_metrics_record(summary.headline_metrics),
        m0_metrics=_to_profile_metrics_record(summary.m0_metrics),
        m3_pool_metrics=_to_profile_metrics_record(summary.m3_pool_metrics),
        m3_opt_metrics=_to_profile_metrics_record(summary.m3_opt_metrics),
        cooperation_efficiency=(
            None
            if summary.cooperation_efficiency is None
            else float(summary.cooperation_efficiency)
        ),
    )


def _convert_repeated_report(
    report: RepeatedGameReport,
    discount_factor: float | None,
) -> RepeatedResponse:
    punishment_records: list[PunishmentProfileRecord] = []
    for pr in report.punishment_reports:
        h_records: dict[str, HospitalRepeatedGameRecord] = {}
        for hid, hr in pr.hospital_results.items():
            tr = hr.threshold_result
            val = hr.validity
            h_records[hid] = HospitalRepeatedGameRecord(
                hospital=hr.hospital,
                target_action=float(hr.target_action),
                punishment_action=float(hr.punishment_action),
                u_T=float(hr.u_T),
                u_C=float(hr.u_C),
                u_P=float(hr.u_P),
                u_sucker=float(hr.u_sucker),
                u_security=float(hr.u_security),
                best_deviation_strategy=float(hr.best_deviation_strategy),
                best_deviation_profile=_profile_to_floats(hr.best_deviation_profile),
                sucker_profile=_profile_to_floats(hr.sucker_profile),
                security_strategy=float(hr.security_strategy),
                security_worst_case_profile=_profile_to_floats(hr.security_worst_case_profile),
                validity=HospitalValidityChecksRecord(
                    temptation_beats_coop=val.temptation_beats_coop,
                    coop_beats_punishment=val.coop_beats_punishment,
                    punishment_beats_sucker=val.punishment_beats_sucker,
                    mutual_coop_beats_alternating=val.mutual_coop_beats_alternating,
                    denominator_nonzero=val.denominator_nonzero,
                    is_prisoners_dilemma=val.is_prisoners_dilemma,
                    all_pd_checks_pass=val.all_pd_checks_pass,
                    redundancy_note=val.redundancy_note,
                ),
                threshold_result=GrimTriggerThresholdRecord(
                    u_T=float(tr.u_T),
                    u_C=float(tr.u_C),
                    u_P=float(tr.u_P),
                    numerator=float(tr.numerator),
                    denominator=float(tr.denominator),
                    threshold=None if tr.threshold is None else float(tr.threshold),
                    status=tr.status,
                    is_defined=tr.is_defined,
                    is_valid_threshold=tr.is_valid_threshold,
                    cooperation_is_best_response=tr.cooperation_is_best_response,
                    explanation=tr.explanation,
                ),
            )
        punishment_records.append(
            PunishmentProfileRecord(
                punishment_profile=_profile_to_floats(pr.punishment_profile),
                punishment_payoffs=[float(p) for p in pr.punishment_payoffs],
                is_strict_equilibrium=pr.is_strict_equilibrium,
                hospital_results=h_records,
                system_threshold=None
                if pr.system_threshold is None
                else float(pr.system_threshold),
                governing_hospitals=list(pr.governing_hospitals),
                is_threshold_valid=pr.is_threshold_valid,
                all_pd_checks_pass=pr.all_pd_checks_pass,
                is_unconditionally_valid=pr.is_unconditionally_valid,
                status=pr.status,
                status_reason=pr.status_reason,
            )
        )

    sustained: bool | None = None
    if (
        discount_factor is not None
        and report.headline_threshold is not None
        and report.overall_status == "valid_cooperation_threshold"
    ):
        sustained = Decimal(str(discount_factor)) >= report.headline_threshold

    return RepeatedResponse(
        core_version=get_core_version(),
        players=list(report.players),
        target_choice=report.target_choice,
        target_profile=_profile_to_floats(report.target_profile),
        punishment_equilibria=[_profile_to_floats(eq) for eq in report.punishment_equilibria],
        punishment_reports=punishment_records,
        security_payoffs={
            hid: SecurityPayoffRecord(
                player=sec.player,
                u_security=float(sec.u_security),
                security_strategy=float(sec.security_strategy),
                worst_case_profile=_profile_to_floats(sec.worst_case_profile),
            )
            for hid, sec in report.security_payoffs.items()
        },
        sucker_payoffs={hid: float(val) for hid, val in report.sucker_payoffs.items()},
        headline_threshold=(
            None if report.headline_threshold is None else float(report.headline_threshold)
        ),
        headline_punishment_profile=(
            None
            if report.headline_punishment_profile is None
            else _profile_to_floats(report.headline_punishment_profile)
        ),
        headline_governing_hospitals=list(report.headline_governing_hospitals),
        overall_status=report.overall_status,
        overall_explanation=report.overall_explanation,
        discount_factor=discount_factor,
        sustained_at_discount_factor=sustained,
    )


def repeated_worker(request: RepeatedRequest) -> RepeatedResponse:
    """Compute Model 4 Grim Trigger thresholds from supplied or computed game payoffs."""
    tol_dec = Decimal(str(request.tol))
    if request.supplied_payoffs is not None:
        supplied = request.supplied_payoffs
        players = tuple(supplied.players)
        strat_set = normalize_strategy_subset(supplied.sharing_levels)
        payoff_table = PayoffTable.from_mapping(
            players=players,
            raw_payoffs={tuple(entry.profile): entry.payoffs for entry in supplied.entries},
            strategy_sets=tuple(strat_set for _ in players),
        )
        social_opt: Sequence[float] | None = (
            supplied.social_optimum_profile if request.target == "social_optimum" else None
        )
        report = repeated_game_report(
            payoff_table,
            target=request.target,
            social_optimum=social_opt,
            tol=tol_dec,
        )
        return _convert_repeated_report(report, request.discount_factor)

    assert request.game is not None
    _state, _scenario_set, _weights, mech_eval, benchmarks, _sc, _eq, _summary = (
        _solve_strategic_core(request.game)
    )
    report = repeated_game_report(
        mech_eval.payoff_table,
        target=request.target,
        social_optimum=benchmarks if request.target == "social_optimum" else None,
        tol=tol_dec,
    )
    return _convert_repeated_report(report, request.discount_factor)


def _validate_and_resolve_published_paths(root: Path, run_id: str) -> tuple[Path, Path]:
    """Validate ``run_id``, reject directory/file symlinks, and enforce root containment."""
    validate_run_id(run_id)
    paths = build_run_paths(root, run_id)
    resolved_root = root.resolve()

    if paths.run_dir.is_symlink():
        raise ValueError(f"Symlinked experiment run directory is forbidden: {run_id!r}.")

    resolved_run = paths.run_dir.resolve()
    if not resolved_run.is_relative_to(resolved_root) or resolved_run == resolved_root:
        raise ValueError(f"Unsafe run_id path outside results root: {run_id!r}.")

    manifest_path = paths.manifest_path
    published_path = paths.published_path
    if manifest_path.is_symlink() or published_path.is_symlink():
        raise ValueError(f"Symlinked experiment artifact file is forbidden: {run_id!r}.")

    if not paths.run_dir.is_dir() or not manifest_path.is_file() or not published_path.is_file():
        raise LookupError(f"Published experiment run {run_id!r} was not found.")

    if not (
        manifest_path.resolve().is_relative_to(resolved_run)
        and published_path.resolve().is_relative_to(resolved_run)
    ):
        raise ValueError(f"Resolved artifact escapes run directory for {run_id!r}.")

    return manifest_path, published_path


def list_experiments_worker(results_dir: Path | None = None) -> ExperimentListResponse:
    """List valid published runs with regular ``manifest.json`` and ``published.json`` files."""
    root = resolve_results_dir(results_dir)
    runs: list[ExperimentSummaryRecord] = []
    if root.exists() and not root.is_symlink() and root.is_dir():
        for entry in sorted(root.iterdir(), key=lambda p: p.name):
            if entry.is_symlink() or not entry.is_dir():
                continue
            try:
                manifest_path, published_path = _validate_and_resolve_published_paths(
                    root, entry.name
                )
                manifest = load_manifest(manifest_path)
                published = PublishedBundle.model_validate_json(
                    published_path.read_text(encoding="utf-8")
                )
            except (LookupError, OSError, ValueError):
                continue
            if manifest.run_id != entry.name or published.run_id != entry.name:
                continue
            runs.append(
                ExperimentSummaryRecord(
                    run_id=manifest.run_id,
                    schema_version=published.schema_version,
                    experiments=list(manifest.experiments),
                    mechanisms=list(manifest.mechanisms),
                    config_hash=manifest.config_hash,
                    master_seed=manifest.master_seed,
                    monte_carlo_draws=manifest.monte_carlo_draws,
                    n_hospitals=manifest.n_hospitals,
                    n_scenarios=manifest.n_scenarios,
                    execution_mode=manifest.execution_mode,
                    completed_at=manifest.completed_at,
                    runtime_seconds=manifest.runtime_seconds,
                    core_version=published.core_version,
                )
            )
    return ExperimentListResponse(core_version=get_core_version(), runs=runs)


def get_experiment_worker(run_id: str, results_dir: Path | None = None) -> ExperimentDetailResponse:
    """Load manifest and published bundle for a valid published ``run_id``."""
    root = resolve_results_dir(results_dir)
    manifest_path, published_path = _validate_and_resolve_published_paths(root, run_id)

    manifest: RunManifest = load_manifest(manifest_path)
    published: PublishedBundle = PublishedBundle.model_validate_json(
        published_path.read_text(encoding="utf-8")
    )
    if manifest.run_id != run_id or published.run_id != run_id:
        raise ValueError(f"Run ID mismatch inside stored metadata for {run_id!r}.")

    return ExperimentDetailResponse(
        core_version=get_core_version(),
        manifest=manifest,
        published=published,
    )


def scenarios_generate_worker(request: ScenarioGenerateRequest) -> ScenarioGenerateResponse:
    """Generate a reproducible synthetic 4-scenario set via seeded core Poisson sampling."""
    hospitals = tuple(request.hospitals)
    base_rates: dict[tuple[str, BloodGroup], float] = {
        (hospital_id, group): float(rate)
        for hospital_id, group_map in request.base_demand.items()
        for group, rate in group_map.items()
    }
    probs = (
        request.probabilities[0],
        request.probabilities[1],
        request.probabilities[2],
        request.probabilities[3],
    )
    template_set = build_standard_scenario_set(
        hospitals=hospitals,
        base_demand=base_rates,
        surge_hospital=request.surge_hospital,
        multi_surge_hospitals=tuple(request.multi_surge_hospitals),
        surge_group=request.surge_group,
        hospital_surge_multiplier=request.hospital_surge_multiplier,
        multi_surge_multiplier=request.multi_surge_multiplier,
        group_surge_multiplier=request.group_surge_multiplier,
        probabilities=probs,
    )

    child_streams = np.random.SeedSequence(request.seed).spawn(len(template_set.scenarios))
    realized_scenarios: list[NamedScenario] = []
    for template_ns, child_seq in zip(template_set.scenarios, child_streams, strict=True):
        hospital_mults: dict[str, float] | None = None
        group_mults: dict[BloodGroup, float] | None = None
        if template_ns.kind in ("single_hospital_surge", "multi_hospital_surge"):
            hospital_mults = {
                hospital_id: template_ns.surge_multiplier
                for hospital_id in template_ns.surge_hospitals
            }
        elif template_ns.kind == "single_group_surge":
            group_mults = {
                group: template_ns.surge_multiplier for group in template_ns.surge_groups
            }

        sampled_demand = sample_poisson_demand(
            hospitals=hospitals,
            base_rates=base_rates,
            rng=np.random.default_rng(child_seq),
            hospital_multipliers=hospital_mults,
            group_multipliers=group_mults,
        )
        realized_scenarios.append(
            NamedScenario(
                id=template_ns.id,
                scenario=Scenario(
                    demand=sampled_demand,
                    probability=template_ns.scenario.probability,
                ),
                kind=template_ns.kind,
                description=template_ns.description,
                surge_hospitals=template_ns.surge_hospitals,
                surge_groups=template_ns.surge_groups,
                surge_multiplier=template_ns.surge_multiplier,
            )
        )

    realized_set = ScenarioSet(scenarios=tuple(realized_scenarios))
    scenario_records = [
        GeneratedScenarioRecord(
            id=ns.id,
            kind=ns.kind,
            description=ns.description,
            probability=ns.scenario.probability,
            demand={
                hospital_id: {
                    group: ns.scenario.demand.get((hospital_id, group), 0) for group in BLOOD_GROUPS
                }
                for hospital_id in hospitals
            },
            surge_hospitals=list(ns.surge_hospitals),
            surge_groups=list(ns.surge_groups),
            surge_multiplier=ns.surge_multiplier,
        )
        for ns in realized_set.scenarios
    ]
    return ScenarioGenerateResponse(
        core_version=get_core_version(),
        seed=request.seed,
        omega_set_id=realized_set.omega_set_id,
        scenarios=scenario_records,
    )
