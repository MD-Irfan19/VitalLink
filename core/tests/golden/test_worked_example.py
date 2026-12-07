"""Golden fixture validation and Phase 2 solver acceptance tests."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from vitallink_core.config import BloodGroup
from vitallink_core.mechanisms.access_rules import OpenAccess, ReciprocityAccess, export_cap
from vitallink_core.optimization.allocator import clear
from vitallink_core.optimization.local_first import local_first
from vitallink_core.types import HospitalState, Scenario, Weights

FIXTURE_PATH = Path(__file__).resolve().parent / "worked_example.json"


def _load_worked_example() -> dict[str, Any]:
    data: dict[str, Any] = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    return data


def _build_worked_example_state_and_scenario() -> tuple[HospitalState, Scenario, Weights]:
    fixture = _load_worked_example()
    inputs = fixture["inputs"]
    hospitals: tuple[str, ...] = tuple(str(h) for h in fixture["hospitals"])
    group: BloodGroup = "O+"
    inventory: dict[tuple[str, BloodGroup], int] = {
        (h, group): int(inputs["inventory"][h]["O+"]) for h in hospitals
    }
    reserve: dict[tuple[str, BloodGroup], int] = {
        (h, group): int(inputs["reserve"][h]["O+"]) for h in hospitals
    }
    demand: dict[tuple[str, BloodGroup], int] = {
        (h, group): int(inputs["demand"][h]["O+"]) for h in hospitals
    }
    state = HospitalState(hospitals=hospitals, inventory=inventory, reserve=reserve)
    scenario = Scenario(demand=demand, probability=1.0)
    weights = Weights(lambda_t=1, lambda_p=1, kappa=1)
    return state, scenario, weights


def test_worked_example_fixture_loads_successfully() -> None:
    """The golden worked-example JSON exists, parses cleanly, and has core metadata."""
    fixture = _load_worked_example()

    assert fixture["schema_version"] == "1.0"
    assert fixture["blood_groups"] == ["O+"]
    assert fixture["hospitals"] == ["A", "B", "C"]
    assert "equilibrium" not in " ".join(fixture.get("title", "").lower().split())


def test_worked_example_inputs_and_residuals_match_spec() -> None:
    """Verify exact inputs, local-first residuals, and export caps from PROJECT_OVERVIEW §11."""
    fixture = _load_worked_example()

    assert fixture["inputs"] == {
        "inventory": {"A": {"O+": 30}, "B": {"O+": 5}, "C": {"O+": 15}},
        "demand": {"A": {"O+": 10}, "B": {"O+": 20}, "C": {"O+": 12}},
        "reserve": {"A": {"O+": 8}, "B": {"O+": 0}, "C": {"O+": 5}},
    }

    assert fixture["expected_local_first"] == {
        "local_exact_match": {"A": {"O+": 10}, "B": {"O+": 5}, "C": {"O+": 12}},
        "residual_inventory": {"A": {"O+": 20}, "B": {"O+": 0}, "C": {"O+": 3}},
        "residual_demand": {"A": {"O+": 0}, "B": {"O+": 15}, "C": {"O+": 0}},
    }

    assert fixture["expected_export_caps_at_full_sharing"] == {
        "sharing_level": 1,
        "export_caps": {"A": {"O+": 12}, "B": {"O+": 0}, "C": {"O+": 0}},
    }


def test_worked_example_open_access_reference_values() -> None:
    """Verify open-access (M1) expected unmet demand at B is (15, 9, 3)."""
    fixture = _load_worked_example()
    open_access = fixture["cases"]["open_access"]

    assert open_access["mechanism"] == "M1"
    entries = open_access["entries"]
    assert [(e["sharing_levels"]["A"], e["expected_unmet_demand_at_B"]) for e in entries] == [
        (0, 15),
        (0.5, 9),
        (1, 3),
    ]
    assert [(e["export_caps"]["A"], e["expected_units_received_at_B"]) for e in entries] == [
        (0, 0),
        (6, 6),
        (12, 12),
    ]


def test_worked_example_reciprocity_reference_values() -> None:
    """Verify reciprocity (M2, a_A=1) expected unmet demand at B is (15, 8, 3)."""
    fixture = _load_worked_example()
    reciprocity = fixture["cases"]["reciprocity"]

    assert reciprocity["mechanism"] == "M2"
    assert reciprocity["fixed_sharing_levels"] == {"A": 1}
    entries = reciprocity["entries"]
    assert [(e["sharing_levels"]["B"], e["expected_unmet_demand_at_B"]) for e in entries] == [
        (0, 15),
        (0.5, 8),
        (1, 3),
    ]
    assert [(e["inflow_caps"]["B"], e["expected_units_received_at_B"]) for e in entries] == [
        (0, 0),
        (7, 7),
        (15, 12),
    ]


def test_solver_reproduces_worked_example_local_first() -> None:
    """Acceptance test for Phase 2 local-first step and full-sharing export caps."""
    fixture = _load_worked_example()
    state, scenario, _ = _build_worked_example_state_and_scenario()

    res = local_first(state, scenario)
    expected_lf = fixture["expected_local_first"]
    for h in state.hospitals:
        assert res.local_exact_match[(h, "O+")] == expected_lf["local_exact_match"][h]["O+"]
        assert res.residual_inventory[(h, "O+")] == expected_lf["residual_inventory"][h]["O+"]
        assert res.residual_demand[(h, "O+")] == expected_lf["residual_demand"][h]["O+"]

    expected_caps = fixture["expected_export_caps_at_full_sharing"]["export_caps"]
    for h in state.hospitals:
        cap = export_cap(1.0, res.residual_inventory[(h, "O+")], state.reserve.get((h, "O+"), 0))
        assert cap == expected_caps[h]["O+"]


def test_solver_reproduces_worked_example_open_access() -> None:
    """Acceptance test for Phase 2 allocator under M1 open access (unmet at B: 15, 9, 3)."""
    fixture = _load_worked_example()
    state, scenario, weights = _build_worked_example_state_and_scenario()
    rule = OpenAccess()

    for entry in fixture["cases"]["open_access"]["entries"]:
        profile = {h: float(entry["sharing_levels"][h]) for h in state.hospitals}
        alloc = clear(state, scenario, profile, rule, weights)

        for h in state.hospitals:
            assert alloc.export_caps[(h, "O+")] == entry["export_caps"][h]
            assert alloc.inflow_caps[(h, "O+")] == entry["inflow_caps"][h]

        received_at_b = sum(
            qty for (_, dst, _, r), qty in alloc.transfers.items() if dst == "B" and r == "O+"
        )
        assert received_at_b == entry["expected_units_received_at_B"]
        assert alloc.unmet[("B", "O+")] == entry["expected_unmet_demand_at_B"]


def test_solver_reproduces_worked_example_reciprocity() -> None:
    """Acceptance test for Phase 2 allocator under M2 reciprocity (unmet at B: 15, 8, 3)."""
    fixture = _load_worked_example()
    state, scenario, weights = _build_worked_example_state_and_scenario()
    rule = ReciprocityAccess()

    for entry in fixture["cases"]["reciprocity"]["entries"]:
        profile = {h: float(entry["sharing_levels"][h]) for h in state.hospitals}
        alloc = clear(state, scenario, profile, rule, weights)

        for h in state.hospitals:
            assert alloc.export_caps[(h, "O+")] == entry["export_caps"][h]
            assert alloc.inflow_caps[(h, "O+")] == entry["inflow_caps"][h]

        received_at_b = sum(
            qty for (_, dst, _, r), qty in alloc.transfers.items() if dst == "B" and r == "O+"
        )
        assert received_at_b == entry["expected_units_received_at_B"]
        assert alloc.unmet[("B", "O+")] == entry["expected_unmet_demand_at_B"]
