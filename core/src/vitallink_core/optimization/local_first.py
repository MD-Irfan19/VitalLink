"""Step 0 local-first exact-match allocation (PROJECT_OVERVIEW.md Section 7, Model 2)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from types import MappingProxyType

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.types import HospitalState, Scenario


@dataclass(frozen=True)
class LocalFirstResult:
    """Outputs of Step 0 local-first allocation: y^0_{ig}, I_hat_{ig}, q_hat_{ig}."""

    local_exact_match: Mapping[tuple[str, BloodGroup], int]
    residual_inventory: Mapping[tuple[str, BloodGroup], int]
    residual_demand: Mapping[tuple[str, BloodGroup], int]

    def __post_init__(self) -> None:
        object.__setattr__(
            self, "local_exact_match", MappingProxyType(dict(self.local_exact_match))
        )
        object.__setattr__(
            self, "residual_inventory", MappingProxyType(dict(self.residual_inventory))
        )
        object.__setattr__(self, "residual_demand", MappingProxyType(dict(self.residual_demand)))


def local_first(state: HospitalState, scenario: Scenario) -> LocalFirstResult:
    """Serve each hospital's identical-group demand from its own inventory first.

    Implements:
        y^0_{ig} = min(I_{ig}, q_{ig})
        I_hat_{ig} = I_{ig} - y^0_{ig}
        q_hat_{ig} = q_{ig} - y^0_{ig}
    """
    known_hospitals = set(state.hospitals)
    unknown_demand_hospitals = sorted({h for h, _ in scenario.demand} - known_hospitals)
    if unknown_demand_hospitals:
        raise ValueError(
            f"Scenario demand references unknown hospitals: {unknown_demand_hospitals}."
        )

    matched: dict[tuple[str, BloodGroup], int] = {}
    resid_inv: dict[tuple[str, BloodGroup], int] = {}
    resid_dem: dict[tuple[str, BloodGroup], int] = {}

    for hospital in state.hospitals:
        for group in BLOOD_GROUPS:
            key = (hospital, group)
            stock = state.inventory.get(key, 0)
            demand = scenario.demand.get(key, 0)
            y0 = min(stock, demand)
            matched[key] = y0
            resid_inv[key] = stock - y0
            resid_dem[key] = demand - y0

    return LocalFirstResult(
        local_exact_match=matched,
        residual_inventory=resid_inv,
        residual_demand=resid_dem,
    )
