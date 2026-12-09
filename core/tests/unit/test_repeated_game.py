"""Unit tests for Model 4 Grim Trigger thresholds, validity checks, and baseline report."""

from __future__ import annotations

import itertools
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest

from vitallink_core.config import load_config
from vitallink_core.evaluation.social_cost import evaluate_social_costs_and_benchmarks
from vitallink_core.game_theory.equilibrium import PayoffTable, evaluate_strategic_game
from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.game_theory.repeated_game import (
    compute_pure_security_payoff,
    compute_sucker_payoff,
    evaluate_validity_checks,
    grim_trigger_threshold,
    repeated_game_report,
)
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.simulation.scenarios import scenario_set_from_config
from vitallink_core.types import HospitalState, Weights

REPO_ROOT = Path(__file__).resolve().parents[3]
BASELINE_YAML = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def _independent_security_payoff(table: PayoffTable, player: str) -> Decimal:
    """Independent brute-force max_{a_i} min_{a_{-i}} EU_i(a_i, a_{-i}) without repeated_game."""
    idx = table.players.index(player)
    other_sets = table.strategy_sets[:idx] + table.strategy_sets[idx + 1 :]
    return max(
        min(
            table.payoffs[(*opp[:idx], a_i, *opp[idx:])][idx]
            for opp in itertools.product(*other_sets)
        )
        for a_i in table.strategy_sets[idx]
    )


def _textbook_pd_table() -> PayoffTable:
    """Teaching PD from PROJECT_OVERVIEW.md §7: T=10, C=8, P=5, sucker=3, security=5."""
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


def _matching_pennies_table() -> PayoffTable:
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


def _multi_equilibrium_pd_table() -> PayoffTable:
    """Three-action 2-player game with two pure NE: (0,0) -> delta*=0.4 and (0.5,0.5) -> delta*=0.5.

    Target (1, 1): (8, 8). Unilateral deviations from (1, 1):
      - player A to 0 gives 10, to 0.5 gives 7 => u_T = 10
      - player B to 0 gives 10, to 0.5 gives 6 => u_T = 10
    Sucker payoffs at (1, 0) / (0, 1): (3, 10) and (10, 3) => u_sucker = 3.
    Pure NE #1: (0, 0) -> (5, 5) => A: 0.4, B: 0.4 => system 0.4.
    Pure NE #2: (0.5, 0.5) -> (6, 5) => A: (10-8)/(10-6)=0.5, B: 0.4 => system 0.5 (by A).
    """
    return PayoffTable.from_mapping(
        players=("A", "B"),
        raw_payoffs={
            (0, 0): (5, 5),
            (0, 0.5): (2, 2),
            (0, 1): (10, 3),
            (0.5, 0): (2, 2),
            (0.5, 0.5): (6, 5),
            (0.5, 1): (7, 5),
            (1, 0): (3, 10),
            (1, 0.5): (5, 6),
            (1, 1): (8, 8),
        },
    )


def test_teaching_example_and_textbook_pd_fixture() -> None:
    """Test A & Fixture: (10, 8, 5) -> 0.4; textbook PD has sucker=3, security=5, all valid."""
    res = grim_trigger_threshold(10, 8, 5)
    assert res.threshold == Decimal("0.4")
    assert res.status == "valid_threshold"
    assert res.is_defined is True
    assert res.is_valid_threshold is True

    pd = _textbook_pd_table()
    report = repeated_game_report(pd, target="full_sharing")
    assert report.target_profile == (Decimal("1"), Decimal("1"))
    assert report.punishment_equilibria == ((Decimal("0"), Decimal("0")),)
    assert report.overall_status == "valid_cooperation_threshold"
    assert report.headline_threshold == Decimal("0.4")
    assert report.headline_punishment_profile == (Decimal("0"), Decimal("0"))
    assert report.headline_governing_hospitals == ("A", "B")

    p_rep = report.punishment_reports[0]
    assert p_rep.is_unconditionally_valid is True
    assert p_rep.system_threshold == Decimal("0.4")

    for h in ("A", "B"):
        hr = p_rep.hospital_results[h]
        assert hr.u_T == Decimal("10")
        assert hr.u_C == Decimal("8")
        assert hr.u_P == Decimal("5")
        assert hr.u_sucker == Decimal("3")
        assert hr.u_security == Decimal("5")
        assert hr.best_deviation_strategy == Decimal("0")
        assert hr.validity.temptation_beats_coop is True
        assert hr.validity.coop_beats_punishment is True
        assert hr.validity.punishment_beats_sucker is True
        assert hr.validity.mutual_coop_beats_alternating is True
        assert hr.validity.is_prisoners_dilemma is True
        assert hr.validity.all_pd_checks_pass is True
        assert "coop_beats_punishment" in hr.validity.redundancy_note
        assert "redundant" in hr.validity.redundancy_note


