"""Edge-case, scaling, shortage-first, tie-breaking, and manual-check tests for allocator."""

from __future__ import annotations

from dataclasses import replace
from typing import Any, cast

import pytest

from vitallink_core.mechanisms.access_rules import (
    NoSharingAccess,
    OpenAccess,
    PooledAccess,
    ReciprocityAccess,
)
from vitallink_core.optimization.allocator import (
    allocation_sha256,
    clear,
    verify_allocation_invariants,
)
from vitallink_core.optimization.flow_network import (
    compute_shortage_first_lambda_s,
    scale_cost_to_int,
)
from vitallink_core.optimization.oracle_milp import solve_milp_oracle
from vitallink_core.types import HospitalState, Scenario, Weights


def test_edge_zero_demand() -> None:
    """Zero demand across all hospitals produces zero flows, unmet, and cost."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 10, ("B", "A+"): 8},
        reserve={("A", "O-"): 2},
        transport_cost={("A", "B"): 5, ("B", "A"): 5},
    )
    scenario = Scenario(demand={})
    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 2))

    assert sum(alloc.unmet.values()) == 0
    assert alloc.transfers == {}
    assert alloc.local_subs == {}
    assert alloc.leftover[("A", "O-")] == 10
    assert alloc.leftover[("B", "A+")] == 8
    assert alloc.objective == 0


def test_edge_zero_inventory() -> None:
    """Zero inventory across all hospitals makes all demand unmet."""
    state = HospitalState(hospitals=("A", "B"), inventory={})
    scenario = Scenario(demand={("A", "O+"): 4, ("B", "A-"): 7})
    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 2, lambda_s=100))

    assert alloc.unmet[("A", "O+")] == 4
    assert alloc.unmet[("B", "A-")] == 7
    assert alloc.transfers == {}
    assert sum(alloc.leftover.values()) == 0
    assert alloc.objective == 1100


def test_edge_reserve_larger_than_stock_yields_zero_export() -> None:
    """Reserve exceeding stock must produce export cap 0 and zero transfers."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 5, ("B", "O+"): 0},
        reserve={("A", "O+"): 12},
    )
    scenario = Scenario(demand={("A", "O+"): 0, ("B", "O+"): 5})
    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 1))

    assert alloc.export_caps[("A", "O+")] == 0
    assert alloc.transfers == {}
    assert alloc.unmet[("B", "O+")] == 5


def test_edge_all_zero_commitments_under_m1_and_m3_pool_comparison() -> None:
    """Under M1 with a=(0,0), no exports occur; M3-pool still pools with a=(1,1)."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 10, ("B", "O+"): 0},
        reserve={("A", "O+"): 0},
        transport_cost={("A", "B"): 3, ("B", "A"): 3},
    )
    scenario = Scenario(demand={("B", "O+"): 6})
    weights = Weights(lambda_t=1, lambda_p=1)

    alloc_m1_zero = clear(state, scenario, {"A": 0.0, "B": 0.0}, OpenAccess(), weights)
    assert alloc_m1_zero.transfers == {}
    assert alloc_m1_zero.unmet[("B", "O+")] == 6

    alloc_m3_pool = clear(state, scenario, {"A": 0.0, "B": 0.0}, PooledAccess(), weights)
    assert alloc_m3_pool.transfers == {("A", "B", "O+", "O+"): 6}
    assert alloc_m3_pool.unmet[("B", "O+")] == 0


def test_edge_single_hospital_local_substitution() -> None:
    """Single-hospital instance performs local substitution without transfers."""
    state = HospitalState(
        hospitals=("Solo",),
        inventory={("Solo", "O-"): 5, ("Solo", "O+"): 3},
        reserve={("Solo", "O-"): 2},
    )
    scenario = Scenario(demand={("Solo", "O+"): 6})
    alloc = clear(state, scenario, {"Solo": 1.0}, OpenAccess(), Weights(1, 2))

    assert alloc.local_first[("Solo", "O+")] == 3
    assert alloc.local_subs == {("Solo", "O-", "O+"): 3}
    assert alloc.transfers == {}
    assert alloc.unmet[("Solo", "O+")] == 0
    assert alloc.leftover[("Solo", "O-")] == 2


def test_edge_no_compatible_transfer_path() -> None:
    """Incompatible donor AB+ cannot serve O- demand even with full sharing."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "AB+"): 20},
        reserve={("A", "AB+"): 0},
    )
    scenario = Scenario(demand={("B", "O-"): 8})
    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 1))

    assert alloc.transfers == {}
    assert alloc.unmet[("B", "O-")] == 8


