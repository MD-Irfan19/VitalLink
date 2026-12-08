"""Finite demand-scenario builders and validated scenario collections (Omega)."""

from __future__ import annotations

import hashlib
import json
import math
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Literal

from vitallink_core.config import BLOOD_GROUPS, PROBABILITY_SUM_TOLERANCE, BloodGroup, ProjectConfig
from vitallink_core.simulation.demand import scale_deterministic_demand
from vitallink_core.types import Scenario

ScenarioKind = Literal[
    "normal",
    "single_hospital_surge",
    "multi_hospital_surge",
    "single_group_surge",
    "custom",
]


def _validate_non_empty_id(value: str, name: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{name} must be a non-empty string; got {value!r}.")
    return value.strip()


def _validate_multiplier(value: object, name: str = "surge_multiplier") -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric) or numeric < 0.0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    return numeric


@dataclass(frozen=True)
class NamedScenario:
    """Immutable demand scenario with stable ID and surge metadata."""

    id: str
    scenario: Scenario
    kind: ScenarioKind = "custom"
    description: str = ""
    surge_hospitals: tuple[str, ...] = ()
    surge_groups: tuple[BloodGroup, ...] = ()
    surge_multiplier: float = 1.0

    def __post_init__(self) -> None:
        clean_id = _validate_non_empty_id(self.id, "scenario.id")
        object.__setattr__(self, "id", clean_id)
        mult = _validate_multiplier(self.surge_multiplier, "surge_multiplier")
        object.__setattr__(self, "surge_multiplier", mult)


def compute_omega_set_id(scenarios: tuple[NamedScenario, ...]) -> str:
    """Compute a deterministic SHA-256 identifier over scenario IDs, probabilities, and demands."""
    payload = [
        {
            "id": ns.id,
            "probability": ns.scenario.probability,
            "kind": ns.kind,
            "demand": [[h, g, q] for (h, g), q in sorted(ns.scenario.demand.items()) if q != 0],
        }
        for ns in scenarios
    ]
    serialized = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class ScenarioSet:
    """Validated finite set Omega of demand scenarios whose probabilities sum to 1."""

    scenarios: tuple[NamedScenario, ...]
    omega_set_id: str = field(init=False)

    def __post_init__(self) -> None:
        if not self.scenarios:
            raise ValueError("ScenarioSet must contain at least one scenario.")

        seen_ids: set[str] = set()
        for ns in self.scenarios:
            if ns.id in seen_ids:
                raise ValueError(f"Duplicate scenario identifier {ns.id!r} in ScenarioSet.")
            seen_ids.add(ns.id)

        total_probability = sum(ns.scenario.probability for ns in self.scenarios)
        if not math.isclose(total_probability, 1.0, rel_tol=0.0, abs_tol=PROBABILITY_SUM_TOLERANCE):
            raise ValueError(
                f"Scenario probabilities must sum to 1.0 (got {total_probability:.8g})."
            )

        object.__setattr__(self, "omega_set_id", compute_omega_set_id(self.scenarios))

    def by_id(self) -> dict[str, NamedScenario]:
        """Return a mapping from scenario ID to NamedScenario."""
        return {ns.id: ns for ns in self.scenarios}


def build_normal_scenario(
    hospitals: tuple[str, ...],
    base_demand: Mapping[tuple[str, BloodGroup], int | float],
    probability: float,
    *,
    scenario_id: str = "normal",
    description: str = "Normal baseline demand",
) -> NamedScenario:
    """Build a normal-demand scenario from baseline demand quantities."""
    demand = scale_deterministic_demand(hospitals, base_demand)
    return NamedScenario(
        id=scenario_id,
        scenario=Scenario(demand=demand, probability=probability),
        kind="normal",
        description=description,
        surge_multiplier=1.0,
    )


def build_single_hospital_surge(
    hospitals: tuple[str, ...],
    base_demand: Mapping[tuple[str, BloodGroup], int | float],
    surge_hospital: str,
    multiplier: float,
    probability: float,
    *,
    scenario_id: str | None = None,
    description: str = "",
) -> NamedScenario:
    """Build a single-hospital demand surge scenario."""
    if surge_hospital not in hospitals:
        raise ValueError(f"surge_hospital {surge_hospital!r} is not in hospitals {hospitals}.")
    mult = _validate_multiplier(multiplier, "multiplier")
    demand = scale_deterministic_demand(
        hospitals,
        base_demand,
        hospital_multipliers={surge_hospital: mult},
    )
    resolved_id = scenario_id or f"surge_{surge_hospital}"
    resolved_desc = description or f"Demand surge (x{mult:g}) at {surge_hospital}"
    return NamedScenario(
        id=resolved_id,
        scenario=Scenario(demand=demand, probability=probability),
        kind="single_hospital_surge",
        description=resolved_desc,
        surge_hospitals=(surge_hospital,),
        surge_multiplier=mult,
    )