def test_boundary_u_t_equals_u_c_returns_zero_without_division_error() -> None:
    """Test B: u_T == u_C returns delta* = 0 and notes cooperation is already a best response."""
    res = grim_trigger_threshold(8, 8, 5)
    assert res.threshold == Decimal("0")
    assert res.status == "cooperation_already_best_response"
    assert res.cooperation_is_best_response is True
    assert res.is_valid_threshold is True
    assert "best response" in res.explanation


def test_zero_denominator_u_t_equals_u_p_reports_undefined() -> None:
    """Test C: u_T == u_P avoids division by zero and returns explicit undefined status."""
    res = grim_trigger_threshold(10, 8, 10)
    assert res.denominator == Decimal("0")
    assert res.threshold is None
    assert res.is_defined is False
    assert res.is_valid_threshold is False
    assert res.status == "undefined_zero_denominator"


def test_invalid_pd_ordering_u_c_le_u_p_is_flagged_and_unclamped() -> None:
    """Test D: u_C <= u_P returns unclamped ratio >= 1, flagged invalid without crashing."""
    res_gt = grim_trigger_threshold(10, 5, 6)
    assert res_gt.threshold == Decimal("1.25")
    assert res_gt.status == "invalid_threshold"
    assert res_gt.is_valid_threshold is False

    # Game fixture where u_C <= u_P even though (0,0) is a pure NE
    non_pd = PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (1, 1): (4, 4),
            (1, 0): (2, 10),
            (0, 1): (10, 2),
            (0, 0): (5, 5),
        },
    )
    rep = repeated_game_report(non_pd)
    assert rep.headline_threshold is None
    assert rep.overall_status == "no_valid_punishment_threshold"
    assert rep.punishment_reports[0].is_threshold_valid is False
    assert rep.punishment_reports[0].hospital_results["A"].validity.coop_beats_punishment is False


def test_best_response_u_t_lt_u_c_reports_non_positive_unclamped_threshold() -> None:
    """Test E: u_T < u_C preserves negative unclamped ratio and best-response flag."""
    res = grim_trigger_threshold(7, 8, 5)
    assert res.threshold == Decimal("-0.5")
    assert res.status == "cooperation_already_best_response"
    assert res.cooperation_is_best_response is True
    assert res.is_valid_threshold is True


def test_monotonicity_raising_u_t_raises_threshold() -> None:
    """Test F: for fixed u_C > u_P, raising u_T > u_C strictly increases delta*."""
    deltas = [grim_trigger_threshold(ut, 8, 5).threshold for ut in (9, 10, 12, 20)]
    assert all(d is not None for d in deltas)
    assert deltas[0] < deltas[1] < deltas[2] < deltas[3]  # type: ignore[operator]


def test_multiple_punishment_equilibria_conservative_headline() -> None:
    """Test G: report per pure NE; headline picks largest valid threshold and NE/player."""
    table = _multi_equilibrium_pd_table()
    rep = repeated_game_report(table, target="full_sharing")

    assert rep.punishment_equilibria == (
        (Decimal("0"), Decimal("0")),
        (Decimal("0.5"), Decimal("0.5")),
    )
    assert len(rep.punishment_reports) == 2

    r0, r1 = rep.punishment_reports
    assert r0.punishment_profile == (Decimal("0"), Decimal("0"))
    assert r0.system_threshold == Decimal("0.4")
    assert r0.governing_hospitals == ("A", "B")

    assert r1.punishment_profile == (Decimal("0.5"), Decimal("0.5"))
    assert r1.system_threshold == Decimal("0.5")
    assert r1.governing_hospitals == ("A",)

    assert rep.headline_threshold == Decimal("0.5")
    assert rep.headline_punishment_profile == (Decimal("0.5"), Decimal("0.5"))
    assert rep.headline_governing_hospitals == ("A",)


