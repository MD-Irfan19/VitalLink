"""Predicate-logic ABO/Rh blood-group compatibility engine (Model 1).

Compatibility is derived exclusively from the antigen-set subset relation over
the antigen universe U = {"A", "B", "RhD"} as specified in
``docs/PROJECT_OVERVIEW.md`` (Section 7, Model 1):

    Compat(g, r)  <=>  Ant(g) <= Ant(r)
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal

from vitallink_core.config import BLOOD_GROUPS, BloodGroup

Antigen = Literal["A", "B", "RhD"]

ANTIGEN_UNIVERSE: frozenset[Antigen] = frozenset({"A", "B", "RhD"})

# Authoritative mapping between the 8 ABO/Rh blood groups and their antigen sets.
_ANTIGEN_SETS: dict[BloodGroup, frozenset[Antigen]] = {
    "O-": frozenset(),
    "O+": frozenset({"RhD"}),
    "A-": frozenset({"A"}),
    "A+": frozenset({"A", "RhD"}),
    "B-": frozenset({"B"}),
    "B+": frozenset({"B", "RhD"}),
    "AB-": frozenset({"A", "B"}),
    "AB+": frozenset({"A", "B", "RhD"}),
}

_ANTIGEN_DISPLAY_ORDER: dict[Antigen, int] = {"A": 0, "B": 1, "RhD": 2}


@dataclass(frozen=True)
class CompatibilityDerivation:
    """Structured predicate-logic derivation trace for a donor-recipient pair."""

    donor: BloodGroup
    recipient: BloodGroup
    donor_antigens: frozenset[Antigen]
    recipient_antigens: frozenset[Antigen]
    missing_antigens: frozenset[Antigen]
    compatible: bool

    def to_dict(self) -> dict[str, object]:
        """Return a JSON-serializable representation with deterministic antigen ordering."""
        return {
            "donor": self.donor,
            "recipient": self.recipient,
            "donor_antigens": sorted(
                self.donor_antigens,
                key=_ANTIGEN_DISPLAY_ORDER.__getitem__,
            ),
            "recipient_antigens": sorted(
                self.recipient_antigens,
                key=_ANTIGEN_DISPLAY_ORDER.__getitem__,
            ),
            "missing_antigens": sorted(
                self.missing_antigens,
                key=_ANTIGEN_DISPLAY_ORDER.__getitem__,
            ),
            "compatible": self.compatible,
        }


def antigens(group: BloodGroup) -> frozenset[Antigen]:
    """Return the immutable antigen set Ant(g) for a valid ABO/Rh blood group."""
    try:
        return _ANTIGEN_SETS[group]
    except KeyError as exc:
        raise ValueError(f"Invalid blood group {group!r}. Expected one of {BLOOD_GROUPS}.") from exc


def compatible(g: BloodGroup, r: BloodGroup) -> bool:
    """Evaluate Compat(g, r) <=> Ant(g) <= Ant(r) for donor g and recipient r."""
    return antigens(g) <= antigens(r)


def compat_matrix() -> dict[BloodGroup, dict[BloodGroup, bool]]:
    """Derive the 8x8 compatibility matrix from ``compatible()`` in canonical group order.

    Rows represent donors (g) and columns represent recipients (r).
    """
    return {
        donor: {recipient: compatible(donor, recipient) for recipient in BLOOD_GROUPS}
        for donor in BLOOD_GROUPS
    }


def _validate_kappa(kappa: int | float) -> None:
    """Validate that substitution penalty coefficient kappa is finite and non-negative."""
    if isinstance(kappa, bool) or not isinstance(kappa, (int, float)):
        raise ValueError(f"kappa must be a finite non-negative number; got {kappa!r}.")
    if not math.isfinite(float(kappa)) or kappa < 0:
        raise ValueError(f"kappa must be a finite non-negative number; got {kappa!r}.")


def substitution_penalty(
    g: BloodGroup,
    r: BloodGroup,
    kappa: int | float = 1,
) -> int | float | None:
    """Compute substitution penalty p_{gr} for donating group g to recipient r.

    Returns:
        - ``0`` when ``g == r``
        - ``kappa * (n(Ant(r)) - n(Ant(g)))`` when compatible and ``g != r``
        - ``None`` when incompatible
    """
    donor_antigens = antigens(g)
    recipient_antigens = antigens(r)
    _validate_kappa(kappa)

    if not compatible(g, r):
        return None
    if g == r:
        return 0
    return kappa * (len(recipient_antigens) - len(donor_antigens))


def derivation(g: BloodGroup, r: BloodGroup) -> CompatibilityDerivation:
    """Build a structured predicate-logic derivation trace for donor g and recipient r."""
    donor_antigens = antigens(g)
    recipient_antigens = antigens(r)
    is_compatible = compatible(g, r)
    missing = frozenset() if is_compatible else donor_antigens - recipient_antigens
    return CompatibilityDerivation(
        donor=g,
        recipient=r,
        donor_antigens=donor_antigens,
        recipient_antigens=recipient_antigens,
        missing_antigens=missing,
        compatible=is_compatible,
    )
