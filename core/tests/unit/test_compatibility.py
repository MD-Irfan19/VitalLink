"""Unit, theorem (T1-T7), oracle matrix, penalty, and derivation tests for Model 1."""

from __future__ import annotations

import json
import math
from typing import Any, get_args

import pytest

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.logic.compatibility import (
    ANTIGEN_UNIVERSE,
    CompatibilityDerivation,
    antigens,
    compat_matrix,
    compatible,
    derivation,
    substitution_penalty,
)

# Independent ABO/Rh PRBC compatibility oracle in canonical ordering:
# (O-, O+, A-, A+, B-, B+, AB-, AB+).
# Rows = donors (g), Columns = recipients (r).
# Verified independently against ABO/Rh transfusion rules and the Hasse lattice in
# docs/PROJECT_OVERVIEW.md (Section 7, Model 1).
REFERENCE_COMPAT_MATRIX: dict[BloodGroup, dict[BloodGroup, bool]] = {
    "O-": {
        "O-": True,
        "O+": True,
        "A-": True,
        "A+": True,
        "B-": True,
        "B+": True,
        "AB-": True,
        "AB+": True,
    },
    "O+": {
        "O-": False,
        "O+": True,
        "A-": False,
        "A+": True,
        "B-": False,
        "B+": True,
        "AB-": False,
        "AB+": True,
    },
    "A-": {
        "O-": False,
        "O+": False,
        "A-": True,
        "A+": True,
        "B-": False,
        "B+": False,
        "AB-": True,
        "AB+": True,
    },
    "A+": {
        "O-": False,
        "O+": False,
        "A-": False,
        "A+": True,
        "B-": False,
        "B+": False,
        "AB-": False,
        "AB+": True,
    },
    "B-": {
        "O-": False,
        "O+": False,
        "A-": False,
        "A+": False,
        "B-": True,
        "B+": True,
        "AB-": True,
        "AB+": True,
    },
    "B+": {
        "O-": False,
        "O+": False,
        "A-": False,
        "A+": False,
        "B-": False,
        "B+": True,
        "AB-": False,
        "AB+": True,
    },
    "AB-": {
        "O-": False,
        "O+": False,
        "A-": False,
        "A+": False,
        "B-": False,
        "B+": False,
        "AB-": True,
        "AB+": True,
    },
    "AB+": {
        "O-": False,
        "O+": False,
        "A-": False,
        "A+": False,
        "B-": False,
        "B+": False,
        "AB-": False,
        "AB+": True,
    },
}

# Direct edges of the Mermaid Hasse diagram in docs/PROJECT_OVERVIEW.md (Section 7, Model 1).
HASSE_DIRECT_EDGES: tuple[tuple[BloodGroup, BloodGroup], ...] = (
    ("O-", "O+"),
    ("O-", "A-"),
    ("O-", "B-"),
    ("O+", "A+"),
    ("O+", "B+"),
    ("A-", "A+"),
    ("A-", "AB-"),
    ("B-", "B+"),
    ("B-", "AB-"),
    ("A+", "AB+"),
    ("B+", "AB+"),
    ("AB-", "AB+"),
)


def _reflexive_transitive_closure(
    nodes: tuple[BloodGroup, ...],
    edges: tuple[tuple[BloodGroup, BloodGroup], ...],
) -> dict[BloodGroup, dict[BloodGroup, bool]]:
    """Compute reflexive-transitive closure over Hasse diagram edges via Warshall."""
    reach: dict[BloodGroup, dict[BloodGroup, bool]] = {
        u: {v: (u == v) for v in nodes} for u in nodes
    }
    for u, v in edges:
        reach[u][v] = True
    for k in nodes:
        for i in nodes:
            if reach[i][k]:
                for j in nodes:
                    if reach[k][j]:
                        reach[i][j] = True
    return reach


# ---------------------------------------------------------------------------
# Antigen sets & matrix structure
# ---------------------------------------------------------------------------


def test_antigen_universe_and_group_mappings() -> None:
    """All 8 blood groups map uniquely to immutable subsets of {A, B, RhD}."""
    assert set(ANTIGEN_UNIVERSE) == {"A", "B", "RhD"}
    assert set(get_args(BloodGroup)) == set(BLOOD_GROUPS)
    assert len(BLOOD_GROUPS) == 8

    expected: dict[BloodGroup, frozenset[str]] = {
        "O-": frozenset(),
        "O+": frozenset({"RhD"}),
        "A-": frozenset({"A"}),
        "A+": frozenset({"A", "RhD"}),
        "B-": frozenset({"B"}),
        "B+": frozenset({"B", "RhD"}),
        "AB-": frozenset({"A", "B"}),
        "AB+": frozenset({"A", "B", "RhD"}),
    }

    seen_sets: set[frozenset[str]] = set()
    for group in BLOOD_GROUPS:
        ant_set = antigens(group)
        assert isinstance(ant_set, frozenset)
        assert ant_set <= ANTIGEN_UNIVERSE
        assert ant_set == expected[group]
        seen_sets.add(ant_set)

    assert len(seen_sets) == 8


