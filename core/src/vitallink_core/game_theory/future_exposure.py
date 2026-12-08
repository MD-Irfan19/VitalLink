"""One-step future-exposure retention incentive F_i(L_i) and caching (Model 3)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from decimal import Decimal

from vitallink_core.config import BLOOD_GROUPS, BloodGroup
from vitallink_core.mechanisms.access_rules import NoSharingAccess
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import ScenarioSet
from vitallink_core.types import HospitalState, Scenario, Weights

CacheKey = tuple[str, tuple[int, ...], str]

_LOCAL_MATCH_RULE = NoSharingAccess()
_LOCAL_MATCH_WEIGHTS = Weights(lambda_t=0, lambda_p=1, kappa=1)


def _normalize_leftover_vector(leftover_i: Mapping[BloodGroup, int]) -> tuple[int, ...]:
    """Validate and convert hospital leftover stock mapping into a canonical 8-group tuple."""
    known_groups = set(BLOOD_GROUPS)
    for group, qty in leftover_i.items():
        if group not in known_groups:
            raise ValueError(f"Invalid blood group {group!r} in leftover inventory.")
        if isinstance(qty, bool) or not isinstance(qty, int) or qty < 0:
            raise ValueError(
                f"Leftover quantity for {group!r} must be a non-negative integer; got {qty!r}."
            )
    return tuple(leftover_i.get(group, 0) for group in BLOOD_GROUPS)


def local_unmet_demand(
    hospital: str,
    leftover_i: Mapping[BloodGroup, int],
    scenario: Scenario,
) -> int:
    """Solve period-2 local compatibility matching for a single hospital with no sharing."""
    if not isinstance(hospital, str) or not hospital.strip():
        raise ValueError(f"hospital must be a non-empty string; got {hospital!r}.")
    vector = _normalize_leftover_vector(leftover_i)

    inventory = {
        (hospital, group): qty for group, qty in zip(BLOOD_GROUPS, vector, strict=True) if qty > 0
    }
    demand = {
        (hospital, group): scenario.demand.get((hospital, group), 0)
        for group in BLOOD_GROUPS
        if scenario.demand.get((hospital, group), 0) > 0
    }

    state = HospitalState(hospitals=(hospital,), inventory=inventory)
    local_scenario = Scenario(demand=demand, probability=scenario.probability)
    allocation = clear(
        state=state,
        scenario=local_scenario,
        a={hospital: 0.0},
        rule=_LOCAL_MATCH_RULE,
        weights=_LOCAL_MATCH_WEIGHTS,
    )
    return sum(allocation.unmet.values())


@dataclass
class FutureExposureCache:
    """In-process deterministic cache keyed by (hospital, leftover_vector, omega_set_id)."""

    _store: dict[CacheKey, float] = field(default_factory=dict)
    hits: int = 0
    misses: int = 0

    @property
    def evaluations(self) -> int:
        """Total cache lookups (hits + misses)."""
        return self.hits + self.misses

    @property
    def hit_rate(self) -> float:
        """Fraction of lookups served from cache (0.0 when no lookups recorded)."""
        total = self.evaluations
        return self.hits / total if total > 0 else 0.0

    def get(self, key: CacheKey) -> float | None:
        """Retrieve a cached exposure value and update hit/miss counters."""
        if key in self._store:
            self.hits += 1
            return self._store[key]
        self.misses += 1
        return None

    def put(self, key: CacheKey, value: float) -> None:
        """Store a computed exposure value under an immutable cache key."""
        self._store[key] = value

    def clear(self) -> None:
        """Reset stored values and hit/miss statistics."""
        self._store.clear()
        self.hits = 0
        self.misses = 0

    def __len__(self) -> int:
        return len(self._store)


DEFAULT_FUTURE_EXPOSURE_CACHE = FutureExposureCache()


def future_exposure(
    hospital: str,
    leftover_i: Mapping[BloodGroup, int],
    scenario_set: ScenarioSet,
    *,
    cache: FutureExposureCache | None = None,
    use_cache: bool = True,
) -> float:
    """Compute F_i(L_i) = sum_{omega' in Omega} P(omega') * unmet_i(L_i, omega').

    Period 2 uses local compatibility matching only (no transfers, no reserve cap on own
    use, no replenishment). Results are optionally cached by
    ``(hospital, leftover_vector, scenario_set.omega_set_id)``.
    """
    if not isinstance(hospital, str) or not hospital.strip():
        raise ValueError(f"hospital must be a non-empty string; got {hospital!r}.")
    vector = _normalize_leftover_vector(leftover_i)
    key: CacheKey = (hospital, vector, scenario_set.omega_set_id)

    active_cache: FutureExposureCache | None = None
    if use_cache:
        active_cache = DEFAULT_FUTURE_EXPOSURE_CACHE if cache is None else cache
        cached = active_cache.get(key)
        if cached is not None:
            return cached

    total = Decimal("0")
    for named_scenario in scenario_set.scenarios:
        unmet = local_unmet_demand(hospital, leftover_i, named_scenario.scenario)
        total += Decimal(str(named_scenario.scenario.probability)) * Decimal(unmet)

    result = float(total)
    if active_cache is not None:
        active_cache.put(key, result)
    return result
