"""Min-cost flow network builder and OR-Tools solver (PROJECT_OVERVIEW.md §5.3 & §7.1-7.2)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal
from typing import Literal

from ortools.graph.python import min_cost_flow

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.logic.compatibility import compatible, substitution_penalty
from vitallink_core.mechanisms.access_rules import AccessRule
from vitallink_core.optimization.local_first import LocalFirstResult
from vitallink_core.types import HospitalState, Weights

ArcKind = Literal[
    "local_sub",
    "export_hub",
    "transfer",
    "inflow_gate",
    "retained",
    "shortage",
    "slack",
]


@dataclass(frozen=True)
class ScaledProblemCosts:
    """Validated integer-scaled costs and shortage-first weight lambda_s."""

    transport_costs: Mapping[tuple[str, str], int]
    substitution_penalties: Mapping[tuple[BloodGroup, BloodGroup], int]
    lambda_s: int
    lambda_t: int
    lambda_p: int
    c_max: int
    p_max: int
    min_shortage_first_lambda_s: int
    cost_scale: int
    weight_scale: int


@dataclass(frozen=True)
class FlowArc:
    """Metadata for a single directed arc in the min-cost flow graph."""

    index: int
    kind: ArcKind
    tail_name: str
    head_name: str
    capacity: int
    unit_cost: int
    perturbed_unit_cost: int
    hospital_from: str | None = None
    hospital_to: str | None = None
    donor_group: BloodGroup | None = None
    recipient_group: BloodGroup | None = None


@dataclass(frozen=True)
class FlowNetworkSolution:
    """Raw solved min-cost flow result before allocation decoding."""

    arcs: tuple[FlowArc, ...]
    arc_flows: tuple[int, ...]
    tie_break_scale: int
    unperturbed_objective: int
    perturbed_objective: int
    scaled_costs: ScaledProblemCosts


def scale_cost_to_int(value: int | float, scale: int, name: str = "cost") -> int:
    """Convert a non-negative finite number to an exact integer using ``scale``."""
    if isinstance(scale, bool) or not isinstance(scale, int) or scale < 1:
        raise ValueError(f"Scale factor must be a positive integer; got {scale!r}.")
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    if value != value or value == float("inf") or value == float("-inf") or value < 0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")

    scaled = Decimal(str(value)) * Decimal(scale)
    if scaled != scaled.to_integral_value():
        raise ValueError(
            f"{name}={value!r} cannot be represented as an exact integer at scale={scale}."
        )
    return int(scaled)


def compute_shortage_first_lambda_s(
    total_residual_demand: int,
    lambda_t: int,
    c_max: int,
    lambda_p: int,
    p_max: int,
) -> int:
    """Derive the minimum integer lambda_s satisfying the §7.2 shortage-first bound.

    From PROJECT_OVERVIEW.md §7 (Model 2):
        lambda_s > (sum_{i,r} q_hat_{ir}) * (lambda_t * c_max + lambda_p * p_max)
    The smallest integer satisfying this strict inequality is:
        total_residual_demand * (lambda_t * c_max + lambda_p * p_max) + 1
    """
    if total_residual_demand < 0:
        raise ValueError(
            f"total_residual_demand must be non-negative; got {total_residual_demand}."
        )
    return total_residual_demand * (lambda_t * c_max + lambda_p * p_max) + 1


def prepare_scaled_costs(
    state: HospitalState,
    residual: LocalFirstResult,
    rule: AccessRule,
    weights: Weights,
    *,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> ScaledProblemCosts:
    """Scale costs to integers and enforce the shortage-first bound."""
    if isinstance(cost_scale, bool) or not isinstance(cost_scale, int) or cost_scale < 1:
        raise ValueError(f"cost_scale must be a positive integer; got {cost_scale!r}.")
    if isinstance(weight_scale, bool) or not isinstance(weight_scale, int) or weight_scale < 1:
        raise ValueError(f"weight_scale must be a positive integer; got {weight_scale!r}.")

    lambda_t_int = scale_cost_to_int(weights.lambda_t, weight_scale, "lambda_t")
    lambda_p_int = scale_cost_to_int(weights.lambda_p, weight_scale, "lambda_p")
    kappa_int = scale_cost_to_int(weights.kappa, cost_scale, "kappa")

    c_int: dict[tuple[str, str], int] = {}
    for origin in state.hospitals:
        for dest in state.hospitals:
            raw_c = state.transport_cost.get((origin, dest), 0)
            c_int[(origin, dest)] = scale_cost_to_int(
                raw_c, cost_scale, f"transport_cost[({origin!r}, {dest!r})]"
            )

    p_int: dict[tuple[BloodGroup, BloodGroup], int] = {}
    for g in BLOOD_GROUPS:
        for r in BLOOD_GROUPS:
            if compatible(g, r):
                raw_p = substitution_penalty(g, r, kappa_int)
                assert raw_p is not None
                if not isinstance(raw_p, int):
                    raise ValueError(f"Scaled substitution penalty must be integer; got {raw_p!r}.")
                p_int[(g, r)] = raw_p

    c_max = (
        max(
            (c_int[(i, j)] for i in state.hospitals for j in state.hospitals if i != j),
            default=0,
        )
        if rule.transfers_allowed() and len(state.hospitals) > 1
        else 0
    )
    p_max = max(p_int.values(), default=0)
    total_residual_demand = sum(residual.residual_demand.values())
    min_lambda_s = compute_shortage_first_lambda_s(
        total_residual_demand=total_residual_demand,
        lambda_t=lambda_t_int,
        c_max=c_max,
        lambda_p=lambda_p_int,
        p_max=p_max,
    )

    total_scale = cost_scale * weight_scale
    if weights.lambda_s is None:
        lambda_s_int = min_lambda_s
    else:
        lambda_s_int = scale_cost_to_int(weights.lambda_s, total_scale, "lambda_s")
        if lambda_s_int < min_lambda_s:
            raise ValueError(
                f"Scaled lambda_s ({lambda_s_int}) violates the shortage-first bound "
                f"(must be >= {min_lambda_s})."
            )

    return ScaledProblemCosts(
        transport_costs=c_int,
        substitution_penalties=p_int,
        lambda_s=lambda_s_int,
        lambda_t=lambda_t_int,
        lambda_p=lambda_p_int,
        c_max=c_max,
        p_max=p_max,
        min_shortage_first_lambda_s=min_lambda_s,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    )


def _build_node_index_and_supplies(
    hospitals: tuple[str, ...],
    residual: LocalFirstResult,
    include_transfer_nodes: bool,
) -> tuple[dict[str, int], dict[int, int]]:
    """Assign deterministic integer node IDs and exact balanced supplies."""
    node_ids: dict[str, int] = {}
    supplies: dict[int, int] = {}

    def register(name: str, supply: int) -> None:
        idx = len(node_ids)
        node_ids[name] = idx
        supplies[idx] = supply

    for h in hospitals:
        for g in BLOOD_GROUPS:
            register(f"S[{h},{g}]", residual.residual_inventory[(h, g)])
    if include_transfer_nodes:
        for h in hospitals:
            for g in BLOOD_GROUPS:
                register(f"X[{h},{g}]", 0)
        for h in hospitals:
            for r in BLOOD_GROUPS:
                register(f"T[{h},{r}]", 0)
    for h in hospitals:
        for r in BLOOD_GROUPS:
            register(f"D[{h},{r}]", -residual.residual_demand[(h, r)])

    register("Z", sum(residual.residual_demand.values()))
    register("W", -sum(residual.residual_inventory.values()))
    return node_ids, supplies


ArcSpec = tuple[
    ArcKind,
    str,
    str,
    int,
    int,
    str | None,
    str | None,
    BloodGroup | None,
    BloodGroup | None,
]


def _build_arc_specs(
    hospitals: tuple[str, ...],
    residual: LocalFirstResult,
    export_caps: Mapping[tuple[str, BloodGroup], int],
    inflow_caps: Mapping[tuple[str, BloodGroup], int],
    scaled_costs: ScaledProblemCosts,
    include_transfer_nodes: bool,
) -> tuple[list[ArcSpec], int]:
    """Construct all arcs in deterministic order and return specs plus tie-break K."""
    specs: list[ArcSpec] = []

    # 1. Local substitution: S[i,g] -> D[i,r] for compatible (g, r)
    for i in hospitals:
        for g in BLOOD_GROUPS:
            cap_ig = residual.residual_inventory[(i, g)]
            for r in BLOOD_GROUPS:
                if compatible(g, r):
                    cost = scaled_costs.lambda_p * scaled_costs.substitution_penalties[(g, r)]
                    specs.append(
                        ("local_sub", f"S[{i},{g}]", f"D[{i},{r}]", cap_ig, cost, i, i, g, r)
                    )

    # 2. Inter-hospital transfer infrastructure (omitted for M0 or single-hospital instances)
    if include_transfer_nodes:
        for i in hospitals:
            for g in BLOOD_GROUPS:
                e_ig = export_caps[(i, g)]
                specs.append(
                    ("export_hub", f"S[{i},{g}]", f"X[{i},{g}]", e_ig, 0, i, None, g, None)
                )
                for j in hospitals:
                    if j == i:
                        continue
                    c_ij = scaled_costs.transport_costs[(i, j)]
                    for r in BLOOD_GROUPS:
                        if compatible(g, r):
                            p_gr = scaled_costs.substitution_penalties[(g, r)]
                            cost = scaled_costs.lambda_t * c_ij + scaled_costs.lambda_p * p_gr
                            specs.append(
                                ("transfer", f"X[{i},{g}]", f"T[{j},{r}]", e_ig, cost, i, j, g, r)
                            )

        for j in hospitals:
            for r in BLOOD_GROUPS:
                v_jr = inflow_caps[(j, r)]
                specs.append(
                    ("inflow_gate", f"T[{j},{r}]", f"D[{j},{r}]", v_jr, 0, None, j, None, r)
                )

    # 3. Retained sink: S[i,g] -> W
    for i in hospitals:
        for g in BLOOD_GROUPS:
            specs.append(
                (
                    "retained",
                    f"S[{i},{g}]",
                    "W",
                    residual.residual_inventory[(i, g)],
                    0,
                    i,
                    None,
                    g,
                    None,
                )
            )

    # 4. Shortage source: Z -> D[i,r] and slack Z -> W
    for i in hospitals:
        for r in BLOOD_GROUPS:
            specs.append(
                (
                    "shortage",
                    "Z",
                    f"D[{i},{r}]",
                    residual.residual_demand[(i, r)],
                    scaled_costs.lambda_s,
                    None,
                    i,
                    None,
                    r,
                )
            )

    total_residual_demand = sum(residual.residual_demand.values())
    specs.append(("slack", "Z", "W", total_residual_demand, 0, None, None, None, None))

    # Tie-breaking multiplier K:
    # sum_{e=0}^{M-1} e * f_e <= (M - 1) * 3 * (sum I_hat + sum q_hat) < K
    total_flow_bound = max(1, sum(residual.residual_inventory.values()) + total_residual_demand)
    tie_break_k = 3 * len(specs) * total_flow_bound + 1
    return specs, tie_break_k


def solve_min_cost_flow(
    state: HospitalState,
    residual: LocalFirstResult,
    export_caps: Mapping[tuple[str, BloodGroup], int],
    inflow_caps: Mapping[tuple[str, BloodGroup], int],
    rule: AccessRule,
    weights: Weights,
    *,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> FlowNetworkSolution:
    """Build and solve the §7.1 min-cost flow network using OR-Tools SimpleMinCostFlow."""
    scaled_costs = prepare_scaled_costs(
        state=state,
        residual=residual,
        rule=rule,
        weights=weights,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    )
    include_transfer_nodes = rule.transfers_allowed() and len(state.hospitals) > 1
    node_ids, supplies = _build_node_index_and_supplies(
        state.hospitals, residual, include_transfer_nodes
    )
    arc_specs, tie_break_k = _build_arc_specs(
        hospitals=state.hospitals,
        residual=residual,
        export_caps=export_caps,
        inflow_caps=inflow_caps,
        scaled_costs=scaled_costs,
        include_transfer_nodes=include_transfer_nodes,
    )

    solver = min_cost_flow.SimpleMinCostFlow()
    for node_idx, supply in supplies.items():
        solver.set_node_supply(node_idx, supply)

    # Overflow and OR-Tools cost-range safety guards (before adding arcs / solving):
    # 1. Complete perturbed objective bound:
    #    Each unit of residual inventory I_hat traverses at most 3 arcs (S -> X -> T -> D),
    #    and each unit of residual demand q_hat traverses 1 arc (Z -> D or Z -> W).
    #    Hence sum_e f_e <= 3 * sum(I_hat) + sum(q_hat), and:
    #        sum_e perturbed_cost_e * f_e <= max(perturbed_cost_e) * max_network_flow.
    # 2. OR-Tools (9.15.6755) internal CheckCostRange() guard:
    #    Empirically, SimpleMinCostFlow rejects graphs with BAD_COST_RANGE before solving
    #    when internal Goldberg-Tarjan cost scaling overflows int64 (observed thresholds:
    #    single-arc max ~ INT64_MAX / (2.4 * (N + 3)); multi-arc paths scale with path
    #    cost sum, bounded conservatively via sum_e(perturbed_cost_e) * 3 * (N + 3) <= INT64_MAX).
    int64_max = (1 << 63) - 1
    int64_max_safe = (1 << 62) - 1
    total_resid_inv = sum(residual.residual_inventory.values())
    total_resid_dem = sum(residual.residual_demand.values())
    max_network_flow = max(1, 3 * total_resid_inv + total_resid_dem)
    num_nodes = len(node_ids)

    perturbed_costs: list[int] = [
        tie_break_k * base_cost + idx
        for idx, (_, _, _, _, base_cost, _, _, _, _) in enumerate(arc_specs)
    ]
    max_perturbed_cost = max(perturbed_costs, default=0)
    total_perturbed_cost_sum = sum(perturbed_costs)

    if max_perturbed_cost * max_network_flow > int64_max_safe:
        raise OverflowError(
            "Complete perturbed objective upper bound "
            f"({max_perturbed_cost * max_network_flow}) exceeds safe 64-bit integer range "
            f"({int64_max_safe})."
        )
    if total_perturbed_cost_sum * 3 * (num_nodes + 3) > int64_max:
        raise OverflowError(
            "Perturbed arc costs exceed OR-Tools internal CheckCostRange safety bound "
            f"(sum={total_perturbed_cost_sum}, num_nodes={num_nodes})."
        )

    arcs: list[FlowArc] = []
    for idx, (kind, tail, head, cap, base_cost, h_from, h_to, g, r) in enumerate(arc_specs):
        perturbed_cost = perturbed_costs[idx]
        arc_id = solver.add_arc_with_capacity_and_unit_cost(
            node_ids[tail], node_ids[head], cap, perturbed_cost
        )
        assert arc_id == idx
        arcs.append(
            FlowArc(
                index=idx,
                kind=kind,
                tail_name=tail,
                head_name=head,
                capacity=cap,
                unit_cost=base_cost,
                perturbed_unit_cost=perturbed_cost,
                hospital_from=h_from,
                hospital_to=h_to,
                donor_group=g,
                recipient_group=r,
            )
        )

    status = solver.solve()
    if status == solver.BAD_COST_RANGE:
        raise OverflowError("OR-Tools SimpleMinCostFlow reported BAD_COST_RANGE.")
    if status != solver.OPTIMAL:
        raise RuntimeError(f"OR-Tools SimpleMinCostFlow failed with status {status}.")

    arc_flows = tuple(int(solver.flow(arc.index)) for arc in arcs)
    perturbed_obj = int(solver.optimal_cost())
    unperturbed_obj = perturbed_obj // tie_break_k

    return FlowNetworkSolution(
        arcs=tuple(arcs),
        arc_flows=arc_flows,
        tie_break_scale=tie_break_k,
        unperturbed_objective=unperturbed_obj,
        perturbed_objective=perturbed_obj,
        scaled_costs=scaled_costs,
    )