def test_edge_no_residual_demand_leaves_zero_transfers() -> None:
    """When local-first satisfies all demand, residual demand is zero and no transfers occur."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "A+"): 10, ("B", "A+"): 10},
        transport_cost={("A", "B"): 0, ("B", "A"): 0},
    )
    scenario = Scenario(demand={("A", "A+"): 4, ("B", "A+"): 7})
    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 1))

    assert alloc.transfers == {}
    assert sum(alloc.unmet.values()) == 0
    assert alloc.leftover[("A", "A+")] == 6
    assert alloc.leftover[("B", "A+")] == 3


def test_edge_m0_blocks_transfers_but_allows_local_substitution() -> None:
    """M0 removes inter-hospital transfers while still allowing local compatible matching."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 10, ("B", "O-"): 3},
        transport_cost={("A", "B"): 1, ("B", "A"): 1},
    )
    scenario = Scenario(demand={("B", "O+"): 5})
    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, NoSharingAccess(), Weights(1, 1))

    assert alloc.transfers == {}
    assert alloc.local_subs == {("B", "O-", "O+"): 3}
    assert alloc.unmet[("B", "O+")] == 2


def test_edge_shortage_first_beats_high_transport_cost() -> None:
    """Shortage-first bound forces serving patient even when transport cost c=100 is high."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 1},
        transport_cost={("A", "B"): 100, ("B", "A"): 100},
    )
    scenario = Scenario(demand={("B", "O+"): 1})

    # Naive lambda_s=10 (< bound 101) is rejected rather than leaving the patient unserved.
    with pytest.raises(ValueError, match="shortage-first bound"):
        clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 1, lambda_s=10))

    # Derived bound: 1 * (1 * 100 + 1 * 3) + 1 = 104 (p_max = 3 * kappa for O- -> AB+).
    derived_lambda_s = compute_shortage_first_lambda_s(1, 1, 100, 1, 3)
    assert derived_lambda_s == 104

    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), Weights(1, 1))
    assert alloc.lambda_s_used == 104
    assert alloc.transfers == {("A", "B", "O+", "O+"): 1}
    assert alloc.unmet[("B", "O+")] == 0
    assert alloc.transport_cost == 100
    assert alloc.objective == 100


def test_edge_zero_cost_transfers_and_deterministic_tie_breaking() -> None:
    """Multiple symmetric optimal suppliers produce identical allocations across repeated runs."""
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={("A", "O+"): 10, ("C", "O+"): 10},
        transport_cost={
            ("A", "B"): 0,
            ("C", "B"): 0,
            ("B", "A"): 0,
            ("B", "C"): 0,
            ("A", "C"): 0,
            ("C", "A"): 0,
        },
    )
    scenario = Scenario(demand={("B", "O+"): 10})
    weights = Weights(lambda_t=1, lambda_p=1, kappa=0)
    profile = {"A": 1.0, "B": 1.0, "C": 1.0}

    alloc1 = clear(state, scenario, profile, OpenAccess(), weights)
    alloc2 = clear(state, scenario, profile, OpenAccess(), weights)

    assert alloc1 == alloc2
    assert allocation_sha256(alloc1) == allocation_sha256(alloc2)
    assert alloc1.unmet[("B", "O+")] == 0
    assert alloc1.objective == 0


def test_edge_m1_equals_m2_at_full_commitments() -> None:
    """Manual check #5: M1 and M2 produce identical allocations when all a_j = 1."""
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={("A", "O-"): 12, ("A", "O+"): 10, ("C", "A+"): 9},
        reserve={("A", "O-"): 3, ("A", "O+"): 2},
        transport_cost={
            ("A", "B"): 4,
            ("B", "A"): 4,
            ("A", "C"): 7,
            ("C", "A"): 7,
            ("B", "C"): 5,
            ("C", "B"): 5,
        },
    )
    scenario = Scenario(demand={("B", "O+"): 14, ("B", "AB+"): 5, ("C", "A+"): 4})
    profile = {"A": 1.0, "B": 1.0, "C": 1.0}
    weights = Weights(lambda_t=1, lambda_p=2, kappa=1)

    alloc_m1 = clear(state, scenario, profile, OpenAccess(), weights)
    alloc_m2 = clear(state, scenario, profile, ReciprocityAccess(), weights)

    assert alloc_m1 == alloc_m2
    assert allocation_sha256(alloc_m1) == allocation_sha256(alloc_m2)