@pytest.mark.parametrize("bad_group", ["", "O", "AB", "o-", "A1+", "Kell", None, 42])
def test_invalid_blood_group_is_rejected(bad_group: Any) -> None:
    """Invalid blood groups raise clear ValueError across all public functions."""
    with pytest.raises(ValueError, match="Invalid blood group"):
        antigens(bad_group)
    with pytest.raises(ValueError, match="Invalid blood group"):
        compatible(bad_group, "AB+")
    with pytest.raises(ValueError, match="Invalid blood group"):
        compatible("O-", bad_group)
    with pytest.raises(ValueError, match="Invalid blood group"):
        substitution_penalty(bad_group, "AB+", 1)
    with pytest.raises(ValueError, match="Invalid blood group"):
        derivation(bad_group, "AB+")


def test_compat_matrix_dimensions_and_ordering() -> None:
    """Derived matrix is 8x8 with canonical donor rows and recipient columns."""
    matrix = compat_matrix()

    assert tuple(matrix.keys()) == BLOOD_GROUPS
    assert len(matrix) == 8
    for donor in BLOOD_GROUPS:
        row = matrix[donor]
        assert tuple(row.keys()) == BLOOD_GROUPS
        assert len(row) == 8


def test_derived_matrix_matches_independent_reference_matrix() -> None:
    """Derived matrix matches both the independent reference table and Hasse closure."""
    derived = compat_matrix()
    hasse_closure = _reflexive_transitive_closure(BLOOD_GROUPS, HASSE_DIRECT_EDGES)

    assert derived == REFERENCE_COMPAT_MATRIX
    assert derived == hasse_closure


# ---------------------------------------------------------------------------
# Theorem verification: T1 - T7 (PROJECT_OVERVIEW.md Section 7, Model 1)
# ---------------------------------------------------------------------------


def test_t1_reflexivity_over_all_64_pairs() -> None:
    """T1: Compat(g, g) holds (checked across all 64 pairs with g == r implication)."""
    for g in BLOOD_GROUPS:
        for r in BLOOD_GROUPS:
            if g == r:
                assert compatible(g, r) is True


def test_t2_transitivity_over_all_512_triples() -> None:
    """T2: Compat(g, h) and Compat(h, r) => Compat(g, r) for all 512 triples."""
    triples_checked = 0
    for g in BLOOD_GROUPS:
        for h in BLOOD_GROUPS:
            for r in BLOOD_GROUPS:
                triples_checked += 1
                if compatible(g, h) and compatible(h, r):
                    assert compatible(g, r) is True
    assert triples_checked == 512


def test_t3_antisymmetry_over_all_64_pairs() -> None:
    """T3: Compat(g, r) and Compat(r, g) => g == r for all 64 pairs."""
    pairs_checked = 0
    for g in BLOOD_GROUPS:
        for r in BLOOD_GROUPS:
            pairs_checked += 1
            if compatible(g, r) and compatible(r, g):
                assert g == r
    assert pairs_checked == 64


def test_t4_o_negative_is_universal_donor() -> None:
    """T4: For every recipient r, Compat('O-', r) is True and O- row is all True."""
    matrix = compat_matrix()
    assert antigens("O-") == frozenset()
    for recipient in BLOOD_GROUPS:
        assert compatible("O-", recipient) is True
        assert matrix["O-"][recipient] is True
    assert sum(matrix["O-"].values()) == 8


def test_t5_ab_positive_is_universal_recipient() -> None:
    """T5: For every donor g, Compat(g, 'AB+') is True and AB+ column is all True."""
    matrix = compat_matrix()
    assert antigens("AB+") == ANTIGEN_UNIVERSE
    for donor in BLOOD_GROUPS:
        assert compatible(donor, "AB+") is True
        assert matrix[donor]["AB+"] is True
    assert sum(matrix[donor]["AB+"] for donor in BLOOD_GROUPS) == 8


def test_t6_rh_negative_patients_never_receive_rh_positive_units() -> None:
    """T6: If RhD in Ant(g) and Compat(g, r), then RhD in Ant(r); no Rh+ -> Rh- transfer."""
    for donor in BLOOD_GROUPS:
        for recipient in BLOOD_GROUPS:
            if "RhD" in antigens(donor) and compatible(donor, recipient):
                assert "RhD" in antigens(recipient)
            if donor.endswith("+") and recipient.endswith("-"):
                assert compatible(donor, recipient) is False


