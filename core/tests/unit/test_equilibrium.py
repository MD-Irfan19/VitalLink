"""Unit tests for PayoffTable, pure Nash equilibria, independent verifier, and regret fallback."""

from __future__ import annotations

from decimal import Decimal

import pytest

from vitallink_core.game_theory.equilibrium import (
    Equilibrium,
    PayoffTable,
    analyze_equilibria,
    check_weak_dominance,
    find_pure_nash,
    min_regret_profile,
)
from vitallink_core.game_theory.strategies import StrategyTuple


def _independent_brute_force_nash(table: PayoffTable) -> list[tuple[StrategyTuple, bool]]:
    """Independent reference implementation checking all unilateral deviations from scratch."""
    results: list[tuple[StrategyTuple, bool]] = []
    for profile in table.profiles():
        is_ne = True
        is_strict = True
        for p_idx in range(len(table.players)):
            u_self = table.payoffs[profile][p_idx]
            for alt in table.strategy_sets[p_idx]:
                if alt == profile[p_idx]:
                    continue
                alt_profile = (*profile[:p_idx], alt, *profile[p_idx + 1 :])
                u_alt = table.payoffs[alt_profile][p_idx]
                if u_alt > u_self:
                    is_ne = False
                    break
                if u_alt == u_self:
                    is_strict = False
            if not is_ne:
                break
        if is_ne:
            results.append((profile, is_strict))
    return results


def _prisoners_dilemma_fixture() -> PayoffTable:
    """Two-player Prisoner's Dilemma: 0 = Retain (Defect), 1 = Share (Cooperate)."""
    return PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (1, 1): (8, 8),
            (1, 0): (3, 10),
            (0, 1): (10, 3),
            (0, 0): (5, 5),
        },
    )


def _coordination_game_fixture() -> PayoffTable:
    """Two-player Coordination game with two pure NE at (0, 0) and (1, 1)."""
    return PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (4, 4),
            (0, 1): (0, 0),
            (1, 0): (0, 0),
            (1, 1): (6, 6),
        },
    )


def _matching_pennies_fixture() -> PayoffTable:
    """Two-player zero-sum Matching Pennies game with zero pure equilibria."""
    return PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (1, -1),
            (0, 1): (-1, 1),
            (1, 0): (-1, 1),
            (1, 1): (1, -1),
        },
    )


def _tied_payoffs_weak_ne_fixture() -> PayoffTable:
    """Game with a weak equilibrium at (0, 0) caused by ties and a strict equilibrium at (1, 1)."""
    return PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (5, 5),
            (0, 1): (2, 5),  # B indifferent between 0 and 1 when A=0 => (0, 0) is weak NE
            (1, 0): (5, 1),  # A indifferent between 0 and 1 when B=0
            (1, 1): (7, 7),  # Strict NE
        },
    )


def test_payoff_table_completeness_and_validation() -> None:
    """PayoffTable enforces complete profiles, valid lengths, and finite Decimal payoffs."""
    pd = _prisoners_dilemma_fixture()
    assert len(pd.profiles()) == 4
    assert pd.payoff((0, 0), "A") == Decimal("5")
    assert pd.player_strategies("A") == (Decimal("0"), Decimal("1"))

    # Missing profile rejected (no silent 0 fill)
    with pytest.raises(ValueError, match="missing"):
        PayoffTable.from_mapping(
            players=("A", "B"),
            strategy_sets=((0, 1), (0, 1)),
            raw_payoffs={(0, 0): (1, 1), (0, 1): (1, 1), (1, 0): (1, 1)},
        )

    # Non-finite payoff rejected
    with pytest.raises(ValueError, match="finite"):
        PayoffTable.from_mapping(
            players=("A", "B"),
            strategy_sets=((0, 1), (0, 1)),
            raw_payoffs={
                (0, 0): (float("nan"), 1),
                (0, 1): (1, 1),
                (1, 0): (1, 1),
                (1, 1): (1, 1),
            },
        )