def test_manual_check_o_minus_not_used_for_o_plus_when_o_plus_available() -> None:
    """Manual check #2: identical O+ stock beats O- substitution both locally and via transfers."""
    # Case 1 (local + transfer): A has 10 O- and 10 O+; B has 6 O- and 6 O+.
    # B has demand 14 O+. With lambda_t=1, c=4, lambda_p=10, kappa=1:
    #   - Local O+ -> O+ (B's 6 units): cost 0
    #   - Transfer O+ -> O+ (A -> B, 8 units): cost 1 * 4 = 4
    #   - Local O- -> O+ (B's O-): cost 10 * 1 = 10 (> 4)
    #   - Transfer O- -> O+ (A -> B): cost 4 + 10 = 14 (> 4)
    # Neither B's O- nor A's O- is burned while A's identical O+ stock is available.
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={
            ("A", "O-"): 10,
            ("A", "O+"): 10,
            ("B", "O-"): 6,
            ("B", "O+"): 6,
        },
        reserve={("A", "O-"): 0, ("A", "O+"): 0},
        transport_cost={("A", "B"): 4, ("B", "A"): 4},
    )
    scenario = Scenario(demand={("B", "O+"): 14})
    weights = Weights(lambda_t=1, lambda_p=10, kappa=1)

    alloc = clear(state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), weights)

    assert alloc.local_first[("B", "O+")] == 6
    assert alloc.local_subs == {}
    assert alloc.transfers == {("A", "B", "O+", "O+"): 8}
    assert alloc.leftover[("B", "O-")] == 6
    assert alloc.leftover[("A", "O-")] == 10
    assert alloc.leftover[("A", "O+")] == 2
    assert alloc.unmet[("B", "O+")] == 0


def test_manual_check_hand_solved_two_hospital_two_group_instance() -> None:
    """Manual check #1: exact match against a hand-solved 2-hospital, 2-group (O-, O+) instance."""
    # Inputs:
    # A: I(O-)=8, I(O+)=4; M(O-)=2, M(O+)=1; q(O-)=2, q(O+)=4; rho(O-)=1
    # B: I(O-)=1, I(O+)=2; M=0; q(O-)=0, q(O+)=10
    # Step 0 local-first:
    #   A: y0(O-)=2 => I_hat(O-)=6, q_hat(O-)=0; y0(O+)=4 => I_hat(O+)=0, q_hat(O+)=0
    #   B: y0(O-)=0 => I_hat(O-)=1, q_hat(O-)=0; y0(O+)=2 => I_hat(O+)=0, q_hat(O+)=8
    # Export caps at a=(0.5, 1.0):
    #   A: E(O-) = floor(0.5 * (6 - 2)) = 2
    # Inflow caps under M1: V_B(O+) = 8
    # Optimal flow:
    #   B uses own 1 O- locally for O+ (cost lambda_p * p = 2 * 1 = 2)
    #   A exports 2 O- to B for O+ (cost lambda_t * 3 + lambda_p * 1 = 3 + 2 = 5 per unit => 10)
    #   Remaining unmet at B(O+) = 8 - 1 - 2 = 5
    #   Total TC = 2 * 3 = 6, SC = (1 + 2) * 1 = 3
    #   Min lambda_s = 8 * (1*3 + 2*1) + 1 = 41; use explicit lambda_s = 100
    #   Objective Z = 100*5 + 1*6 + 2*3 = 512
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 8, ("A", "O+"): 4, ("B", "O-"): 1, ("B", "O+"): 2},
        reserve={("A", "O-"): 2, ("A", "O+"): 1},
        transport_cost={("A", "B"): 3, ("B", "A"): 3},
        replenishment={("A", "O-"): 1},
    )
    scenario = Scenario(demand={("A", "O-"): 2, ("A", "O+"): 4, ("B", "O+"): 10})
    weights = Weights(lambda_t=1, lambda_p=2, lambda_s=100, kappa=1)

    alloc = clear(state, scenario, {"A": 0.5, "B": 1.0}, OpenAccess(), weights)
    oracle = solve_milp_oracle(state, scenario, {"A": 0.5, "B": 1.0}, OpenAccess(), weights)

    assert alloc.local_first[("A", "O-")] == 2
    assert alloc.local_first[("A", "O+")] == 4
    assert alloc.local_first[("B", "O+")] == 2
    assert alloc.export_caps[("A", "O-")] == 2
    assert alloc.local_subs == {("B", "O-", "O+"): 1}
    assert alloc.transfers == {("A", "B", "O-", "O+"): 2}
    assert alloc.unmet[("B", "O+")] == 5
    assert alloc.leftover[("A", "O-")] == 6 - 2 + 1  # 4 remaining + 1 replenishment = 5
    assert alloc.leftover[("B", "O-")] == 0
    assert alloc.transport_cost == 6
    assert alloc.substitution_cost == 3
    assert alloc.objective == 512
    assert oracle.objective == 512


