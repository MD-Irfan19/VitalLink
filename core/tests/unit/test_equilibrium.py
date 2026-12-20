"""Unit tests for PayoffTable, pure Nash equilibria, independent verifier, and regret fallback."""

from __future__ import annotations

from decimal import Decimal
from pathlib import Path

import pytest

from vitallink_core.config import load_config
from vitallink_core.game_theory.equilibrium import (
    Equilibrium,
    PayoffTable,
    PlayerBestResponse,
    UnilateralDeviationOption,
    analyze_equilibria,
    check_weak_dominance,
    evaluate_profile_best_responses,
    evaluate_strategic_game,
    find_pure_nash,
    min_regret_profile,
)
from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.game_theory.strategies import StrategyTuple
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.simulation.scenarios import scenario_set_from_config
from vitallink_core.types import HospitalState, Weights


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


def _assert_best_response_invariants(table: PayoffTable, tol: Decimal) -> None:
    """Assert exact invariants linking profile best responses, find_pure_nash, and regret."""
    br_map = evaluate_profile_best_responses(table, tol=tol)
    assert tuple(br_map.keys()) == table.profiles()

    equilibria = {eq.profile: eq for eq in find_pure_nash(table, tol=tol)}
    best_max_regret: Decimal | None = None
    best_regret_profile: StrategyTuple | None = None
    best_player_regrets: tuple[Decimal, ...] = ()

    for prof, brs in br_map.items():
        assert len(brs) == len(table.players)
        assert all(isinstance(br, PlayerBestResponse) for br in brs)
        assert tuple(br.player for br in brs) == table.players

        for p_idx, br in enumerate(brs):
            assert br.strategy == prof[p_idx]
            assert br.payoff == table.payoff_vector(prof)[p_idx]
            expected_alts = tuple(s for s in table.strategy_sets[p_idx] if s != prof[p_idx])
            assert tuple(opt.strategy for opt in br.alternatives) == expected_alts
            assert all(isinstance(opt, UnilateralDeviationOption) for opt in br.alternatives)
            for opt in br.alternatives:
                dev_prof = (*prof[:p_idx], opt.strategy, *prof[p_idx + 1 :])
                expected_payoff = table.payoff_vector(dev_prof)[p_idx]
                expected_delta = expected_payoff - br.payoff
                assert opt.alternative_payoff == expected_payoff
                assert opt.delta == expected_delta
                assert opt.is_profitable is (expected_delta > tol)
                assert opt.is_payoff_equivalent is (abs(expected_delta) <= tol)

        all_br = all(br.is_best_response for br in brs)
        all_strict_br = all(br.is_strict_best_response for br in brs)
        assert all_br is (prof in equilibria)
        if prof in equilibria:
            assert all_strict_br is equilibria[prof].strict
        else:
            assert all_strict_br is False

        prof_regrets = tuple(br.regret for br in brs)
        prof_max_regret = max(prof_regrets)
        if best_max_regret is None or prof_max_regret < best_max_regret:
            best_max_regret = prof_max_regret
            best_regret_profile = prof
            best_player_regrets = prof_regrets

    fallback = min_regret_profile(table)
    assert best_regret_profile == fallback.profile
    assert best_max_regret == fallback.max_regret
    assert best_player_regrets == fallback.player_regrets


def test_evaluate_profile_best_responses_strict_weak_ties_and_deviations() -> None:
    """Cover strict BR, weak BR from exact ties, profitable deviations, and deterministic order."""
    game = _tied_payoffs_weak_ne_fixture()
    brs = evaluate_profile_best_responses(game)

    # Deterministic profile and player ordering matches PayoffTable.profiles() and players.
    assert tuple(brs.keys()) == game.profiles()

    # (0, 0): both players have BR=True, exact tie for B (0,1 gives 5) and A (1,0 gives 5) -> weak.
    p00 = brs[(Decimal("0"), Decimal("0"))]
    assert p00[0].is_best_response is True
    assert p00[0].is_strict_best_response is False
    assert p00[0].has_profitable_deviation is False
    assert p00[0].has_payoff_equivalent_alternative is True
    assert p00[0].regret == Decimal("0")
    assert p00[0].alternatives == (
        UnilateralDeviationOption(
            strategy=Decimal("1"),
            alternative_payoff=Decimal("5"),
            delta=Decimal("0"),
            is_profitable=False,
            is_payoff_equivalent=True,
        ),
    )
    assert p00[1].is_best_response is True
    assert p00[1].is_strict_best_response is False

    # (0, 1): A gets 2 vs alt (1,1)->7 (profitable +5), B gets 5 vs alt (0,0)->5 (tied weak BR).
    p01 = brs[(Decimal("0"), Decimal("1"))]
    assert p01[0].is_best_response is False
    assert p01[0].is_strict_best_response is False
    assert p01[0].has_profitable_deviation is True
    assert p01[0].has_payoff_equivalent_alternative is False
    assert p01[0].regret == Decimal("5")
    assert p01[0].alternatives[0].is_profitable is True
    assert p01[0].alternatives[0].delta == Decimal("5")
    assert p01[1].is_best_response is True
    assert p01[1].is_strict_best_response is False
    assert p01[1].has_payoff_equivalent_alternative is True
    assert p01[1].regret == Decimal("0")

    # (1, 1): both strictly prefer staying (+2 and +6 over alternatives) -> strict BR.
    p11 = brs[(Decimal("1"), Decimal("1"))]
    assert all(br.is_best_response and br.is_strict_best_response for br in p11)
    assert all(not br.has_payoff_equivalent_alternative and br.regret == Decimal("0") for br in p11)

    # Exact consistency invariants across fixtures at tol=0 and positive tolerances.
    for fixture in (
        game,
        _prisoners_dilemma_fixture(),
        _coordination_game_fixture(),
        _matching_pennies_fixture(),
    ):
        for tol in (Decimal("0"), Decimal("0.5"), Decimal("2"), Decimal("5")):
            _assert_best_response_invariants(fixture, tol)


