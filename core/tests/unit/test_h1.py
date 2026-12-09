"""H1 hypothesis and baseline 3-hospital integration tests on untouched baseline_sample.yaml."""

from __future__ import annotations

from decimal import Decimal
from pathlib import Path

from vitallink_core.config import load_config
from vitallink_core.evaluation.metrics import evaluate_mechanism
from vitallink_core.game_theory.equilibrium import (
    check_weak_dominance,
    evaluate_strategic_game,
    find_pure_nash,
)
from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.simulation.scenarios import ScenarioSet, scenario_set_from_config
from vitallink_core.types import HospitalState, Weights

REPO_ROOT = Path(__file__).resolve().parents[3]
BASELINE_YAML = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def _load_baseline_problem() -> tuple[HospitalState, ScenarioSet, Weights]:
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
    return state, omega, weights


def test_baseline_27_profiles_equilibria_and_benchmarks() -> None:
    """Verify baseline M1 27-profile payoff table, 6 weak NE, M3-opt/M3-pool, and PoA/PoS."""
    state, omega, weights = _load_baseline_problem()
    cache = FutureExposureCache()
    summary = evaluate_mechanism(state, omega, OpenAccess(), weights, exposure_cache=cache)

    assert summary.equilibrium_count == 6
    assert summary.strict_equilibrium_count == 0
    assert summary.weak_equilibrium_count == 6
    assert summary.m3_pool_profile == (Decimal("1"), Decimal("1"), Decimal("1"))
    assert summary.m3_opt_profile == (Decimal("1"), Decimal("0"), Decimal("1"))
    assert summary.m3_opt_cost == Decimal("8593.2000")
    assert summary.m3_pool_cost == Decimal("8593.2000")
    assert summary.m3_opt_cost <= summary.m3_pool_cost

    assert summary.efficiency.has_pure_equilibrium is True
    assert summary.efficiency.metric_kind == "ratio"
    assert summary.efficiency.poa is not None and summary.efficiency.pos is not None
    assert summary.efficiency.poa >= summary.efficiency.pos >= Decimal("1")
    assert summary.efficiency.worst_equilibrium_cost == Decimal("15465.000")


def test_h1_baseline_all_retain_equilibrium_and_weak_dominance() -> None:
    """Evaluate H1 honestly on baseline_sample.yaml under M1 (Open Access)."""
    state, omega, weights = _load_baseline_problem()
    cache = FutureExposureCache()
    eval_res = evaluate_strategic_game(state, omega, OpenAccess(), weights, exposure_cache=cache)
    table = eval_res.payoff_table

    assert len(table.profiles()) == 27

    # Independent brute-force Nash check matches find_pure_nash on all 27 profiles.
    equilibria = find_pure_nash(table)
    brute_force: list[tuple[tuple[Decimal, ...], bool]] = []
    for prof in table.profiles():
        is_ne = True
        is_strict = True
        for i in range(len(table.players)):
            u_i = table.payoffs[prof][i]
            for alt in table.strategy_sets[i]:
                if alt == prof[i]:
                    continue
                u_alt = table.payoffs[(*prof[:i], alt, *prof[i + 1 :])][i]
                if u_alt > u_i:
                    is_ne = False
                    break
                if u_alt == u_i:
                    is_strict = False
            if not is_ne:
                break
        if is_ne:
            brute_force.append((prof, is_strict))
    assert [(eq.profile, eq.strict) for eq in equilibria] == brute_force
    eq_profiles = {eq.profile for eq in equilibria}
    zero = (Decimal("0"), Decimal("0"), Decimal("0"))
    assert zero in eq_profiles

    # Verify unilateral deviation deltas at (0, 0, 0).
    zero_eq = next(eq for eq in equilibria if eq.profile == zero)
    assert zero_eq.strict is False
    assert zero_eq.payoffs == (Decimal("-365.0"), Decimal("-13640.0"), Decimal("-1460.0"))
    assert zero_eq.deviations["H1"][Decimal("0.5")] == Decimal("-86.4")
    assert zero_eq.deviations["H1"][Decimal("1")] == Decimal("-266.1")
    assert zero_eq.deviations["H2"][Decimal("0.5")] == Decimal("0.0")
    assert zero_eq.deviations["H2"][Decimal("1")] == Decimal("0.0")
    assert zero_eq.deviations["H3"][Decimal("0.5")] == Decimal("0.0")
    assert zero_eq.deviations["H3"][Decimal("1")] == Decimal("-63.0")

    # Dominance across all 9 opponent profiles per hospital:
    dom_h1 = check_weak_dominance(table, "H1", 0)
    dom_h2 = check_weak_dominance(table, "H2", 0)
    dom_h3 = check_weak_dominance(table, "H3", 0)

    assert dom_h1.weakly_best_everywhere is True
    assert dom_h1.weakly_dominant is True  # Strictly dominates 0.5 and 1 everywhere

    assert dom_h2.weakly_best_everywhere is True
    assert dom_h2.weakly_dominant is False  # H2 has 0 exportable surplus (indifferent)

    assert dom_h3.weakly_best_everywhere is True
    assert dom_h3.weakly_dominant is False  # Ties 0.5 due to floor(0.5 * 1) == 0; beats 1
    assert dom_h3.strict_advantage_over_each_alt[Decimal("0.5")] is False
    assert dom_h3.strict_advantage_over_each_alt[Decimal("1")] is True
