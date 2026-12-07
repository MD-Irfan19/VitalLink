"""End-to-end scenario clearing, flow decoding, and runtime invariant verification."""

from __future__ import annotations

import hashlib
import json

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.logic.compatibility import compatible
from vitallink_core.mechanisms.access_rules import AccessRule, export_cap
from vitallink_core.optimization.flow_network import FlowNetworkSolution, solve_min_cost_flow
from vitallink_core.optimization.local_first import LocalFirstResult, local_first
from vitallink_core.types import (
    Allocation,
    HospitalState,
    Scenario,
    StrategyProfile,
    Weights,
    validate_strategy_profile,
)


def compute_caps(
    state: HospitalState,
    residual: LocalFirstResult,
    profile: dict[str, float],
    rule: AccessRule,
) -> tuple[dict[tuple[str, BloodGroup], int], dict[tuple[str, BloodGroup], int]]:
    """Compute export caps E_{ig}(a_i) and inflow caps V_{jr}(a_j) for all hospitals/groups."""
    export_caps: dict[tuple[str, BloodGroup], int] = {}
    inflow_caps: dict[tuple[str, BloodGroup], int] = {}
    for hospital in state.hospitals:
        commitment = rule.effective_commitment(profile[hospital])
        for group in BLOOD_GROUPS:
            key = (hospital, group)
            if rule.transfers_allowed():
                export_caps[key] = export_cap(
                    commitment,
                    residual.residual_inventory[key],
                    state.reserve.get(key, 0),
                )
            else:
                export_caps[key] = 0
            inflow_caps[key] = rule.inflow_cap(commitment, residual.residual_demand[key])
    return export_caps, inflow_caps


def _decode_solution(
    state: HospitalState,
    residual: LocalFirstResult,
    export_caps: dict[tuple[str, BloodGroup], int],
    inflow_caps: dict[tuple[str, BloodGroup], int],
    solution: FlowNetworkSolution,
) -> Allocation:
    """Decode OR-Tools arc flows into domain quantities and compute TC, SC, and Z."""
    local_subs: dict[tuple[str, BloodGroup, BloodGroup], int] = {}
    transfers: dict[tuple[str, str, BloodGroup, BloodGroup], int] = {}
    unmet: dict[tuple[str, BloodGroup], int] = {
        (h, r): 0 for h in state.hospitals for r in BLOOD_GROUPS
    }

    for arc, flow in zip(solution.arcs, solution.arc_flows, strict=True):
        if flow < 0:
            raise AssertionError(
                f"Negative flow {flow} on arc {arc.index} ({arc.tail_name} -> {arc.head_name})."
            )
        if flow > arc.capacity:
            raise AssertionError(
                f"Flow {flow} exceeds capacity {arc.capacity} on arc {arc.index} "
                f"({arc.tail_name} -> {arc.head_name})."
            )

        if arc.kind == "local_sub" and flow > 0:
            assert (
                arc.hospital_from is not None
                and arc.donor_group is not None
                and arc.recipient_group is not None
            )
            local_subs[(arc.hospital_from, arc.donor_group, arc.recipient_group)] = flow
        elif arc.kind == "transfer" and flow > 0:
            assert (
                arc.hospital_from is not None
                and arc.hospital_to is not None
                and arc.donor_group is not None
                and arc.recipient_group is not None
            )
            transfers[
                (arc.hospital_from, arc.hospital_to, arc.donor_group, arc.recipient_group)
            ] = flow
        elif arc.kind == "shortage":
            assert arc.hospital_to is not None and arc.recipient_group is not None
            unmet[(arc.hospital_to, arc.recipient_group)] = flow

    # Check node flow conservation on X and T hubs directly from decoded arcs
    hub_balance: dict[str, int] = {}
    for arc, flow in zip(solution.arcs, solution.arc_flows, strict=True):
        hub_balance[arc.tail_name] = hub_balance.get(arc.tail_name, 0) - flow
        hub_balance[arc.head_name] = hub_balance.get(arc.head_name, 0) + flow
    for node_name, net in hub_balance.items():
        if node_name.startswith(("X[", "T[")) and net != 0:
            raise AssertionError(f"Flow conservation violated at hub node {node_name}: net={net}.")

    leftover: dict[tuple[str, BloodGroup], int] = {}
    for h in state.hospitals:
        for g in BLOOD_GROUPS:
            key = (h, g)
            used_locally = sum(
                qty for (hi, dg, _), qty in local_subs.items() if hi == h and dg == g
            )
            exported = sum(qty for (hi, _, dg, _), qty in transfers.items() if hi == h and dg == g)
            leftover[key] = (
                residual.residual_inventory[key]
                - used_locally
                - exported
                + state.replenishment.get(key, 0)
            )

    costs = solution.scaled_costs
    tc = sum(costs.transport_costs[(i, j)] * qty for (i, j, _, _), qty in transfers.items())
    sc = sum(
        costs.substitution_penalties[(g, r)] * qty for (_, g, r), qty in local_subs.items()
    ) + sum(costs.substitution_penalties[(g, r)] * qty for (_, _, g, r), qty in transfers.items())
    objective = costs.lambda_s * sum(unmet.values()) + costs.lambda_t * tc + costs.lambda_p * sc

    if objective != solution.unperturbed_objective:
        raise AssertionError(
            f"Decoded objective {objective} disagrees with solver objective "
            f"{solution.unperturbed_objective}."
        )

    return Allocation(
        local_first=residual.local_exact_match,
        local_subs=local_subs,
        transfers=transfers,
        unmet=unmet,
        leftover=leftover,
        export_caps=export_caps,
        inflow_caps=inflow_caps,
        transport_cost=tc,
        substitution_cost=sc,
        objective=objective,
        lambda_s_used=costs.lambda_s,
        cost_scale=costs.cost_scale,
        weight_scale=costs.weight_scale,
    )


