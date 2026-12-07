"""Export caps and access-rule mechanisms (M0, M1, M2, M3-pool)."""

from __future__ import annotations

from decimal import ROUND_FLOOR, Decimal
from typing import Protocol

from vitallink_core.types import validate_sharing_commitment


def _validate_non_negative_int(value: int, name: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise ValueError(f"{name} must be a non-negative integer; got {value!r}.")
    return value


def _floor_product(commitment: float, quantity: int) -> int:
    """Compute exact floor(commitment * quantity) without binary float drift."""
    scaled = Decimal(str(commitment)) * Decimal(quantity)
    return int(scaled.to_integral_value(rounding=ROUND_FLOOR))


def export_cap(a_i: float, resid_stock: int, reserve: int) -> int:
    """Compute export cap E_{ig}(a_i) = floor(a_i * max(0, I_hat_{ig} - M_{ig}))."""
    commitment = validate_sharing_commitment(a_i)
    stock = _validate_non_negative_int(resid_stock, "resid_stock")
    res = _validate_non_negative_int(reserve, "reserve")
    exportable_surplus = max(0, stock - res)
    return _floor_product(commitment, exportable_surplus)


class AccessRule(Protocol):
    """Interface shared by all clearing mechanisms (M0, M1, M2, M3-pool)."""

    name: str

    def inflow_cap(self, a_j: float, q_hat_jr: int) -> int: ...

    def transfers_allowed(self) -> bool: ...

    def effective_commitment(self, a_i: float) -> float: ...


class NoSharingAccess:
    """M0: No inter-hospital sharing; all transfer arcs removed."""

    name: str = "M0"

    def inflow_cap(self, a_j: float, q_hat_jr: int) -> int:
        validate_sharing_commitment(a_j)
        _validate_non_negative_int(q_hat_jr, "q_hat_jr")
        return 0

    def transfers_allowed(self) -> bool:
        return False

    def effective_commitment(self, a_i: float) -> float:
        validate_sharing_commitment(a_i)
        return 0.0


class OpenAccess:
    """M1: Open access; inflow cap equals full residual demand q_hat_{jr}."""

    name: str = "M1"

    def inflow_cap(self, a_j: float, q_hat_jr: int) -> int:
        validate_sharing_commitment(a_j)
        return _validate_non_negative_int(q_hat_jr, "q_hat_jr")

    def transfers_allowed(self) -> bool:
        return True

    def effective_commitment(self, a_i: float) -> float:
        return validate_sharing_commitment(a_i)


class ReciprocityAccess:
    """M2: Reciprocity; inflow cap scales with recipient commitment floor(a_j * q_hat_{jr})."""

    name: str = "M2"

    def inflow_cap(self, a_j: float, q_hat_jr: int) -> int:
        commitment = validate_sharing_commitment(a_j)
        demand = _validate_non_negative_int(q_hat_jr, "q_hat_jr")
        return _floor_product(commitment, demand)

    def transfers_allowed(self) -> bool:
        return True

    def effective_commitment(self, a_i: float) -> float:
        return validate_sharing_commitment(a_i)


class PooledAccess:
    """M3-pool: Centralized full pooling; a = (1, ..., 1) under open access."""

    name: str = "M3-pool"

    def inflow_cap(self, a_j: float, q_hat_jr: int) -> int:
        validate_sharing_commitment(a_j)
        return _validate_non_negative_int(q_hat_jr, "q_hat_jr")

    def transfers_allowed(self) -> bool:
        return True

    def effective_commitment(self, a_i: float) -> float:
        validate_sharing_commitment(a_i)
        return 1.0


def get_access_rule(mechanism: str) -> AccessRule:
    """Return the AccessRule instance corresponding to a mechanism code."""
    rules: dict[str, AccessRule] = {
        "M0": NoSharingAccess(),
        "M1": OpenAccess(),
        "M2": ReciprocityAccess(),
        "M3-pool": PooledAccess(),
    }
    try:
        return rules[mechanism]
    except KeyError as exc:
        raise ValueError(
            f"Unsupported Phase 2 mechanism {mechanism!r}. Expected one of {tuple(rules)}."
        ) from exc
