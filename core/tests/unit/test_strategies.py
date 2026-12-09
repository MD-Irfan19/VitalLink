"""Unit tests for strategy representation and profile enumeration."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

import pytest

from vitallink_core.game_theory.strategies import (
    STRATEGY_LEVELS,
    enumerate_profiles,
    normalize_strategy_level,
    profile_to_dict,
)


def test_strategy_levels_match_frozen_spec() -> None:
    """Frozen strategy set is exact Decimal (0, 0.5, 1)."""
    assert tuple(STRATEGY_LEVELS) == (Decimal("0"), Decimal("0.5"), Decimal("1"))
    assert normalize_strategy_level(0) == Decimal("0")
    assert normalize_strategy_level(0.5) == Decimal("0.5")
    assert normalize_strategy_level(1.0) == Decimal("1")


@pytest.mark.parametrize("n_hospitals,expected_count", [(1, 3), (2, 9), (3, 27), (4, 81)])
def test_enumerate_profiles_counts_uniqueness_and_determinism(
    n_hospitals: int,
    expected_count: int,
) -> None:
    """Profile enumeration produces 3^n unique, hashable, deterministic profiles."""
    profiles1 = enumerate_profiles(n_hospitals)
    profiles2 = enumerate_profiles(n_hospitals)

    assert profiles1 == profiles2
    assert len(profiles1) == expected_count
    assert len(set(profiles1)) == expected_count
    for profile in profiles1:
        assert len(profile) == n_hospitals
        assert all(level in STRATEGY_LEVELS for level in profile)
        _ = hash(profile)


def test_enumerate_profiles_first_and_last_order_for_three_hospitals() -> None:
    """Baseline n=3 enumeration starts at (0, 0, 0) and ends at (1, 1, 1)."""
    profiles = enumerate_profiles(3)
    assert profiles[0] == (Decimal("0"), Decimal("0"), Decimal("0"))
    assert profiles[-1] == (Decimal("1"), Decimal("1"), Decimal("1"))
    assert profile_to_dict(("H1", "H2", "H3"), profiles[0]) == {"H1": 0.0, "H2": 0.0, "H3": 0.0}


def test_enumerate_profiles_subset_levels() -> None:
    """Subset {0, 1} produces 2^n profiles for classic 2-action games."""
    profiles = enumerate_profiles(2, levels=(0, 1))
    assert profiles == (
        (Decimal("0"), Decimal("0")),
        (Decimal("0"), Decimal("1")),
        (Decimal("1"), Decimal("0")),
        (Decimal("1"), Decimal("1")),
    )


@pytest.mark.parametrize("bad_n", [0, -1, -3, True, False, 2.5, "3"])
def test_enumerate_profiles_rejects_invalid_hospital_count(bad_n: Any) -> None:
    """Non-positive, boolean, or non-integer hospital counts raise ValueError."""
    with pytest.raises(ValueError, match="n_hospitals"):
        enumerate_profiles(bad_n)


@pytest.mark.parametrize("bad_level", [-0.5, 0.25, 1.5, True, "0.5", float("nan")])
def test_normalize_strategy_level_rejects_invalid_values(bad_level: Any) -> None:
    """Out-of-set, boolean, string, and non-finite strategy levels raise ValueError."""
    with pytest.raises(ValueError, match="Strategy level"):
        normalize_strategy_level(bad_level)