def test_manual_check_raising_commitment_weakly_reduces_unmet_under_m1() -> None:
    """Manual check #4: raising a_A from 0 -> 0.5 -> 1 weakly reduces total unmet under M1."""
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={("A", "O-"): 15, ("C", "O+"): 5},
        reserve={("A", "O-"): 4, ("C", "O+"): 2},
        transport_cost={("A", "B"): 3, ("C", "B"): 2, ("B", "A"): 3, ("B", "C"): 2},
    )
    scenario = Scenario(demand={("B", "O+"): 16})
    weights = Weights(lambda_t=1, lambda_p=2, kappa=1)
    rule = OpenAccess()

    unmets = [
        sum(clear(state, scenario, {"A": a_a, "B": 0.0, "C": 0.5}, rule, weights).unmet.values())
        for a_a in (0.0, 0.5, 1.0)
    ]
    assert unmets[0] >= unmets[1] >= unmets[2]


def test_integer_cost_scaling_preserves_fractional_costs() -> None:
    """Fractional transport and penalty costs scale cleanly via Decimal without float drift."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 5},
        transport_cost={("A", "B"): 2.5, ("B", "A"): 2.5},
    )
    scenario = Scenario(demand={("B", "O+"): 3})
    weights = Weights(lambda_t=1.5, lambda_p=2, kappa=0.5)

    with pytest.raises(ValueError, match="cannot be represented as an exact integer"):
        scale_cost_to_int(2.5, 1, "transport_cost")

    alloc = clear(
        state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), weights, cost_scale=10, weight_scale=2
    )
    oracle = solve_milp_oracle(
        state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), weights, cost_scale=10, weight_scale=2
    )

    assert alloc.cost_scale == 10
    assert alloc.weight_scale == 2
    assert alloc.transport_cost == 3 * 25  # 75 (unscaled 7.5 * 10)
    assert alloc.substitution_cost == 3 * 5  # 15 (unscaled 1.5 * 10)
    assert alloc.objective == 3 * 75 + 4 * 15  # 285 (unscaled 14.25 * 20)
    assert oracle.objective == alloc.objective


def test_integer_cost_scaling_with_fractional_lambda_s_and_unscaling() -> None:
    """With cost_scale > 1, weight_scale > 1, and fractional lambda_s, all terms unscale cleanly."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 1},
        transport_cost={("A", "B"): 1.5, ("B", "A"): 1.5},
    )
    scenario = Scenario(demand={("B", "O+"): 2})
    weights = Weights(lambda_t=1.25, lambda_p=0.5, kappa=0.25, lambda_s=12.25)

    alloc = clear(
        state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), weights, cost_scale=20, weight_scale=4
    )
    oracle = solve_milp_oracle(
        state, scenario, {"A": 1.0, "B": 1.0}, OpenAccess(), weights, cost_scale=20, weight_scale=4
    )

    assert alloc.cost_scale == 20
    assert alloc.weight_scale == 4
    # 1 unit transferred A->B (O- -> O+): TC_orig = 1.5, SC_orig = 0.25, 1 unmet unit.
    assert alloc.transport_cost / alloc.cost_scale == pytest.approx(1.5)
    assert alloc.substitution_cost / alloc.cost_scale == pytest.approx(0.25)
    total_scale = alloc.cost_scale * alloc.weight_scale
    assert alloc.lambda_s_used / total_scale == pytest.approx(12.25)
    expected_unscaled_obj = 12.25 * 1 + 1.25 * 1.5 + 0.5 * 0.25  # 14.25
    assert alloc.objective / total_scale == pytest.approx(expected_unscaled_obj)
    assert oracle.objective == alloc.objective