def test_t7_exactly_27_compatible_pairs() -> None:
    """T7: Derived 8x8 compatibility matrix contains exactly 27 True entries."""
    matrix = compat_matrix()
    true_count = sum(
        1 for donor in BLOOD_GROUPS for recipient in BLOOD_GROUPS if matrix[donor][recipient]
    )
    assert true_count == 27


# ---------------------------------------------------------------------------
# Substitution penalties
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("kappa", [1, 2, 0.5, 1.75])
def test_substitution_penalty_formulas(kappa: int | float) -> None:
    """Verify O- -> AB+ = 3*kappa, O+ -> A+ = kappa, identical = 0, incompatible = None."""
    assert substitution_penalty("O-", "AB+", kappa) == pytest.approx(3 * kappa)
    assert substitution_penalty("O+", "A+", kappa) == pytest.approx(kappa)
    assert substitution_penalty("A+", "A+", kappa) == 0
    assert substitution_penalty("A+", "O-", kappa) is None


def test_substitution_penalty_unit_kappa() -> None:
    """Verify exact integer outputs for kappa = 1."""
    assert substitution_penalty("O-", "AB+", 1) == 3
    assert substitution_penalty("O+", "A+", 1) == 1
    assert substitution_penalty("A+", "A+", 1) == 0
    assert substitution_penalty("B+", "A+", 1) is None


def test_substitution_penalty_zero_kappa() -> None:
    """Verify kappa = 0 produces 0 for compatible pairs and None for incompatible pairs."""
    for donor in BLOOD_GROUPS:
        for recipient in BLOOD_GROUPS:
            penalty = substitution_penalty(donor, recipient, 0)
            if REFERENCE_COMPAT_MATRIX[donor][recipient]:
                assert penalty == 0
            else:
                assert penalty is None


@pytest.mark.parametrize(
    "bad_kappa",
    [-1, -0.01, True, False, float("nan"), float("inf"), float("-inf"), "1"],
    ids=repr,
)
def test_substitution_penalty_rejects_invalid_kappa(bad_kappa: Any) -> None:
    """Negative, boolean, non-finite, and non-numeric kappa values must be rejected."""
    with pytest.raises(ValueError, match="kappa"):
        substitution_penalty("O-", "AB+", bad_kappa)
    with pytest.raises(ValueError, match="kappa"):
        substitution_penalty("A+", "A+", bad_kappa)
    with pytest.raises(ValueError, match="kappa"):
        substitution_penalty("A+", "O-", bad_kappa)


def test_substitution_penalty_distinguishes_zero_from_incompatible() -> None:
    """Identical compatible pairs yield 0, whereas incompatible pairs yield None."""
    for group in BLOOD_GROUPS:
        assert substitution_penalty(group, group, 5) == 0
        assert substitution_penalty(group, group, 5) is not None
    assert math.isfinite(0)
    assert substitution_penalty("AB+", "O-", 5) is None


# ---------------------------------------------------------------------------
# Derivation traces
# ---------------------------------------------------------------------------


def test_derivation_a_pos_to_o_neg() -> None:
    """A+ to O- derivation trace identifies A and RhD as missing antigens."""
    trace = derivation("A+", "O-")

    assert isinstance(trace, CompatibilityDerivation)
    assert trace.donor == "A+"
    assert trace.recipient == "O-"
    assert trace.donor_antigens == frozenset({"A", "RhD"})
    assert trace.recipient_antigens == frozenset()
    assert trace.missing_antigens == frozenset({"A", "RhD"})
    assert trace.compatible is False

    serialized = json.dumps(trace.to_dict())
    parsed = json.loads(serialized)
    assert parsed == {
        "donor": "A+",
        "recipient": "O-",
        "donor_antigens": ["A", "RhD"],
        "recipient_antigens": [],
        "missing_antigens": ["A", "RhD"],
        "compatible": False,
    }


def test_derivation_all_64_pairs() -> None:
    """Every donor-recipient pair produces a valid, consistent derivation trace."""
    for donor in BLOOD_GROUPS:
        for recipient in BLOOD_GROUPS:
            trace = derivation(donor, recipient)
            expected_compat = REFERENCE_COMPAT_MATRIX[donor][recipient]

            assert trace.donor == donor
            assert trace.recipient == recipient
            assert trace.donor_antigens == antigens(donor)
            assert trace.recipient_antigens == antigens(recipient)
            assert trace.compatible is expected_compat

            if expected_compat:
                assert trace.missing_antigens == frozenset()
            else:
                expected_missing = antigens(donor) - antigens(recipient)
                assert trace.missing_antigens == expected_missing
                assert len(trace.missing_antigens) > 0