def build_multi_hospital_surge(
    hospitals: tuple[str, ...],
    base_demand: Mapping[tuple[str, BloodGroup], int | float],
    surge_hospitals: tuple[str, ...],
    multiplier: float,
    probability: float,
    *,
    scenario_id: str | None = None,
    description: str = "",
) -> NamedScenario:
    """Build a multi-hospital demand surge scenario."""
    if len(surge_hospitals) < 2 or len(set(surge_hospitals)) != len(surge_hospitals):
        raise ValueError(
            f"multi_hospital_surge requires at least two unique hospitals; got {surge_hospitals!r}."
        )
    unknown = [h for h in surge_hospitals if h not in hospitals]
    if unknown:
        raise ValueError(f"surge_hospitals contains unknown hospitals: {unknown}.")
    mult = _validate_multiplier(multiplier, "multiplier")
    demand = scale_deterministic_demand(
        hospitals,
        base_demand,
        hospital_multipliers={h: mult for h in surge_hospitals},
    )
    resolved_id = scenario_id or f"surge_multi_{'_'.join(surge_hospitals)}"
    resolved_desc = (
        description or f"Multi-hospital surge (x{mult:g}) at {', '.join(surge_hospitals)}"
    )
    return NamedScenario(
        id=resolved_id,
        scenario=Scenario(demand=demand, probability=probability),
        kind="multi_hospital_surge",
        description=resolved_desc,
        surge_hospitals=tuple(surge_hospitals),
        surge_multiplier=mult,
    )


def build_single_group_surge(
    hospitals: tuple[str, ...],
    base_demand: Mapping[tuple[str, BloodGroup], int | float],
    surge_group: BloodGroup,
    multiplier: float,
    probability: float,
    *,
    target_hospitals: tuple[str, ...] | None = None,
    scenario_id: str | None = None,
    description: str = "",
) -> NamedScenario:
    """Build a single-blood-group demand surge scenario across target or all hospitals."""
    if surge_group not in BLOOD_GROUPS:
        raise ValueError(f"Invalid surge_group {surge_group!r}.")
    mult = _validate_multiplier(multiplier, "multiplier")

    if target_hospitals is None:
        h_mults = None
        affected = hospitals
    else:
        if not target_hospitals or len(set(target_hospitals)) != len(target_hospitals):
            raise ValueError("target_hospitals must be non-empty and unique when supplied.")
        unknown = [h for h in target_hospitals if h not in hospitals]
        if unknown:
            raise ValueError(f"target_hospitals contains unknown hospitals: {unknown}.")
        h_mults = {h: mult for h in hospitals if h in target_hospitals}
        # Only multiply the target blood group at target hospitals; compute directly if subset.
        affected = tuple(target_hospitals)

    if target_hospitals is None:
        demand = scale_deterministic_demand(
            hospitals,
            base_demand,
            group_multipliers={surge_group: mult},
        )
    else:
        # Apply surge_group multiplier strictly on target_hospitals and 1.0 elsewhere.
        unscaled = scale_deterministic_demand(hospitals, base_demand)
        surged = scale_deterministic_demand(
            hospitals,
            base_demand,
            group_multipliers={surge_group: mult},
        )
        demand = dict(unscaled)
        for h in target_hospitals:
            demand[(h, surge_group)] = surged[(h, surge_group)]
        _ = h_mults

    resolved_id = scenario_id or f"surge_group_{surge_group}"
    resolved_desc = description or f"Blood group {surge_group} surge (x{mult:g})"
    return NamedScenario(
        id=resolved_id,
        scenario=Scenario(demand=demand, probability=probability),
        kind="single_group_surge",
        description=resolved_desc,
        surge_hospitals=tuple(affected),
        surge_groups=(surge_group,),
        surge_multiplier=mult,
    )


def build_standard_scenario_set(
    hospitals: tuple[str, ...],
    base_demand: Mapping[tuple[str, BloodGroup], int | float],
    *,
    surge_hospital: str,
    multi_surge_hospitals: tuple[str, ...],
    surge_group: BloodGroup,
    hospital_surge_multiplier: float = 2.0,
    multi_surge_multiplier: float = 1.5,
    group_surge_multiplier: float = 2.0,
    probabilities: tuple[float, float, float, float] = (0.4, 0.25, 0.2, 0.15),
) -> ScenarioSet:
    """Build a 4-scenario Omega with normal, single-hospital, multi-hospital, and group surge."""
    p_normal, p_single, p_multi, p_group = probabilities
    return ScenarioSet(
        scenarios=(
            build_normal_scenario(hospitals, base_demand, p_normal),
            build_single_hospital_surge(
                hospitals, base_demand, surge_hospital, hospital_surge_multiplier, p_single
            ),
            build_multi_hospital_surge(
                hospitals, base_demand, multi_surge_hospitals, multi_surge_multiplier, p_multi
            ),
            build_single_group_surge(
                hospitals, base_demand, surge_group, group_surge_multiplier, p_group
            ),
        )
    )


def scenario_set_from_config(config: ProjectConfig) -> ScenarioSet:
    """Convert a validated ``ProjectConfig`` scenario list into an immutable ``ScenarioSet``."""
    named: list[NamedScenario] = []
    for item in config.scenarios:
        demand = {
            (hospital_id, group): qty
            for hospital_id, group_map in item.demand.items()
            for group, qty in group_map.items()
        }
        named.append(
            NamedScenario(
                id=item.id,
                scenario=Scenario(demand=demand, probability=item.probability),
                kind="custom",
                description=item.name,
            )
        )
    return ScenarioSet(scenarios=tuple(named))
