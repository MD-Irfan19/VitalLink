"""Strategy representation and deterministic profile enumeration (Model 3)."""

from __future__ import annotations

import itertools
from collections.abc import Sequence
from decimal import Decimal

from vitallink_core.config import FROZEN_SHARING_LEVELS

STRATEGY_LEVELS: tuple[Decimal, ...] = tuple(
    Decimal(str(int(level) if level == int(level) else level)) for level in FROZEN_SHARING_LEVELS
)
_ALLOWED_LEVEL_SET: frozenset[Decimal] = frozenset(STRATEGY_LEVELS)

StrategyTuple = tuple[Decimal, ...]


def normalize_strategy_level(value: Decimal | int | float) -> Decimal:
    """Validate and normalize a sharing commitment to an exact Decimal in {0, 0.5, 1}."""
    if isinstance(value, bool) or not isinstance(value, (Decimal, int, float)):
        raise ValueError(f"Strategy level must be in {{0, 0.5, 1}}; got {value!r}.")
    dec = value if isinstance(value, Decimal) else Decimal(str(value))
    if not dec.is_finite():
        raise ValueError(f"Strategy level must be finite and in {{0, 0.5, 1}}; got {value!r}.")
    for allowed in STRATEGY_LEVELS:
        if dec == allowed:
            return allowed
    raise ValueError(f"Strategy level must be in {{0, 0.5, 1}}; got {value!r}.")


def normalize_strategy_subset(levels: Sequence[Decimal | int | float]) -> tuple[Decimal, ...]:
    """Validate a non-empty, duplicate-free subset of frozen strategy levels {0, 0.5, 1}."""
    if not levels:
        raise ValueError("At least one strategy level must be provided.")
    normalized = tuple(normalize_strategy_level(level) for level in levels)
    if len(set(normalized)) != len(normalized):
        raise ValueError(f"Duplicate strategy levels are not allowed: {levels!r}.")
    return normalized


def enumerate_profiles(
    n_hospitals: int,
    levels: Sequence[Decimal | int | float] | None = None,
) -> tuple[StrategyTuple, ...]:
    """Enumerate the Cartesian product of strategy levels for ``n_hospitals`` players.

    Returns all ``len(levels) ** n_hospitals`` (default ``3 ** n_hospitals``) immutable,
    hashable strategy profiles in deterministic lexicographic order.
    """
    if isinstance(n_hospitals, bool) or not isinstance(n_hospitals, int) or n_hospitals < 1:
        raise ValueError(f"n_hospitals must be a positive integer; got {n_hospitals!r}.")

    active_levels = STRATEGY_LEVELS if levels is None else normalize_strategy_subset(levels)
    return tuple(itertools.product(active_levels, repeat=n_hospitals))


def profile_to_dict(
    hospitals: tuple[str, ...],
    profile: StrategyTuple,
) -> dict[str, float]:
    """Convert an immutable StrategyTuple into a ``{hospital: float}`` mapping."""
    if len(hospitals) != len(profile):
        raise ValueError(
            f"Profile length ({len(profile)}) does not match hospital count ({len(hospitals)})."
        )
    return {h: float(level) for h, level in zip(hospitals, profile, strict=True)}