def test_deviation_keeps_opponents_fixed_and_handles_coop_as_best_response() -> None:
    """Test H: opponents remain at target; cooperative action can itself maximize payoff."""
    # Mutualistic coordination-like table where (1,1) strictly beats unilateral deviations to 0
    table = PayoffTable.from_mapping(
        players=("A", "B"),
        strategy_sets=((0, 1), (0, 1)),
        raw_payoffs={
            (0, 0): (4, 4),
            (0, 1): (6, 2),
            (1, 0): (2, 6),
            (1, 1): (9, 9),
        },
    )
    rep = repeated_game_report(table, target="full_sharing")
    p0 = next(
        r for r in rep.punishment_reports if r.punishment_profile == (Decimal("0"), Decimal("0"))
    )
    hr_a = p0.hospital_results["A"]
    assert hr_a.u_C == Decimal("9")
    assert hr_a.u_T == Decimal("9")
    assert hr_a.best_deviation_strategy == Decimal("1")
    assert hr_a.threshold_result.threshold == Decimal("0")
    assert hr_a.threshold_result.cooperation_is_best_response is True
    assert hr_a.validity.temptation_beats_coop is False


def test_security_and_sucker_payoffs_match_independent_calculation() -> None:
    """Test I: security and sucker payoffs match independent brute-force calculation."""
    tables = [_textbook_pd_table(), _multi_equilibrium_pd_table(), _matching_pennies_table()]
    for table in tables:
        rep = repeated_game_report(table, target="full_sharing")
        for player in table.players:
            expected_sec = _independent_security_payoff(table, player)
            sec_res = compute_pure_security_payoff(table, player)
            assert sec_res.u_security == expected_sec
            assert rep.security_payoffs[player].u_security == expected_sec

            sucker_val, sucker_prof = compute_sucker_payoff(table, player)
            assert rep.sucker_payoffs[player] == sucker_val
            assert sucker_prof[table.players.index(player)] == Decimal("1")


def test_validity_flags_no_pure_ne_and_input_validation() -> None:
    """Test J: individual validity flags, zero-NE fallback exclusion, and input validation."""
    # Fail mutual_coop_beats_alternating only: 2*8 = 16 <= 13 + 4 = 17
    v_alt = evaluate_validity_checks(Decimal("13"), Decimal("8"), Decimal("5"), Decimal("4"))
    assert v_alt.is_prisoners_dilemma is True
    assert v_alt.mutual_coop_beats_alternating is False
    assert v_alt.all_pd_checks_pass is False

    # Fail punishment_beats_sucker only: 5 <= 6
    v_suck = evaluate_validity_checks(Decimal("10"), Decimal("8"), Decimal("5"), Decimal("6"))
    assert v_suck.temptation_beats_coop is True
    assert v_suck.coop_beats_punishment is True
    assert v_suck.punishment_beats_sucker is False
    assert v_suck.all_pd_checks_pass is False

    # Matching Pennies has no pure NE -> regret fallback is NOT used as punishment
    mp_rep = repeated_game_report(_matching_pennies_table())
    assert mp_rep.punishment_equilibria == ()
    assert mp_rep.punishment_reports == ()
    assert mp_rep.headline_threshold is None
    assert mp_rep.overall_status == "no_pure_equilibrium"

    bad_inputs: list[Any] = [True, False, "10", float("nan"), float("inf")]
    for bad in bad_inputs:
        with pytest.raises(ValueError):
            grim_trigger_threshold(bad, 8, 5)

    with pytest.raises(ValueError, match="social_optimum"):
        repeated_game_report(_textbook_pd_table(), target="social_optimum")