def test_evaluate_profile_best_responses_tolerance_boundaries_and_validation() -> None:
    """Verify strict inequality boundaries around positive tolerances and invalid tol rejection."""
    # (0,0) gets (10, 10), (1,0) gets (11, 0), (0,1) gets (0, 9), (1,1) gets (0, 0).
    # From (0,0):
    #   A's alt 1 gives delta = +1
    #   B's alt 1 gives delta = -1
    table = PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (10, 10),
            (1, 0): (11, 0),
            (0, 1): (0, 9),
            (1, 1): (0, 0),
        },
    )

    # At tol=0.9999: delta=+1 > tol (profitable for A), delta=-1 < -tol (strict BR for B).
    br_below = evaluate_profile_best_responses(table, tol=Decimal("0.9999"))[
        (Decimal("0"), Decimal("0"))
    ]
    assert br_below[0].is_best_response is False
    assert br_below[0].alternatives[0].is_profitable is True
    assert br_below[0].alternatives[0].is_payoff_equivalent is False
    assert br_below[0].regret == Decimal("1")
    assert br_below[1].is_strict_best_response is True
    assert br_below[1].alternatives[0].is_payoff_equivalent is False

    # At exact boundary tol=1: delta=+1 <= tol (not profitable, equivalent -> weak BR for A),
    # and delta=-1 >= -tol (not strict, equivalent -> weak BR for B).
    br_exact = evaluate_profile_best_responses(table, tol=Decimal("1"))[
        (Decimal("0"), Decimal("0"))
    ]
    assert br_exact[0].is_best_response is True
    assert br_exact[0].is_strict_best_response is False
    assert br_exact[0].has_profitable_deviation is False
    assert br_exact[0].has_payoff_equivalent_alternative is True
    # Regret still records raw non-negative improvement gap (unclamped by tol).
    assert br_exact[0].regret == Decimal("1")
    assert br_exact[1].is_best_response is True
    assert br_exact[1].is_strict_best_response is False
    assert br_exact[1].has_payoff_equivalent_alternative is True
    assert br_exact[1].regret == Decimal("0")

    # Above tol=1.0001: identical classification (both weak within tol).
    _assert_best_response_invariants(table, Decimal("0.9999"))
    _assert_best_response_invariants(table, Decimal("1"))
    _assert_best_response_invariants(table, Decimal("1.0001"))

    with pytest.raises(ValueError, match="non-negative"):
        evaluate_profile_best_responses(table, tol=Decimal("-0.01"))
    with pytest.raises(ValueError, match="finite"):
        evaluate_profile_best_responses(table, tol=Decimal("NaN"))
    with pytest.raises(ValueError, match="finite"):
        evaluate_profile_best_responses(table, tol=Decimal("Infinity"))


def test_evaluate_profile_best_responses_on_phase4_baseline_game() -> None:
    """Verify baseline 27-profile Phase 4 game best-response and equilibrium invariants."""
    repo_root = Path(__file__).resolve().parents[3]
    cfg = load_config(repo_root / "experiments" / "configs" / "baseline_sample.yaml")
    state = HospitalState(
        hospitals=tuple(h.id for h in cfg.hospitals),
        inventory={(h.id, g): q for h in cfg.hospitals for g, q in h.inventory.items()},
        reserve={(h.id, g): q for h in cfg.hospitals for g, q in h.reserve.items()},
        transport_cost={
            (i, j): c for i, dests in cfg.transport_costs.items() for j, c in dests.items()
        },
    )
    weights = Weights(
        lambda_t=cfg.weights.lambda_t,
        lambda_p=cfg.weights.lambda_p,
        lambda_s=cfg.weights.lambda_s,
        eta_bar=cfg.weights.eta_bar,
        kappa=cfg.weights.kappa,
        theta=cfg.weights.theta,
    )
    table = evaluate_strategic_game(
        state,
        scenario_set_from_config(cfg),
        OpenAccess(),
        weights,
        exposure_cache=FutureExposureCache(),
    ).payoff_table

    for tol in (Decimal("0"), Decimal("10"), Decimal("100")):
        _assert_best_response_invariants(table, tol)

    brs = evaluate_profile_best_responses(table)
    # At (0, 0, 0): H1 strictly prefers 0 over 0.5/1; H2 & H3 have tied indifferent alternatives.
    br_000 = brs[(Decimal("0"), Decimal("0"), Decimal("0"))]
    assert br_000[0].is_best_response and br_000[0].is_strict_best_response
    assert br_000[1].is_best_response and not br_000[1].is_strict_best_response
    assert br_000[2].is_best_response and not br_000[2].is_strict_best_response

    # At social optimum (1, 0, 1): H1 gains +266.1 by deviating to 0; H3 gains +47.25 by deviating.
    br_101 = brs[(Decimal("1"), Decimal("0"), Decimal("1"))]
    assert br_101[0].is_best_response is False
    assert br_101[0].regret == Decimal("266.1")
    assert br_101[1].is_best_response is True
    assert br_101[2].is_best_response is False
    assert br_101[2].regret == Decimal("47.25")
