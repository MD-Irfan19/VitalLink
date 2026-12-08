"""Unit tests for seeded Poisson demand sampling and finite scenario builders."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pytest

from vitallink_core.config import BLOOD_GROUPS, BloodGroup, load_config
from vitallink_core.simulation.demand import make_rng, sample_poisson_demand
from vitallink_core.simulation.scenarios import (
    NamedScenario,
    ScenarioSet,
    build_multi_hospital_surge,
    build_normal_scenario,
    build_single_group_surge,
    build_single_hospital_surge,
    build_standard_scenario_set,
    scenario_set_from_config,
)
from vitallink_core.types import Scenario

REPO_ROOT = Path(__file__).resolve().parents[3]
SAMPLE_CONFIG_PATH = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def test_poisson_sampler_determinism_and_non_negativity() -> None:
    """Identical seeds give identical non-negative integer samples; different seeds can differ."""
    hospitals = ("A", "B", "C")
    rates: dict[tuple[str, BloodGroup], float] = {
        (h, g): 8.0 for h in hospitals for g in BLOOD_GROUPS
    }

    s1 = sample_poisson_demand(hospitals, rates, rng=12345)
    s2 = sample_poisson_demand(hospitals, rates, rng=make_rng(12345))
    s3 = sample_poisson_demand(hospitals, rates, rng=99999)

    assert s1 == s2
    assert s1 != s3
    assert all(isinstance(qty, int) and qty >= 0 for qty in s1.values())
    assert set(s1) == {(h, g) for h in hospitals for g in BLOOD_GROUPS}


def test_poisson_sampler_zero_rates_yield_zero_demand() -> None:
    """Zero base rates or zero multipliers always yield deterministic zero demand."""
    hospitals = ("A", "B")
    rates: dict[tuple[str, BloodGroup], float] = {("A", "O-"): 0.0, ("B", "O+"): 10.0}

    sample = sample_poisson_demand(
        hospitals,
        rates,
        rng=42,
        hospital_multipliers={"B": 0.0},
    )
    assert all(qty == 0 for qty in sample.values())


def test_poisson_sampler_surge_multipliers_increase_mean_statistically() -> None:
    """Surge multiplier increases empirical sample mean proportionally."""
    hospitals = ("A",)
    rates: dict[tuple[str, BloodGroup], float] = {("A", "O+"): 5.0}
    rng_base = np.random.default_rng(2026)
    rng_surge = np.random.default_rng(2026)

    base_total = sum(
        sample_poisson_demand(hospitals, rates, rng=rng_base)[("A", "O+")] for _ in range(200)
    )
    surge_total = sum(
        sample_poisson_demand(hospitals, rates, rng=rng_surge, hospital_multipliers={"A": 3.0})[
            ("A", "O+")
        ]
        for _ in range(200)
    )
    assert surge_total > 2.5 * base_total


@pytest.mark.parametrize("bad_rate", [-1.0, float("nan"), float("inf"), True])
def test_poisson_sampler_rejects_invalid_rates_and_multipliers(bad_rate: Any) -> None:
    """Negative, non-finite, and boolean rates or multipliers are rejected."""
    with pytest.raises(ValueError):
        sample_poisson_demand(("A",), {("A", "O+"): bad_rate}, rng=1)
    with pytest.raises(ValueError):
        sample_poisson_demand(
            ("A",), {("A", "O+"): 5.0}, rng=1, hospital_multipliers={"A": bad_rate}
        )


def test_all_four_scenario_builders_and_stable_omega_set_id() -> None:
    """All four builders produce valid scenarios and deterministic omega_set_id."""
    hospitals = ("A", "B", "C")
    base_demand: dict[tuple[str, BloodGroup], int] = {
        ("A", "O-"): 4,
        ("A", "O+"): 10,
        ("B", "O-"): 2,
        ("B", "O+"): 8,
        ("C", "O-"): 3,
        ("C", "O+"): 6,
    }

    s_norm = build_normal_scenario(hospitals, base_demand, 0.4)
    s_single = build_single_hospital_surge(hospitals, base_demand, "B", 2.0, 0.25)
    s_multi = build_multi_hospital_surge(hospitals, base_demand, ("A", "C"), 1.5, 0.2)
    s_group = build_single_group_surge(hospitals, base_demand, "O-", 2.5, 0.15)

    assert s_norm.kind == "normal"
    assert s_single.kind == "single_hospital_surge"
    assert s_single.scenario.demand[("B", "O+")] == 16
    assert s_single.scenario.demand[("A", "O+")] == 10

    assert s_multi.kind == "multi_hospital_surge"
    assert s_multi.scenario.demand[("A", "O+")] == 15
    assert s_multi.scenario.demand[("C", "O+")] == 9
    assert s_multi.scenario.demand[("B", "O+")] == 8

    assert s_group.kind == "single_group_surge"
    assert s_group.scenario.demand[("A", "O-")] == 10
    assert s_group.scenario.demand[("B", "O-")] == 5
    assert s_group.scenario.demand[("A", "O+")] == 10

    omega1 = ScenarioSet(scenarios=(s_norm, s_single, s_multi, s_group))
    omega2 = build_standard_scenario_set(
        hospitals,
        base_demand,
        surge_hospital="B",
        multi_surge_hospitals=("A", "C"),
        surge_group="O-",
        hospital_surge_multiplier=2.0,
        multi_surge_multiplier=1.5,
        group_surge_multiplier=2.5,
        probabilities=(0.4, 0.25, 0.2, 0.15),
    )
    assert omega1.omega_set_id == omega2.omega_set_id
    assert sum(ns.scenario.probability for ns in omega1.scenarios) == pytest.approx(1.0)


def test_scenario_set_validation_rejects_bad_probabilities_and_duplicate_ids() -> None:
    """ScenarioSet rejects non-normalized probabilities and duplicate IDs without silent repair."""
    s1 = NamedScenario(id="s1", scenario=Scenario(demand={("A", "O+"): 5}, probability=0.4))
    s2 = NamedScenario(id="s2", scenario=Scenario(demand={("A", "O+"): 8}, probability=0.4))
    with pytest.raises(ValueError, match=r"sum to 1\.0"):
        ScenarioSet(scenarios=(s1, s2))

    dup1 = NamedScenario(id="dup", scenario=Scenario(demand={("A", "O+"): 5}, probability=0.5))
    dup2 = NamedScenario(id="dup", scenario=Scenario(demand={("A", "O+"): 8}, probability=0.5))
    with pytest.raises(ValueError, match="Duplicate scenario identifier"):
        ScenarioSet(scenarios=(dup1, dup2))


def test_scenario_set_from_sample_yaml_config() -> None:
    """Sample YAML ProjectConfig converts cleanly into a validated ScenarioSet."""
    cfg = load_config(SAMPLE_CONFIG_PATH)
    omega = scenario_set_from_config(cfg)

    assert len(omega.scenarios) == 3
    assert [ns.id for ns in omega.scenarios] == ["normal", "surge_h2", "surge_o_neg"]
    assert sum(ns.scenario.probability for ns in omega.scenarios) == pytest.approx(1.0)