def verify_allocation_invariants(
    state: HospitalState,
    scenario: Scenario,
    rule: AccessRule,
    allocation: Allocation,
    profile: StrategyProfile | None = None,
) -> None:
    """Assert all mathematical invariants from PROJECT_OVERVIEW.md §8 and §12."""
    known_hospitals = set(state.hospitals)
    known_groups = set(BLOOD_GROUPS)
    expected_hg_keys = {(h, g) for h in state.hospitals for g in BLOOD_GROUPS}
    validated_profile = (
        validate_strategy_profile(state.hospitals, profile) if profile is not None else None
    )

    # 1. Key-membership checks across all allocation mappings
    for mapping_name, mapping in (
        ("local_first", allocation.local_first),
        ("unmet", allocation.unmet),
        ("leftover", allocation.leftover),
        ("export_caps", allocation.export_caps),
        ("inflow_caps", allocation.inflow_caps),
    ):
        for h, g in mapping:
            if h not in known_hospitals or g not in known_groups:
                raise AssertionError(
                    f"Allocation.{mapping_name} contains invalid key ({h!r}, {g!r})."
                )
        if set(mapping) != expected_hg_keys:
            missing = sorted(expected_hg_keys - set(mapping))
            raise AssertionError(f"Allocation.{mapping_name} is missing keys: {missing}.")

    for h, g, r in allocation.local_subs:
        if h not in known_hospitals or g not in known_groups or r not in known_groups:
            raise AssertionError(
                f"Allocation.local_subs contains invalid key ({h!r}, {g!r}, {r!r})."
            )
    for i, j, g, r in allocation.transfers:
        if (
            i not in known_hospitals
            or j not in known_hospitals
            or g not in known_groups
            or r not in known_groups
        ):
            raise AssertionError(
                f"Allocation.transfers contains invalid key ({i!r}, {j!r}, {g!r}, {r!r})."
            )

    # 2. Non-negativity, exact local-first match, and capacity bounds
    for h in state.hospitals:
        eff_commitment = (
            rule.effective_commitment(validated_profile[h])
            if validated_profile is not None
            else None
        )
        for g in BLOOD_GROUPS:
            key = (h, g)
            stock = state.inventory.get(key, 0)
            demand = scenario.demand.get(key, 0)
            expected_y0 = min(stock, demand)
            resid_stock = stock - expected_y0
            resid_demand = demand - expected_y0

            if allocation.local_first[key] != expected_y0:
                raise AssertionError(f"Local-first invariant failed at {key}.")
            if allocation.unmet[key] < 0:
                raise AssertionError(f"Negative unmet demand at {key}.")
            if allocation.leftover[key] < 0:
                raise AssertionError(f"Negative leftover inventory at {key}.")

            e_cap = allocation.export_caps[key]
            v_cap = allocation.inflow_caps[key]
            max_exportable = (
                max(0, resid_stock - state.reserve.get(key, 0)) if rule.transfers_allowed() else 0
            )
            max_inflow = resid_demand if rule.transfers_allowed() else 0
            if e_cap < 0 or e_cap > max_exportable:
                raise AssertionError(
                    f"Export cap {e_cap} at {key} out of valid range [0, {max_exportable}]."
                )
            if v_cap < 0 or v_cap > max_inflow:
                raise AssertionError(
                    f"Inflow cap {v_cap} at {key} out of valid range [0, {max_inflow}]."
                )
            if eff_commitment is not None:
                expected_e_cap = (
                    export_cap(eff_commitment, resid_stock, state.reserve.get(key, 0))
                    if rule.transfers_allowed()
                    else 0
                )
                expected_v_cap = rule.inflow_cap(eff_commitment, resid_demand)
                if e_cap != expected_e_cap:
                    raise AssertionError(
                        f"Export cap {e_cap} at {key} disagrees with expected {expected_e_cap}."
                    )
                if v_cap != expected_v_cap:
                    raise AssertionError(
                        f"Inflow cap {v_cap} at {key} disagrees with expected {expected_v_cap}."
                    )

    # 3. Compatibility and non-negativity of flows
    for (h, g, r), qty in allocation.local_subs.items():
        if qty < 0 or not compatible(g, r):
            raise AssertionError(f"Invalid local substitution ({h}, {g} -> {r}): {qty}.")
    for (i, j, g, r), qty in allocation.transfers.items():
        if not rule.transfers_allowed():
            raise AssertionError(
                f"Transfer ({i} -> {j}) occurred under non-sharing rule {rule.name}."
            )
        if i == j or qty < 0 or not compatible(g, r):
            raise AssertionError(f"Invalid transfer ({i} -> {j}, {g} -> {r}): {qty}.")

    # 4. Stock conservation (C1), export caps (C4), and reserve safety
    for h in state.hospitals:
        for g in BLOOD_GROUPS:
            key = (h, g)
            stock = state.inventory.get(key, 0)
            y0 = allocation.local_first[key]
            resid_stock = stock - y0
            local_sub_out = sum(
                qty for (hi, dg, _), qty in allocation.local_subs.items() if hi == h and dg == g
            )
            export_out = sum(
                qty for (hi, _, dg, _), qty in allocation.transfers.items() if hi == h and dg == g
            )
            if local_sub_out + export_out > resid_stock:
                raise AssertionError(f"Stock capacity violated at {key}.")
            if export_out > allocation.export_caps[key]:
                raise AssertionError(f"Export cap violated at {key}.")
            if export_out > max(0, resid_stock - state.reserve.get(key, 0)):
                raise AssertionError(f"Reserve constraint violated at {key}.")
            expected_leftover = (
                resid_stock - local_sub_out - export_out + state.replenishment.get(key, 0)
            )
            if allocation.leftover[key] != expected_leftover:
                raise AssertionError(f"Leftover conservation violated at {key}.")

    # 5. Demand balance (C2) and inflow caps (C5)
    for h in state.hospitals:
        for r in BLOOD_GROUPS:
            key = (h, r)
            demand = scenario.demand.get(key, 0)
            y0 = allocation.local_first[key]
            local_sub_in = sum(
                qty for (hi, _, rg), qty in allocation.local_subs.items() if hi == h and rg == r
            )
            transfer_in = sum(
                qty for (_, hj, _, rg), qty in allocation.transfers.items() if hj == h and rg == r
            )
            s_ir = allocation.unmet[key]
            if y0 + local_sub_in + transfer_in + s_ir != demand:
                raise AssertionError(f"Demand balance violated at {key}.")
            if transfer_in > allocation.inflow_caps[key]:
                raise AssertionError(f"Inflow cap violated at {key}.")