def test_baseline_repeated_game_full_sharing_and_social_optimum() -> None:
    """Evaluate baseline_sample.yaml for both full_sharing and social_optimum targets."""
    cfg = load_config(BASELINE_YAML)
    omega = scenario_set_from_config(cfg)
    hospitals = tuple(h.id for h in cfg.hospitals)
    state = HospitalState(
        hospitals=hospitals,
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
    cache = FutureExposureCache()
    ev = evaluate_strategic_game(state, omega, OpenAccess(), weights, exposure_cache=cache)
    bench = evaluate_social_costs_and_benchmarks(
        state, omega, weights, m1_evaluation=ev, exposure_cache=cache
    )

    rep_full = repeated_game_report(ev.payoff_table, target="full_sharing")
    rep_opt = repeated_game_report(ev.payoff_table, target="social_optimum", social_optimum=bench)

    assert rep_full.target_profile == (Decimal("1"), Decimal("1"), Decimal("1"))
    assert rep_opt.target_profile == (Decimal("1"), Decimal("0"), Decimal("1"))

    for rep in (rep_full, rep_opt):
        assert len(rep.punishment_equilibria) == 6
        assert len(rep.punishment_reports) == 6
        assert rep.overall_status == "no_valid_punishment_threshold"
        assert rep.headline_threshold is None
        assert rep.headline_punishment_profile is None

        # Verify independent security payoffs and zero-denominator / best-response structure
        for p_rep in rep.punishment_reports:
            assert p_rep.status == "undefined_zero_denominator"
            assert p_rep.system_threshold is None

            h1 = p_rep.hospital_results["H1"]
            assert h1.u_T == Decimal("-365.0")
            assert h1.u_C == Decimal("-631.1")
            assert h1.u_P == Decimal("-365.0")
            assert h1.u_sucker == Decimal("-631.1")
            assert h1.u_security == Decimal("-365.0")
            assert h1.threshold_result.status == "undefined_zero_denominator"

            h2 = p_rep.hospital_results["H2"]
            assert h2.u_T == Decimal("-6454.85")
            assert h2.u_C == Decimal("-6454.85")
            assert h2.u_P == Decimal("-13640.0")
            assert h2.u_sucker == Decimal("-13640.0")
            assert h2.u_security == Decimal("-13640.0")
            assert h2.threshold_result.threshold == Decimal("0")
            assert h2.threshold_result.cooperation_is_best_response is True

            h3 = p_rep.hospital_results["H3"]
            assert h3.u_T == Decimal("-1460.0")
            assert h3.u_C == Decimal("-1507.25")
            assert h3.u_P == Decimal("-1460.0")
            assert h3.u_sucker == Decimal("-1523.0")
            assert h3.u_security == Decimal("-1460.0")
            assert h3.threshold_result.status == "undefined_zero_denominator"

            # Verify literal "share (1) while others retain (0)" sucker profiles under BOTH targets
            assert h1.sucker_profile == (Decimal("1"), Decimal("0"), Decimal("0"))
            assert p_rep.hospital_results["H2"].sucker_profile == (
                Decimal("0"),
                Decimal("1"),
                Decimal("0"),
            )
            assert h3.sucker_profile == (Decimal("0"), Decimal("0"), Decimal("1"))


def test_social_optimum_zero_action_uses_share_one_sucker_payoff() -> None:
    """Asymmetric 3-player game: when a_B^C = 0, u_sucker is EU_B(1, (0,0)), not EU_B(0, (0,0))."""
    table = PayoffTable.from_mapping(
        players=("A", "B", "C"),
        strategy_sets=((0, 1), (0, 1), (0, 1)),
        raw_payoffs={
            (0, 0, 0): (5, 10, 5),
            (1, 0, 0): (2, 11, 10),
            (0, 1, 0): (6, 2, 6),  # B shares while A,C retain => u_sucker_B = 2 (!= 10)
            (0, 0, 1): (10, 11, 2),
            (1, 1, 0): (6, 6, 6),
            (0, 1, 1): (6, 6, 6),
            (1, 0, 1): (8, 12, 8),  # social_optimum target: B plays a_B^C = 0
            (1, 1, 1): (9, 11, 9),
        },
    )
    rep = repeated_game_report(table, target="social_optimum", social_optimum=(1, 0, 1))
    assert rep.punishment_equilibria == ((Decimal("0"), Decimal("0"), Decimal("0")),)
    p_rep = rep.punishment_reports[0]
    b_res = p_rep.hospital_results["B"]

    assert b_res.target_action == Decimal("0")
    assert b_res.sucker_profile == (Decimal("0"), Decimal("1"), Decimal("0"))
    assert b_res.u_sucker == Decimal("2")
    assert b_res.u_P == Decimal("10")
    assert b_res.validity.punishment_beats_sucker is True
    assert p_rep.hospital_results["A"].sucker_profile == (Decimal("1"), Decimal("0"), Decimal("0"))
    assert p_rep.hospital_results["C"].sucker_profile == (Decimal("0"), Decimal("0"), Decimal("1"))
