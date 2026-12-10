"""Unit tests for VitalLink configuration models and YAML loader."""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

import pytest
import yaml
from pydantic import ValidationError

from vitallink_core.config import (
    BLOOD_GROUPS,
    FROZEN_SHARING_LEVELS,
    ProjectConfig,
    load_config,
    load_config_from_yaml,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
SAMPLE_CONFIG_PATH = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def _minimal_valid_payload() -> dict[str, Any]:
    """Return a minimal valid configuration payload for mutation in validation tests."""
    return {
        "experiment": {
            "name": "test_experiment",
            "seed": 42,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0", "M1", "M2"],
        },
        "weights": {
            "lambda_s": 1000,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 50,
            "kappa": 1,
            "theta": 0.5,
        },
        "hospitals": [
            {
                "id": "A",
                "name": "Hospital A",
                "inventory": {"O+": 30},
                "reserve": {"O+": 8},
            },
            {
                "id": "B",
                "name": "Hospital B",
                "inventory": {"O+": 5},
                "reserve": {"O+": 0},
            },
            {
                "id": "C",
                "name": "Hospital C",
                "inventory": {"O+": 15},
                "reserve": {"O+": 5},
            },
        ],
        "transport_costs": {
            "A": {"A": 0, "B": 4, "C": 6},
            "B": {"A": 4, "B": 0, "C": 5},
            "C": {"A": 6, "B": 5, "C": 0},
        },
        "scenarios": [
            {
                "id": "s1",
                "name": "Baseline",
                "probability": 0.6,
                "demand": {
                    "A": {"O+": 10},
                    "B": {"O+": 20},
                    "C": {"O+": 12},
                },
            },
            {
                "id": "s2",
                "name": "Surge",
                "probability": 0.4,
                "demand": {
                    "A": {"O+": 12},
                    "B": {"O+": 25},
                    "C": {"O+": 12},
                },
            },
        ],
    }


def test_sample_yaml_loads_successfully() -> None:
    """The sample YAML configuration under experiments/configs/ validates cleanly."""
    config = load_config(SAMPLE_CONFIG_PATH)

    assert isinstance(config, ProjectConfig)
    assert config.experiment.name == "baseline_n3_sample"
    assert len(config.hospitals) == 3
    assert tuple(config.experiment.sharing_levels) == FROZEN_SHARING_LEVELS
    assert len(BLOOD_GROUPS) == 8
    assert sum(scenario.probability for scenario in config.scenarios) == pytest.approx(1.0)


def test_negative_inventory_is_rejected() -> None:
    """Negative stock quantities must fail validation."""
    payload = _minimal_valid_payload()
    payload["hospitals"][0]["inventory"]["O+"] = -1

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


def test_negative_demand_is_rejected() -> None:
    """Negative demand quantities must fail validation."""
    payload = _minimal_valid_payload()
    payload["scenarios"][0]["demand"]["B"]["O+"] = -5

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


def test_negative_reserve_is_rejected() -> None:
    """Negative protected reserves must fail validation."""
    payload = _minimal_valid_payload()
    payload["hospitals"][0]["reserve"]["O+"] = -1

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


def test_reserve_exceeding_inventory_is_rejected() -> None:
    """Protected reserves greater than corresponding stock must fail validation."""
    payload = _minimal_valid_payload()
    payload["hospitals"][0]["inventory"]["O+"] = 10
    payload["hospitals"][0]["reserve"]["O+"] = 11

    with pytest.raises(ValidationError, match="cannot exceed inventory"):
        ProjectConfig.model_validate(payload)


def test_reserve_without_matching_inventory_is_rejected() -> None:
    """Positive reserve for a blood group omitted from inventory (implicit 0) must fail."""
    payload = _minimal_valid_payload()
    payload["hospitals"][1]["reserve"]["A+"] = 2

    with pytest.raises(ValidationError, match="cannot exceed inventory"):
        ProjectConfig.model_validate(payload)


@pytest.mark.parametrize("valid_level", [0, 0.0, 0.5, 1, 1.0], ids=repr)
def test_valid_sharing_levels_are_accepted(valid_level: int | float) -> None:
    """Numeric sharing levels in the frozen {0, 0.5, 1} strategy set must pass validation."""
    payload = _minimal_valid_payload()
    payload["experiment"]["sharing_levels"] = [valid_level]
    payload["experiment"]["fixed_profile"] = {"A": valid_level, "B": 0, "C": 1}

    config = ProjectConfig.model_validate(payload)
    assert config.experiment.sharing_levels == [float(valid_level)]
    assert config.experiment.fixed_profile == {"A": float(valid_level), "B": 0.0, "C": 1.0}


@pytest.mark.parametrize("bad_level", [-0.5, 0.25, 0.75, 1.5, True, "0.5"], ids=repr)
def test_invalid_sharing_levels_are_rejected(bad_level: Any) -> None:
    """Non-numeric or out-of-set sharing levels must fail validation."""
    payload = _minimal_valid_payload()
    payload["experiment"]["sharing_levels"] = [0, bad_level, 1]

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


def test_invalid_fixed_profile_sharing_level_is_rejected() -> None:
    """Fixed strategy profile values outside {0, 0.5, 1} must fail validation."""
    payload = _minimal_valid_payload()
    payload["experiment"]["fixed_profile"] = {"A": 0.3, "B": 1, "C": 0}

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


@pytest.mark.parametrize("bad_prob", [-0.1, 1.1, True])
def test_invalid_single_scenario_probability_is_rejected(bad_prob: Any) -> None:
    """Individual scenario probabilities outside [0, 1] or booleans must fail validation."""
    payload = _minimal_valid_payload()
    payload["scenarios"][0]["probability"] = bad_prob

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


@pytest.mark.parametrize("probs", [[0.3, 0.3], [0.7, 0.5]])
def test_scenario_probabilities_not_summing_to_one_are_rejected(probs: list[float]) -> None:
    """Scenario probabilities that do not sum to 1 must fail validation."""
    payload = _minimal_valid_payload()
    payload["scenarios"][0]["probability"] = probs[0]
    payload["scenarios"][1]["probability"] = probs[1]

    with pytest.raises(ValidationError, match=r"sum to 1\.0"):
        ProjectConfig.model_validate(payload)


def test_empty_scenarios_are_rejected() -> None:
    """An empty scenario list must fail validation."""
    payload = _minimal_valid_payload()
    payload["scenarios"] = []

    with pytest.raises(ValidationError):
        ProjectConfig.model_validate(payload)


def test_duplicate_hospital_identifiers_are_rejected() -> None:
    """Duplicate hospital identifiers must fail validation."""
    payload = _minimal_valid_payload()
    payload["hospitals"][2]["id"] = "A"

    with pytest.raises(ValidationError, match="Duplicate hospital identifiers"):
        ProjectConfig.model_validate(payload)


def test_duplicate_scenario_identifiers_are_rejected() -> None:
    """Duplicate scenario identifiers must fail validation."""
    payload = _minimal_valid_payload()
    payload["scenarios"][1]["id"] = "s1"

    with pytest.raises(ValidationError, match="Duplicate scenario identifiers"):
        ProjectConfig.model_validate(payload)


@pytest.mark.parametrize("hospital_count", [2, 6])
def test_hospital_count_outside_scope_is_rejected(hospital_count: int) -> None:
    """Hospital counts outside the frozen 3-5 scope must fail validation."""
    payload = _minimal_valid_payload()
    base_hospitals = copy.deepcopy(payload["hospitals"])
    if hospital_count < 3:
        payload["hospitals"] = base_hospitals[:hospital_count]
        payload["scenarios"] = [
            {
                "id": "s1",
                "probability": 1.0,
                "demand": {"A": {"O+": 5}, "B": {"O+": 5}},
            }
        ]
        payload["transport_costs"] = {}
    else:
        payload["hospitals"] = [
            {"id": f"H{i}", "inventory": {"O+": 10}, "reserve": {"O+": 2}}
            for i in range(hospital_count)
        ]
        payload["scenarios"] = [
            {
                "id": "s1",
                "probability": 1.0,
                "demand": {f"H{i}": {"O+": 5} for i in range(hospital_count)},
            }
        ]
        payload["transport_costs"] = {}

    with pytest.raises(ValidationError, match="between 3 and 5"):
        ProjectConfig.model_validate(payload)


def test_unknown_hospital_in_scenario_demand_is_rejected() -> None:
    """Scenario demand referencing an unknown hospital ID must fail validation."""
    payload = _minimal_valid_payload()
    payload["scenarios"][0]["demand"]["UNKNOWN"] = {"O+": 5}

    with pytest.raises(ValidationError, match="unknown hospitals"):
        ProjectConfig.model_validate(payload)


def test_yaml_loader_rejects_non_mapping_root() -> None:
    """YAML documents whose root is not a mapping must fail cleanly."""
    with pytest.raises(ValueError, match="must be a mapping"):
        load_config_from_yaml(yaml.safe_dump(["not", "a", "mapping"]))


def test_optional_experiments_and_sensitivity_config_validation() -> None:
    """Optional Stage C experiment selection and E7 sweep grids validate cleanly."""
    payload = _minimal_valid_payload()
    payload["experiment"]["experiments"] = ["E1", "E3", "E7"]
    payload["experiment"]["oracle_instances"] = 4
    payload["experiment"]["repeated_game_targets"] = ["full_sharing"]
    payload["experiment"]["sweeps"] = {
        "reserve_scale": [0.0, 1.0, 2.0],
        "theta": [0.0, 0.5, 1.0],
        "grid_2d": {
            "param1": "reserve_scale",
            "values1": [0.5, 1.0],
            "param2": "theta",
            "values2": [0.25, 0.75],
        },
    }
    cfg = ProjectConfig.model_validate(payload)
    assert cfg.experiment.experiments == ["E1", "E3", "E7"]
    assert cfg.experiment.sweeps is not None
    assert cfg.experiment.sweeps.grid_2d is not None

    bad_grid = copy.deepcopy(payload)
    bad_grid["experiment"]["sweeps"]["grid_2d"]["param2"] = "reserve_scale"
    with pytest.raises(ValidationError, match="must be distinct"):
        ProjectConfig.model_validate(bad_grid)

    bad_theta_grid = copy.deepcopy(payload)
    bad_theta_grid["experiment"]["sweeps"]["grid_2d"]["values2"] = [0.5, 1.5]
    with pytest.raises(ValidationError, match="theta must lie in"):
        ProjectConfig.model_validate(bad_theta_grid)