def clear(
    state: HospitalState,
    scenario: Scenario,
    a: StrategyProfile,
    rule: AccessRule,
    weights: Weights,
    *,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> Allocation:
    """Clear a single demand scenario under strategy profile ``a`` and access ``rule``."""
    profile = validate_strategy_profile(state.hospitals, a)
    residual = local_first(state, scenario)
    export_caps, inflow_caps = compute_caps(state, residual, profile, rule)
    solution = solve_min_cost_flow(
        state=state,
        residual=residual,
        export_caps=export_caps,
        inflow_caps=inflow_caps,
        rule=rule,
        weights=weights,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    )
    allocation = _decode_solution(state, residual, export_caps, inflow_caps, solution)
    verify_allocation_invariants(state, scenario, rule, allocation, profile=profile)
    return allocation


def allocation_canonical_json(allocation: Allocation) -> str:
    """Serialize an Allocation deterministically to canonical JSON."""
    payload = {
        "local_first": [[h, g, q] for (h, g), q in sorted(allocation.local_first.items())],
        "local_subs": [
            [h, g, r, q] for (h, g, r), q in sorted(allocation.local_subs.items()) if q != 0
        ],
        "transfers": [
            [i, j, g, r, q] for (i, j, g, r), q in sorted(allocation.transfers.items()) if q != 0
        ],
        "unmet": [[h, g, q] for (h, g), q in sorted(allocation.unmet.items())],
        "leftover": [[h, g, q] for (h, g), q in sorted(allocation.leftover.items())],
        "export_caps": [[h, g, q] for (h, g), q in sorted(allocation.export_caps.items())],
        "inflow_caps": [[h, g, q] for (h, g), q in sorted(allocation.inflow_caps.items())],
        "transport_cost": allocation.transport_cost,
        "substitution_cost": allocation.substitution_cost,
        "objective": allocation.objective,
        "lambda_s_used": allocation.lambda_s_used,
        "cost_scale": allocation.cost_scale,
        "weight_scale": allocation.weight_scale,
    }
    return json.dumps(payload, separators=(",", ":"), sort_keys=True)


def allocation_sha256(allocation: Allocation) -> str:
    """Return the SHA-256 hex digest of an Allocation's canonical JSON serialization."""
    return hashlib.sha256(allocation_canonical_json(allocation).encode("utf-8")).hexdigest()
