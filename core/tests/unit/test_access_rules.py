"""Unit tests for Step 0 local-first allocation and access-rule mechanisms."""

from __future__ import annotations

import pytest

from vitallink_core.mechanisms.access_rules import (
    NoSharingAccess,
    OpenAccess,
    PooledAccess,
    ReciprocityAccess,
    export_cap,
    get_access_rule,
)
from vitallink_core.optimization.local_first import local_first
from vitallink_core.types import HospitalState, Scenario


def test_local_first_exact_match_and_residuals() -> None:
    """Local-first allocates min(I, q) identically per group without substitution."""
    state = HospitalState(
        hospitals=("A", "B"),
        inventory={("A", "O-"): 10, ("A", "O+"): 0, ("B", "O+"): 5},
        reserve={("A", "O-"): 8},
    )
    scenario = Scenario(demand={("A", "O-"): 4, ("A", "O+"): 6, ("B", "O+"): 12})

    res = local_first(state, scenario)

    # A has 10 O- and 0 O+; exact match serves 4 O-, leaving 6 O- stock and 6 O+ demand.
    assert res.local_exact_match[("A", "O-")] == 4
    assert res.residual_inventory[("A", "O-")] == 6
    assert res.residual_demand[("A", "O-")] == 0
    assert res.local_exact_match[("A", "O+")] == 0
    assert res.residual_inventory[("A", "O+")] == 0
    assert res.residual_demand[("A", "O+")] == 6
    assert res.local_exact_match[("B", "O+")] == 5
    assert res.residual_inventory[("B", "O+")] == 0
    assert res.residual_demand[("B", "O+")] == 7


def test_local_first_zero_stock_and_zero_demand() -> None:
    """Zero stock and zero demand yield zero local matches and zero residuals."""
    state = HospitalState(hospitals=("A",), inventory={("A", "A+"): 0})
    scenario = Scenario(demand={("A", "A+"): 0})
    res = local_first(state, scenario)

    assert all(v == 0 for v in res.local_exact_match.values())
    assert all(v == 0 for v in res.residual_inventory.values())
    assert all(v == 0 for v in res.residual_demand.values())


def test_local_first_reserve_never_blocks_own_patients() -> None:
    """Manual check #3: demand 15, stock 20, reserve 8 serves all 15 own patients."""
    state = HospitalState(
        hospitals=("A",),
        inventory={("A", "O+"): 20},
        reserve={("A", "O+"): 8},
    )
    scenario = Scenario(demand={("A", "O+"): 15})
    res = local_first(state, scenario)

    assert res.local_exact_match[("A", "O+")] == 15
    assert res.residual_inventory[("A", "O+")] == 5
    assert res.residual_demand[("A", "O+")] == 0
    assert export_cap(1.0, res.residual_inventory[("A", "O+")], state.reserve[("A", "O+")]) == 0


def test_export_cap_floor_and_reserve_rules() -> None:
    """Verify floor rounding, zero commitment, and reserve > residual stock."""
    assert export_cap(0.0, 20, 5) == 0
    assert export_cap(0.5, 20, 5) == 7  # floor(0.5 * 15) = 7, not rounded to 8
    assert export_cap(1.0, 20, 5) == 15
    assert export_cap(1.0, 3, 5) == 0  # reserve > residual stock => 0
    assert export_cap(0.5, 0, 10) == 0


def test_access_rules_inflow_and_effective_commitments() -> None:
    """Verify M0, M1, M2, and M3-pool access-rule interfaces."""
    m0 = NoSharingAccess()
    m1 = OpenAccess()
    m2 = ReciprocityAccess()
    m3 = PooledAccess()

    assert m0.transfers_allowed() is False
    assert m0.inflow_cap(1.0, 15) == 0
    assert m0.effective_commitment(1.0) == 0.0

    assert m1.transfers_allowed() is True
    assert m1.inflow_cap(0.0, 15) == 15
    assert m1.effective_commitment(0.5) == 0.5

    assert m2.transfers_allowed() is True
    assert m2.inflow_cap(0.0, 15) == 0
    assert m2.inflow_cap(0.5, 15) == 7
    assert m2.inflow_cap(1.0, 15) == 15

    assert m3.transfers_allowed() is True
    assert m3.inflow_cap(0.0, 15) == 15
    assert m3.effective_commitment(0.0) == 1.0

    assert get_access_rule("M0").name == "M0"
    assert get_access_rule("M1").name == "M1"
    assert get_access_rule("M2").name == "M2"
    assert get_access_rule("M3-pool").name == "M3-pool"
    with pytest.raises(ValueError, match="Unsupported"):
        get_access_rule("M99")
