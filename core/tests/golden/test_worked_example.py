"""Golden fixture validation and Phase 2 solver acceptance stubs."""

from __future__ import annotations

import importlib
import json
from pathlib import Path
from typing import Any

import pytest

FIXTURE_PATH = Path(__file__).resolve().parent / "worked_example.json"


def _load_worked_example() -> dict[str, Any]:
    data: dict[str, Any] = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    return data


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


@pytest.mark.xfail(
    reason="Phase 0 gate: local-first solver is not implemented until Phase 2.",
    raises=(AttributeError, ImportError, NotImplementedError),
    strict=True,
)
def test_solver_reproduces_worked_example_local_first() -> None:
    """Acceptance test for Phase 2 local-first step against golden residuals."""
    _load_worked_example()
    local_first_mod = importlib.import_module("vitallink_core.optimization.local_first")
    _local_first_fn = local_first_mod.local_first
    raise AssertionError("Expected local_first symbol to be missing in Phase 0.")


@pytest.mark.xfail(
    reason="Phase 0 gate: min-cost flow allocator (M1 open access) not implemented until Phase 2.",
    raises=(AttributeError, ImportError, NotImplementedError),
    strict=True,
)
def test_solver_reproduces_worked_example_open_access() -> None:
    """Acceptance test for Phase 2 allocator under M1 open access (unmet at B: 15, 9, 3)."""
    _load_worked_example()
    allocator_mod = importlib.import_module("vitallink_core.optimization.allocator")
    _clear_fn = allocator_mod.clear
    raise AssertionError("Expected clear symbol to be missing in Phase 0.")


@pytest.mark.xfail(
    reason="Phase 0 gate: min-cost flow allocator (M2 reciprocity) not implemented until Phase 2.",
    raises=(AttributeError, ImportError, NotImplementedError),
    strict=True,
)
def test_solver_reproduces_worked_example_reciprocity() -> None:
    """Acceptance test for Phase 2 allocator under M2 reciprocity (unmet at B: 15, 8, 3)."""
    _load_worked_example()
    access_mod = importlib.import_module("vitallink_core.mechanisms.access_rules")
    _reciprocity_cls = access_mod.ReciprocityAccess
    raise AssertionError("Expected ReciprocityAccess symbol to be missing in Phase 0.")