def test_prisoners_dilemma_unique_strict_nash_and_dominance() -> None:
    """Prisoner's Dilemma has unique strict equilibrium (0, 0) and 0 strictly/weakly dominates."""
    pd = _prisoners_dilemma_fixture()
    analysis = analyze_equilibria(pd)

    assert len(analysis.equilibria) == 1
    assert analysis.epsilon_fallback is None
    eq = analysis.equilibria[0]
    assert isinstance(eq, Equilibrium)
    assert eq.profile == (Decimal("0"), Decimal("0"))
    assert eq.payoffs == (Decimal("5"), Decimal("5"))
    assert eq.strict is True
    assert [(e.profile, e.strict) for e in analysis.equilibria] == _independent_brute_force_nash(pd)

    dom_a = check_weak_dominance(pd, "A", 0)
    assert dom_a.weakly_dominant is True
    assert dom_a.weakly_best_everywhere is True


def test_coordination_game_has_two_strict_equilibria() -> None:
    """Coordination game has exactly two strict pure Nash equilibria at (0,0) and (1,1)."""
    coord = _coordination_game_fixture()
    equilibria = find_pure_nash(coord)

    assert [(e.profile, e.strict) for e in equilibria] == _independent_brute_force_nash(coord)
    assert [e.profile for e in equilibria] == [
        (Decimal("0"), Decimal("0")),
        (Decimal("1"), Decimal("1")),
    ]
    assert all(e.strict for e in equilibria)


def test_weak_equilibrium_from_ties_classified_correctly() -> None:
    """Equilibrium with an indifferent deviation is classified as weak (strict=False)."""
    game = _tied_payoffs_weak_ne_fixture()
    equilibria = find_pure_nash(game)

    assert [(e.profile, e.strict) for e in equilibria] == _independent_brute_force_nash(game)
    assert [(e.profile, e.strict) for e in equilibria] == [
        ((Decimal("0"), Decimal("0")), False),
        ((Decimal("1"), Decimal("1")), True),
    ]


def test_matching_pennies_has_no_pure_ne_and_activates_regret_fallback() -> None:
    """Matching Pennies has 0 pure NE and activates min-max regret fallback with R_max=2."""
    mp = _matching_pennies_fixture()
    analysis = analyze_equilibria(mp)

    assert analysis.equilibria == ()
    assert _independent_brute_force_nash(mp) == []
    assert analysis.epsilon_fallback is not None
    fb = analysis.epsilon_fallback
    assert fb.is_pure_nash is False
    assert fb.is_epsilon_fallback is True
    # Every profile in Matching Pennies gives one player -1 and best deviation +1 => regret 2.
    # Deterministic tie-breaking selects the first canonical profile (0, 0).
    assert fb.profile == (Decimal("0"), Decimal("0"))
    assert fb.max_regret == Decimal("2")
    assert fb.player_regrets == (Decimal("0"), Decimal("2"))


def test_min_regret_hand_calculated_asymmetric_game() -> None:
    """Verify hand-calculated player regrets and unique minimum-maximum-regret selection."""
    # Asymmetric game with no pure NE (e.g., Rock-Paper-style / modified matching pennies):
    # (0,0): (3, 0), (0,1): (1, 2), (1,0): (0, 4), (1,1): (2, 1)
    # Regrets:
    #   (0,0): A best is 3 (R_A=0), B best is 2 (R_B=2) => R_max = 2
    #   (0,1): A best is 2 (R_A=1), B best is 2 (R_B=0) => R_max = 1  <-- unique minimum!
    #   (1,0): A best is 3 (R_A=3), B best is 4 (R_B=0) => R_max = 3
    #   (1,1): A best is 2 (R_A=0), B best is 4 (R_B=3) => R_max = 3
    table = PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (3, 0),
            (0, 1): (1, 2),
            (1, 0): (0, 4),
            (1, 1): (2, 1),
        },
    )
    assert find_pure_nash(table) == ()
    fb = min_regret_profile(table)
    assert fb.profile == (Decimal("0"), Decimal("1"))
    assert fb.player_regrets == (Decimal("1"), Decimal("0"))
    assert fb.max_regret == Decimal("1")
    assert fb.is_pure_nash is False
    assert fb.is_epsilon_fallback is True
