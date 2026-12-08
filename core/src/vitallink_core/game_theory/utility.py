"""Cost attribution, hospital utility U_i(a, omega), and expected utility EU_i(a)."""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal
from types import MappingProxyType

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.game_theory.future_exposure import FutureExposureCache, future_exposure
from vitallink_core.logic.compatibility import compatible, substitution_penalty
from vitallink_core.simulation.scenarios import ScenarioSet
from vitallink_core.types import Allocation, HospitalState, Weights


def _validate_non_negative_weight(value: object, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric) or numeric < 0.0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    return numeric


@dataclass(frozen=True)
class HospitalWeights:
    """Utility cost weights (alpha_i, beta_i, gamma_i, eta_i) for a single hospital."""

    alpha: float
    beta: float
    gamma: float
    eta: float

    def __post_init__(self) -> None:
        object.__setattr__(self, "alpha", _validate_non_negative_weight(self.alpha, "alpha"))
        object.__setattr__(self, "beta", _validate_non_negative_weight(self.beta, "beta"))
        object.__setattr__(self, "gamma", _validate_non_negative_weight(self.gamma, "gamma"))
        object.__setattr__(self, "eta", _validate_non_negative_weight(self.eta, "eta"))


@dataclass(frozen=True)
class HospitalCostAttribution:
    """Exact Decimal-attributed per-hospital shortage, transport cost, and substitution cost."""

    shortage_units: int
    transport_cost: Decimal
    substitution_cost: Decimal


@dataclass(frozen=True)
class HospitalCostBreakdown:
    """Full per-hospital cost decomposition and utility U_i(a, omega) = -C_i(a, omega)."""

    hospital: str
    shortage_units: int
    transport_cost: float
    substitution_cost: float
    future_exposure: float
    shortage_cost_term: float
    transport_cost_term: float
    substitution_cost_term: float
    future_exposure_term: float
    total_cost: float
    utility: float
    leftover_vector: Mapping[BloodGroup, int]

    def __post_init__(self) -> None:
        object.__setattr__(self, "leftover_vector", MappingProxyType(dict(self.leftover_vector)))


def resolve_hospital_weights(
    weights: Weights,
    allocation: Allocation | None = None,
    override: HospitalWeights | None = None,
) -> HospitalWeights:
    """Resolve (alpha_i, beta_i, gamma_i, eta_i) from optional overrides or system Weights."""
    if override is not None:
        return override

    if weights.lambda_s is not None:
        alpha = float(weights.lambda_s)
    elif allocation is not None:
        total_scale = Decimal(allocation.cost_scale) * Decimal(allocation.weight_scale)
        alpha = float(Decimal(allocation.lambda_s_used) / total_scale)
    else:
        raise ValueError(
            "weights.lambda_s must be provided when resolving HospitalWeights without Allocation."
        )

    return HospitalWeights(
        alpha=alpha,
        beta=float(weights.lambda_t),
        gamma=float(weights.lambda_p),
        eta=float(weights.eta_bar),
    )


def _validate_allocation_for_attribution(
    state: HospitalState,
    allocation: Allocation,
) -> None:
    """Ensure allocation keys, scales, and compatibility are valid before attribution."""
    if allocation.cost_scale < 1 or allocation.weight_scale < 1:
        raise ValueError(
            f"Allocation scales must be >= 1; got cost_scale={allocation.cost_scale}, "
            f"weight_scale={allocation.weight_scale}."
        )
    known_hospitals = set(state.hospitals)
    known_groups = set(BLOOD_GROUPS)

    for h, g in allocation.unmet:
        if h not in known_hospitals or g not in known_groups:
            raise ValueError(f"Allocation.unmet contains invalid key ({h!r}, {g!r}).")
    for (h, g), qty in allocation.leftover.items():
        if h not in known_hospitals or g not in known_groups:
            raise ValueError(f"Allocation.leftover contains invalid key ({h!r}, {g!r}).")
        if qty < 0:
            raise ValueError(f"Allocation.leftover[({h!r}, {g!r})] cannot be negative ({qty}).")
    for (h, g, r), qty in allocation.local_subs.items():
        if h not in known_hospitals or g not in known_groups or r not in known_groups:
            raise ValueError(f"Allocation.local_subs contains invalid key ({h!r}, {g!r}, {r!r}).")
        if qty < 0 or not compatible(g, r):
            raise ValueError(f"Invalid local_subs entry ({h!r}, {g!r} -> {r!r}): {qty}.")
    for (i, j, g, r), qty in allocation.transfers.items():
        if i not in known_hospitals or j not in known_hospitals:
            raise ValueError(f"Allocation.transfers contains unknown hospital in ({i!r}, {j!r}).")
        if g not in known_groups or r not in known_groups:
            raise ValueError(f"Allocation.transfers contains invalid blood group ({g!r}, {r!r}).")
        if i == j or qty < 0 or not compatible(g, r):
            raise ValueError(f"Invalid transfer entry ({i!r} -> {j!r}, {g!r} -> {r!r}): {qty}.")