def test_overflow_guard_rejects_excessive_perturbed_objective_and_bad_cost_range() -> None:
    """Overflow guard rejects total perturbed objective overflow and OR-Tools CheckCostRange."""
    # Case 1: Perturbed unit cost near 2^52 exceeds OR-Tools internal CheckCostRange on 3 hospitals
    # well before a naive single-arc * total_supply_bound check (2^52 * 2 < 2^62 - 1).
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={("A", "O+"): 1},
        transport_cost={("A", "B"): 1, ("B", "A"): 1},
    )
    scenario = Scenario(demand={("B", "O+"): 1})
    with pytest.raises(OverflowError):
        clear(
            state,
            scenario,
            {"A": 1.0, "B": 1.0, "C": 0.0},
            OpenAccess(),
            Weights(lambda_t=1, lambda_p=1, lambda_s=1 << 52),
        )

    # Case 2: Network aggregate flow (3 * I_hat + q_hat) * max_perturbed_cost > int64_max_safe.
    big_inv_state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 10_000},
        transport_cost={("A", "B"): 1, ("B", "A"): 1},
    )
    big_dem_scenario = Scenario(demand={("B", "O+"): 1})
    with pytest.raises(OverflowError):
        clear(
            big_inv_state,
            big_dem_scenario,
            {"A": 1.0, "B": 1.0},
            OpenAccess(),
            Weights(lambda_t=1, lambda_p=1, lambda_s=1 << 45),
        )


def test_invariant_verifier_raises_on_corrupted_allocation() -> None:
    """verify_allocation_invariants rejects incompatible flows, bad keys, and inflated caps."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O+"): 10},
        reserve={("A", "O+"): 4},
    )
    scenario = Scenario(demand={("B", "O+"): 5})
    rule = ReciprocityAccess()
    profile = {"A": 1.0, "B": 0.5}
    alloc = clear(state, scenario, profile, rule, Weights(1, 1))

    # 1. Incompatible transfer
    with pytest.raises(AssertionError, match="Invalid transfer"):
        verify_allocation_invariants(
            state, scenario, rule, replace(alloc, transfers={("A", "B", "AB+", "O-"): 1})
        )

    # 2. Unknown hospital ID in transfers
    with pytest.raises(AssertionError, match="invalid key"):
        verify_allocation_invariants(
            state, scenario, rule, replace(alloc, transfers={("UNKNOWN", "B", "O+", "O+"): 1})
        )

    # 3. Invalid blood group in local_subs
    bad_group = cast(Any, "Kell")
    with pytest.raises(AssertionError, match="invalid key"):
        verify_allocation_invariants(
            state, scenario, rule, replace(alloc, local_subs={("A", bad_group, "O+"): 1})
        )

    # 4. Inflated export_cap exceeding exportable surplus (10 - 4 = 6)
    bad_export_caps = dict(alloc.export_caps)
    bad_export_caps[("A", "O+")] = 7
    with pytest.raises(AssertionError, match="Export cap"):
        verify_allocation_invariants(
            state, scenario, rule, replace(alloc, export_caps=bad_export_caps)
        )

    # 5. Inflated inflow_cap exceeding residual demand (5)
    bad_inflow_caps = dict(alloc.inflow_caps)
    bad_inflow_caps[("B", "O+")] = 6
    with pytest.raises(AssertionError, match="Inflow cap"):
        verify_allocation_invariants(
            state, scenario, rule, replace(alloc, inflow_caps=bad_inflow_caps)
        )

    # 6. Mechanism profile cap mismatch (inflow cap = 5 instead of floor(0.5 * 5) = 2)
    mismatched_inflow = dict(alloc.inflow_caps)
    mismatched_inflow[("B", "O+")] = 5
    with pytest.raises(AssertionError, match="disagrees with expected"):
        verify_allocation_invariants(
            state,
            scenario,
            rule,
            replace(alloc, inflow_caps=mismatched_inflow),
            profile=profile,
        )