def compute_cost_attribution(
    state: HospitalState,
    allocation: Allocation,
    weights: Weights,
) -> dict[str, HospitalCostAttribution]:
    """Attribute unmet demand, transport cost TC_i, and substitution cost SC_i per hospital.

    Uses exact ``Decimal`` arithmetic for TC_i and SC_i and asserts exact conservation:
        sum_i TC_i == TC, sum_i SC_i == SC, sum_i shortage_i == sum_{i,r} s_{ir}.
    """
    _validate_allocation_for_attribution(state, allocation)

    theta_dec = Decimal(str(weights.theta))
    receiver_share_dec = Decimal("1") - theta_dec
    kappa_dec = Decimal(str(weights.kappa))

    shortages: dict[str, int] = {h: 0 for h in state.hospitals}
    tc_by_hospital: dict[str, Decimal] = {h: Decimal("0") for h in state.hospitals}
    sc_by_hospital: dict[str, Decimal] = {h: Decimal("0") for h in state.hospitals}

    for (h, _), qty in allocation.unmet.items():
        if qty < 0:
            raise ValueError(f"Negative unmet demand {qty} for hospital {h!r}.")
        shortages[h] += qty

    for (h, g, r), qty in allocation.local_subs.items():
        unit_diff = substitution_penalty(g, r, 1)
        if unit_diff is None:
            raise ValueError(f"Incompatible local substitution ({g!r} -> {r!r}).")
        sc_by_hospital[h] += Decimal(unit_diff) * kappa_dec * Decimal(qty)

    for (i, j, g, r), qty in allocation.transfers.items():
        c_ij = Decimal(str(state.transport_cost.get((i, j), 0)))
        transfer_tc = c_ij * Decimal(qty)
        tc_by_hospital[i] += theta_dec * transfer_tc
        tc_by_hospital[j] += receiver_share_dec * transfer_tc

        unit_diff = substitution_penalty(g, r, 1)
        if unit_diff is None:
            raise ValueError(f"Incompatible transfer ({g!r} -> {r!r}).")
        # Substitution penalty is borne by the hospital that owns the donated unit (sender i).
        sc_by_hospital[i] += Decimal(unit_diff) * kappa_dec * Decimal(qty)

    cost_scale_dec = Decimal(allocation.cost_scale)
    expected_global_tc = Decimal(allocation.transport_cost) / cost_scale_dec
    expected_global_sc = Decimal(allocation.substitution_cost) / cost_scale_dec
    expected_global_shortage = sum(allocation.unmet.values())

    total_tc = sum(tc_by_hospital.values(), Decimal("0"))
    total_sc = sum(sc_by_hospital.values(), Decimal("0"))
    total_shortage = sum(shortages.values())

    if total_tc != expected_global_tc:
        raise ValueError(
            f"Transport cost conservation failed: sum(TC_i)={total_tc} != TC={expected_global_tc}."
        )
    if total_sc != expected_global_sc:
        raise ValueError(
            f"Substitution cost conservation failed: sum(SC_i)={total_sc} != "
            f"SC={expected_global_sc}."
        )
    if total_shortage != expected_global_shortage:
        raise ValueError(
            f"Shortage conservation failed: sum(s_i)={total_shortage} != "
            f"total={expected_global_shortage}."
        )

    return {
        h: HospitalCostAttribution(
            shortage_units=shortages[h],
            transport_cost=tc_by_hospital[h],
            substitution_cost=sc_by_hospital[h],
        )
        for h in state.hospitals
    }


def hospital_leftover_vector(
    hospital: str,
    allocation: Allocation,
) -> dict[BloodGroup, int]:
    """Extract hospital i's leftover inventory vector L_i directly from Phase 2 Allocation."""
    return {group: allocation.leftover.get((hospital, group), 0) for group in BLOOD_GROUPS}


def scenario_utilities(
    state: HospitalState,
    allocation: Allocation,
    weights: Weights,
    future_scenarios: ScenarioSet,
    *,
    hospital_weights: Mapping[str, HospitalWeights] | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> dict[str, HospitalCostBreakdown]:
    """Compute U_i(a, omega) and cost breakdowns for every hospital in a single scenario."""
    if hospital_weights is not None:
        unknown = sorted(set(hospital_weights) - set(state.hospitals))
        if unknown:
            raise ValueError(f"hospital_weights references unknown hospitals: {unknown}.")

    attributions = compute_cost_attribution(state, allocation, weights)
    breakdowns: dict[str, HospitalCostBreakdown] = {}

    for h in state.hospitals:
        override = hospital_weights.get(h) if hospital_weights is not None else None
        h_weights = resolve_hospital_weights(weights, allocation=allocation, override=override)
        attr = attributions[h]
        leftover_i = hospital_leftover_vector(h, allocation)
        f_i = future_exposure(
            h,
            leftover_i,
            future_scenarios,
            cache=exposure_cache,
            use_cache=use_cache,
        )

        shortage_term = Decimal(str(h_weights.alpha)) * Decimal(attr.shortage_units)
        tc_term = Decimal(str(h_weights.beta)) * attr.transport_cost
        sc_term = Decimal(str(h_weights.gamma)) * attr.substitution_cost
        fe_term = Decimal(str(h_weights.eta)) * Decimal(str(f_i))
        total_cost = shortage_term + tc_term + sc_term + fe_term

        breakdowns[h] = HospitalCostBreakdown(
            hospital=h,
            shortage_units=attr.shortage_units,
            transport_cost=float(attr.transport_cost),
            substitution_cost=float(attr.substitution_cost),
            future_exposure=f_i,
            shortage_cost_term=float(shortage_term),
            transport_cost_term=float(tc_term),
            substitution_cost_term=float(sc_term),
            future_exposure_term=float(fe_term),
            total_cost=float(total_cost),
            utility=float(-total_cost),
            leftover_vector=leftover_i,
        )

    return breakdowns


def hospital_utility(
    hospital: str,
    state: HospitalState,
    allocation: Allocation,
    weights: Weights,
    future_scenarios: ScenarioSet,
    *,
    hospital_weights: HospitalWeights | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> HospitalCostBreakdown:
    """Compute cost breakdown and U_i(a, omega) for a single hospital."""
    if hospital not in state.hospitals:
        raise ValueError(f"Unknown hospital {hospital!r}; expected one of {state.hospitals}.")
    overrides = {hospital: hospital_weights} if hospital_weights is not None else None
    return scenario_utilities(
        state=state,
        allocation=allocation,
        weights=weights,
        future_scenarios=future_scenarios,
        hospital_weights=overrides,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
    )[hospital]


def expected_utility(
    state: HospitalState,
    scenario_set: ScenarioSet,
    allocations_by_scenario: Mapping[str, Allocation],
    weights: Weights,
    *,
    future_scenarios: ScenarioSet | None = None,
    hospital_weights: Mapping[str, HospitalWeights] | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> dict[str, float]:
    """Compute EU_i(a) = sum_{omega in Omega} P(omega) * U_i(a, omega) for every hospital."""
    expected_ids = {ns.id for ns in scenario_set.scenarios}
    supplied_ids = set(allocations_by_scenario)
    if supplied_ids != expected_ids:
        missing = sorted(expected_ids - supplied_ids)
        extra = sorted(supplied_ids - expected_ids)
        raise ValueError(
            "allocations_by_scenario must match scenario_set IDs exactly "
            f"(missing={missing}, extra={extra})."
        )

    if hospital_weights is not None:
        unknown = sorted(set(hospital_weights) - set(state.hospitals))
        if unknown:
            raise ValueError(f"hospital_weights references unknown hospitals: {unknown}.")

    target_future = scenario_set if future_scenarios is None else future_scenarios
    eu_dec: dict[str, Decimal] = {h: Decimal("0") for h in state.hospitals}

    for named_scenario in scenario_set.scenarios:
        alloc = allocations_by_scenario[named_scenario.id]
        prob_dec = Decimal(str(named_scenario.scenario.probability))
        per_hospital = scenario_utilities(
            state=state,
            allocation=alloc,
            weights=weights,
            future_scenarios=target_future,
            hospital_weights=hospital_weights,
            exposure_cache=exposure_cache,
            use_cache=use_cache,
        )
        for h in state.hospitals:
            eu_dec[h] += prob_dec * Decimal(str(per_hospital[h].utility))

    return {h: float(eu_dec[h]) for h in state.hospitals}
