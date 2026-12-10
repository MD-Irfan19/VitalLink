"""Phase 6 architecture & reproducibility foundation: RNG, CRN, Parquet, and manifests.

Stage B foundation modules used by E1-E7 runners, CI/snapshot verification, and publishing:
- Deterministic SeedSequence replication (`[master_seed, replicate_id]`)
- Shared U[0, 1) draws coupled across rate perturbations via exact Poisson inverse-CDF
- Byte-deterministic PyArrow Parquet serialization and SHA-256 artifact manifests
"""

from __future__ import annotations

import concurrent.futures
import hashlib
import importlib.metadata
import json
import math
import multiprocessing
import platform
import re
import subprocess
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, localcontext
from fractions import Fraction
from pathlib import Path
from types import MappingProxyType
from typing import Any, Literal

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq
from pydantic import Field

from vitallink_core.config import (
    BLOOD_GROUPS,
    BloodGroup,
    ExperimentCode,
    MechanismCode,
    ProjectConfig,
    RepeatedGameTarget,
    SensitivityConfig,
    StrictModel,
    SweepParameter,
    load_config,
)
from vitallink_core.evaluation.metrics import (
    EfficiencyGapResult,
    ProfileMetrics,
    _build_efficiency_gap_result,
    compute_profile_metrics,
    cooperation_efficiency,
)
from vitallink_core.evaluation.social_cost import (
    ExpectedSocialCost,
    SocialCostProfileEvaluation,
    evaluate_social_costs_and_benchmarks,
    social_cost,
)
from vitallink_core.game_theory.equilibrium import (
    EquilibriumAnalysis,
    GameEvaluation,
    PayoffTable,
    analyze_equilibria,
    check_weak_dominance,
    evaluate_strategic_game,
)
from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.game_theory.repeated_game import repeated_game_report
from vitallink_core.game_theory.strategies import (
    StrategyTuple,
    enumerate_profiles,
    normalize_strategy_level,
    profile_to_dict,
)
from vitallink_core.game_theory.utility import HospitalWeights, expected_utility
from vitallink_core.logic.compatibility import (
    compat_matrix,
    compatible,
    derivation,
    substitution_penalty,
)
from vitallink_core.mechanisms.access_rules import (
    NoSharingAccess,
    OpenAccess,
    ReciprocityAccess,
    get_access_rule,
)
from vitallink_core.optimization.allocator import clear
from vitallink_core.optimization.flow_network import prepare_scaled_costs
from vitallink_core.optimization.local_first import local_first
from vitallink_core.simulation.demand import scale_deterministic_demand
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet, scenario_set_from_config
from vitallink_core.types import Allocation, HospitalState, Scenario, Weights

ARTIFACT_SCHEMA_VERSION = "1.0.0"
PUBLISHED_SCHEMA_VERSION = "1.0.0"
RNG_ALGORITHM = "PCG64"
SEED_DERIVATION_STRATEGY = (
    "numpy.random.SeedSequence([master_seed, replicate_id]) -> "
    "canonical U[0, 1) stream + Poisson inverse-CDF coupling"
)
DEFAULT_RESULTS_DIR = Path("experiments/results")
DEFAULT_PUBLISHED_DIR = Path("frontend/public/data")

_SAFE_RUN_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
_WINDOWS_RESERVED_DEVICES = frozenset(
    {
        "CON",
        "PRN",
        "AUX",
        "NUL",
        *(f"COM{i}" for i in range(1, 10)),
        *(f"LPT{i}" for i in range(1, 10)),
    }
)

ExecutionMode = Literal["serial", "multiprocessing"]


def _validate_execution_params(execution_mode: ExecutionMode, workers: int) -> int:
    """Validate execution mode and worker count consistently across Stage D paths."""
    if execution_mode not in ("serial", "multiprocessing"):
        raise ValueError(
            f"execution_mode must be 'serial' or 'multiprocessing'; got {execution_mode!r}."
        )
    if isinstance(workers, bool) or not isinstance(workers, int) or workers < 1:
        raise ValueError(f"workers must be a positive integer >= 1; got {workers!r}.")
    if execution_mode == "serial" and workers != 1:
        raise ValueError("serial execution requires workers == 1.")
    return workers


def _run_spawn_pool[TIn, TOut](
    worker_fn: Callable[[TIn], TOut],
    tasks: Sequence[TIn],
    *,
    max_workers: int,
) -> list[TOut]:
    """Run top-level picklable ``worker_fn`` across ``tasks`` using Windows-safe ``spawn``.

    Preserves deterministic task submission order on return, cancels queued work immediately
    on any worker failure, shuts down the pool cleanly, and re-raises worker exceptions.
    """
    if not tasks:
        return []
    mp_ctx = multiprocessing.get_context("spawn")
    with concurrent.futures.ProcessPoolExecutor(
        max_workers=max_workers, mp_context=mp_ctx
    ) as executor:
        futures = [executor.submit(worker_fn, task) for task in tasks]
        try:
            concurrent.futures.wait(futures, return_when=concurrent.futures.FIRST_EXCEPTION)
            for fut in futures:
                if fut.done():
                    exc = fut.exception()
                    if exc is not None:
                        raise exc
            return [fut.result() for fut in futures]
        except Exception:
            for fut in futures:
                fut.cancel()
            executor.shutdown(wait=True, cancel_futures=True)
            raise


def _validate_non_negative_int(value: object, name: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise ValueError(f"{name} must be a non-negative integer; got {value!r}.")
    return value


def _validate_non_negative_finite(value: object, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric) or numeric < 0.0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    return numeric


def sha256_bytes(data: bytes) -> str:
    """Return lowercase hex SHA-256 digest of ``data``."""
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    """Return lowercase hex SHA-256 digest of file at ``path``."""
    hasher = hashlib.sha256()
    with path.open("rb") as fh:
        while chunk := fh.read(65536):
            hasher.update(chunk)
    return hasher.hexdigest()


def canonical_json_bytes(payload: Any) -> bytes:
    """Serialize JSON payload canonically with sorted keys and no whitespace/NaN."""
    text = json.dumps(payload, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return text.encode("utf-8")


def canonical_config_hash(config: ProjectConfig) -> str:
    """Compute canonical SHA-256 hash of a validated ``ProjectConfig``."""
    return sha256_bytes(canonical_json_bytes(config.model_dump(mode="json")))


def derive_replicate_seed(master_seed: int, replicate_id: int) -> np.random.SeedSequence:
    """Derive an order-independent ``SeedSequence`` from ``(master_seed, replicate_id)``."""
    clean_master = _validate_non_negative_int(master_seed, "master_seed")
    clean_rep = _validate_non_negative_int(replicate_id, "replicate_id")
    return np.random.SeedSequence([clean_master, clean_rep])


def make_replicate_rng(master_seed: int, replicate_id: int) -> np.random.Generator:
    """Construct an isolated ``PCG64`` Generator for a single Monte Carlo replicate."""
    return np.random.default_rng(derive_replicate_seed(master_seed, replicate_id))


def poisson_inverse_cdf(u: float, rate: float) -> int:
    """Evaluate exact monotonic Poisson quantile F^{-1}(u; rate) = min{k >= 0 : P(X <= k) > u}.

    Uses 60-digit ``Decimal`` recurrence (direct from ``k = 0`` for ``rate <= 200``, and
    mode-anchored ratio recurrence around ``floor(rate)`` with relative tail cutoff ``< 1e-65``
    and subnormal-safe ``u * 1e-15`` left bound for ``rate > 200``). Avoids IEEE-754 float64
    cumulative absorption near ``u -> 1`` and preserves strict monotonicity in both ``u`` and
    ``rate`` across all rates and representable float64 uniforms ``[0, 1)``.
    """
    if isinstance(u, bool) or not isinstance(u, (int, float)):
        raise ValueError(f"u must be a finite float in [0, 1); got {u!r}.")
    u_val = float(u)
    if not math.isfinite(u_val) or u_val < 0.0 or u_val >= 1.0:
        raise ValueError(f"u must lie in [0, 1); got {u!r}.")

    lam = _validate_non_negative_finite(rate, "rate")
    if lam == 0.0 or u_val == 0.0:
        return 0
    if -lam > math.log(u_val):
        return 0

    with localcontext() as ctx:
        ctx.prec = 60
        lam_dec = Decimal.from_float(lam) if isinstance(lam, float) else Decimal(lam)
        u_dec = Decimal.from_float(u_val)

        if lam <= 200.0:
            p = (-lam_dec).exp()
            cdf = p
            k = 0
            while cdf <= u_dec:
                k += 1
                p = (p * lam_dec) / Decimal(k)
                cdf += p
            return k

        # Mode-anchored ratio recurrence in Decimal(prec=60): zero exp/lgamma underflow,
        # negligible tail mass < 1e-65 (or < u_dec * 1e-15 for ultra-small u < 1e-50).
        mode = math.floor(lam)
        right_weights: list[Decimal] = []
        q = Decimal(1)
        k = mode
        while q > Decimal("1e-65"):
            right_weights.append(q)
            k += 1
            q = (q * lam_dec) / Decimal(k)

        left_stop = Decimal("1e-65") if u_val >= 1e-50 else u_dec * Decimal("1e-15")
        left_pairs: list[tuple[int, Decimal]] = []
        q = Decimal(1)
        k = mode
        while k > 0 and q > left_stop:
            q = (q * Decimal(k)) / lam_dec
            k -= 1
            left_pairs.append((k, q))

        total_weight = sum((w for _, w in left_pairs), Decimal(0)) + sum(right_weights, Decimal(0))
        target = u_dec * total_weight
        cumulative = Decimal(0)
        for kk, ww in reversed(left_pairs):
            cumulative += ww
            if cumulative > target:
                return kk
        for offset, ww in enumerate(right_weights):
            cumulative += ww
            if cumulative > target:
                return mode + offset
        return mode + len(right_weights) - 1


@dataclass(frozen=True)
class ReplicateUniforms:
    """Immutable shared U[0, 1) draw cube for a single Monte Carlo replicate."""

    replicate_id: int
    master_seed: int
    scenario_ids: tuple[str, ...]
    hospitals: tuple[str, ...]
    uniforms: Mapping[tuple[str, str, BloodGroup], float]
    digest: str

    def __post_init__(self) -> None:
        object.__setattr__(self, "uniforms", MappingProxyType(dict(self.uniforms)))


def draw_replicate_uniforms(config: ProjectConfig, replicate_id: int) -> ReplicateUniforms:
    """Draw canonical U[0, 1) variates once per replicate across all (scenario, hospital, group)."""
    rng = make_replicate_rng(config.experiment.seed, replicate_id)
    scenario_ids = tuple(scen.id for scen in config.scenarios)
    hospitals = tuple(h.id for h in config.hospitals)

    draws: dict[tuple[str, str, BloodGroup], float] = {}
    canonical_rows: list[list[Any]] = []
    for s_id in scenario_ids:
        for h_id in hospitals:
            for group in BLOOD_GROUPS:
                u = float(rng.random())
                draws[(s_id, h_id, group)] = u
                canonical_rows.append([s_id, h_id, group, repr(u)])

    digest = sha256_bytes(canonical_json_bytes(canonical_rows))
    return ReplicateUniforms(
        replicate_id=replicate_id,
        master_seed=config.experiment.seed,
        scenario_ids=scenario_ids,
        hospitals=hospitals,
        uniforms=draws,
        digest=digest,
    )


def sample_replicate_scenario_set(
    config: ProjectConfig,
    uniforms: ReplicateUniforms,
    *,
    scenario_multipliers: Mapping[str, float] | None = None,
    hospital_multipliers: Mapping[str, float] | None = None,
    group_multipliers: Mapping[BloodGroup, float] | None = None,
) -> ScenarioSet:
    """Map shared ``ReplicateUniforms`` into a realized ``ScenarioSet`` via Poisson inverse-CDF.

    Preserves every configured scenario ID and probability P(omega). Applying multipliers
    reuses the exact same ``uniforms`` (common random numbers + monotone rate coupling).
    """
    expected_scenarios = tuple(s.id for s in config.scenarios)
    expected_hospitals = tuple(h.id for h in config.hospitals)
    if uniforms.scenario_ids != expected_scenarios or uniforms.hospitals != expected_hospitals:
        raise ValueError("ReplicateUniforms dimensions do not match ProjectConfig.")

    s_mults: dict[str, float] = {}
    if scenario_multipliers is not None:
        known_s = set(expected_scenarios)
        for s_id, mult in scenario_multipliers.items():
            if s_id not in known_s:
                raise ValueError(f"scenario_multipliers references unknown scenario {s_id!r}.")
            s_mults[s_id] = _validate_non_negative_finite(mult, f"scenario_multipliers[{s_id!r}]")

    h_mults: dict[str, float] = {}
    if hospital_multipliers is not None:
        known_h = set(expected_hospitals)
        for h_id, mult in hospital_multipliers.items():
            if h_id not in known_h:
                raise ValueError(f"hospital_multipliers references unknown hospital {h_id!r}.")
            h_mults[h_id] = _validate_non_negative_finite(mult, f"hospital_multipliers[{h_id!r}]")

    g_mults: dict[BloodGroup, float] = {}
    if group_multipliers is not None:
        known_g = set(BLOOD_GROUPS)
        for grp, mult in group_multipliers.items():
            if grp not in known_g:
                raise ValueError(f"group_multipliers references invalid blood group {grp!r}.")
            g_mults[grp] = _validate_non_negative_finite(mult, f"group_multipliers[{grp!r}]")

    named_list: list[NamedScenario] = []
    for cfg_scen in config.scenarios:
        s_mult = s_mults.get(cfg_scen.id, 1.0)
        realized_demand: dict[tuple[str, BloodGroup], int] = {}
        for h_id in expected_hospitals:
            h_mult = h_mults.get(h_id, 1.0)
            cfg_group_map = cfg_scen.demand.get(h_id, {})
            for group in BLOOD_GROUPS:
                base_rate = float(cfg_group_map.get(group, 0))
                g_mult = g_mults.get(group, 1.0)
                effective_rate = base_rate * s_mult * h_mult * g_mult
                u_val = uniforms.uniforms[(cfg_scen.id, h_id, group)]
                qty = poisson_inverse_cdf(u_val, effective_rate)
                if qty > 0:
                    realized_demand[(h_id, group)] = qty
        named_list.append(
            NamedScenario(
                id=cfg_scen.id,
                scenario=Scenario(demand=realized_demand, probability=cfg_scen.probability),
                kind="custom",
                description=cfg_scen.name,
            )
        )
    return ScenarioSet(scenarios=tuple(named_list))


@dataclass(frozen=True)
class MonteCarloReplicate:
    """Prepared CRN replicate holding either finite Omega or Poisson-sampled Omega^{(r)}."""

    replicate_id: int
    is_sampled: bool
    scenario_set: ScenarioSet
    uniforms: ReplicateUniforms | None
    crn_draw_digest: str


def _prepare_single_mc_replicate(
    config: ProjectConfig,
    rep_id: int,
    *,
    scenario_multipliers: Mapping[str, float] | None = None,
    hospital_multipliers: Mapping[str, float] | None = None,
    group_multipliers: Mapping[BloodGroup, float] | None = None,
) -> MonteCarloReplicate:
    """Prepare one deterministic finite-Omega (draws=0) or CRN Poisson replicate."""
    draws = config.experiment.monte_carlo_draws
    if draws == 0:
        if rep_id != 0:
            raise ValueError(f"Finite-Omega mode only defines replicate 0; got {rep_id!r}.")
        if any(
            m is not None for m in (scenario_multipliers, hospital_multipliers, group_multipliers)
        ):
            raise ValueError(
                "Rate multipliers are only applicable during Poisson sampling or explicit scaling."
            )
        base_set = scenario_set_from_config(config)
        return MonteCarloReplicate(
            replicate_id=0,
            is_sampled=False,
            scenario_set=base_set,
            uniforms=None,
            crn_draw_digest=base_set.omega_set_id,
        )

    if rep_id < 0 or rep_id >= draws:
        raise ValueError(f"replicate_id {rep_id} out of bounds for draws={draws}.")
    unif = draw_replicate_uniforms(config, rep_id)
    scen_set = sample_replicate_scenario_set(
        config,
        unif,
        scenario_multipliers=scenario_multipliers,
        hospital_multipliers=hospital_multipliers,
        group_multipliers=group_multipliers,
    )
    return MonteCarloReplicate(
        replicate_id=rep_id,
        is_sampled=True,
        scenario_set=scen_set,
        uniforms=unif,
        crn_draw_digest=unif.digest,
    )


def prepare_mc_replicates(
    config: ProjectConfig,
    *,
    scenario_multipliers: Mapping[str, float] | None = None,
    hospital_multipliers: Mapping[str, float] | None = None,
    group_multipliers: Mapping[BloodGroup, float] | None = None,
) -> tuple[MonteCarloReplicate, ...]:
    """Prepare either the deterministic finite Omega (draws=0) or N CRN Poisson replicates."""
    draws = config.experiment.monte_carlo_draws
    count = 1 if draws == 0 else draws
    return tuple(
        _prepare_single_mc_replicate(
            config,
            rep_id,
            scenario_multipliers=scenario_multipliers,
            hospital_multipliers=hospital_multipliers,
            group_multipliers=group_multipliers,
        )
        for rep_id in range(count)
    )


@dataclass(frozen=True)
class RunPaths:
    """Canonical file paths inside an experiment run directory."""

    run_dir: Path
    manifest_path: Path
    snapshot_path: Path
    published_path: Path

    def table_path(self, table_name: str) -> Path:
        """Return canonical Parquet path for ``table_name`` inside ``run_dir``."""
        clean = table_name.removesuffix(".parquet")
        return self.run_dir / f"{clean}.parquet"


def validate_run_id(run_id: str) -> str:
    """Validate ``run_id`` against path traversal, Windows drive prefixes, and device names."""
    if not isinstance(run_id, str) or not run_id or run_id != run_id.strip():
        raise ValueError(f"Invalid run_id {run_id!r}.")
    if ".." in run_id or not _SAFE_RUN_ID_RE.match(run_id):
        raise ValueError(f"Invalid run_id {run_id!r}.")
    stem = run_id.split(".", 1)[0].upper()
    if stem in _WINDOWS_RESERVED_DEVICES:
        raise ValueError(f"Invalid run_id {run_id!r}: reserved Windows device name.")
    return run_id


def build_run_paths(output_root: Path, run_id: str) -> RunPaths:
    """Construct ``RunPaths`` for ``output_root / run_id`` without touching the filesystem."""
    clean_id = validate_run_id(run_id)
    run_dir = output_root / clean_id
    return RunPaths(
        run_dir=run_dir,
        manifest_path=run_dir / "manifest.json",
        snapshot_path=run_dir / "baseline_snapshot.json",
        published_path=run_dir / "published.json",
    )


def make_run_id(
    config: ProjectConfig,
    *,
    config_hash: str | None = None,
    timestamp: datetime | None = None,
) -> str:
    """Generate a collision-resistant run ID without affecting numerical experiment outputs."""
    ts = datetime.now(UTC) if timestamp is None else timestamp.astimezone(UTC)
    digest = canonical_config_hash(config) if config_hash is None else config_hash
    safe_name = "".join(
        ch if (ch.isalnum() or ch in ("-", "_")) else "_" for ch in config.experiment.name
    )
    return f"{ts.strftime('%Y-%m-%dT%H-%M-%SZ')}_{safe_name}_{digest[:8]}"


def create_run_directory(output_root: Path, run_id: str) -> RunPaths:
    """Create a fresh run directory, raising ``FileExistsError`` instead of overwriting."""
    paths = build_run_paths(output_root, run_id)
    if paths.run_dir.exists():
        raise FileExistsError(
            f"Run directory already exists at {paths.run_dir}; refusing to overwrite."
        )
    paths.run_dir.mkdir(parents=True, exist_ok=False)
    return paths


def _sort_rows_deterministically(
    rows: Sequence[Mapping[str, Any]],
    schema: pa.Schema,
    sort_by: Sequence[str] | None = None,
) -> list[dict[str, Any]]:
    """Return canonically sorted copies of ``rows`` using all schema columns as tie-breakers."""
    schema_cols = tuple(schema.names)
    if sort_by:
        unknown = [col for col in sort_by if col not in schema_cols]
        if unknown:
            raise ValueError(f"sort_by contains columns not in schema {schema_cols}: {unknown}.")
        primary = list(sort_by)
    else:
        primary = []
    # Append remaining schema columns so ties on primary keys always resolve deterministically.
    total_sort_keys = tuple(primary + [col for col in schema_cols if col not in primary])

    ordered_rows = [dict(row) for row in rows]
    if total_sort_keys:
        ordered_rows.sort(
            key=lambda row: tuple(
                (row.get(col) is None, "" if row.get(col) is None else row.get(col))
                for col in total_sort_keys
            )
        )
    return ordered_rows


def write_deterministic_parquet(
    rows: Sequence[Mapping[str, Any]],
    schema: pa.Schema,
    path: Path,
    *,
    sort_by: Sequence[str] | None = None,
) -> str:
    """Write rows to Parquet deterministically with total row ordering and return SHA-256 hex."""
    ordered_rows = _sort_rows_deterministically(rows, schema, sort_by)
    table = pa.Table.from_pylist(ordered_rows, schema=schema)
    path.parent.mkdir(parents=True, exist_ok=True)
    pq.write_table(table, path, compression="snappy")
    return sha256_file(path)


def read_parquet_rows(path: Path) -> list[dict[str, Any]]:
    """Read Parquet artifact rows cleanly via PyArrow."""
    table = pq.read_table(path)
    return list(table.to_pylist())


def get_git_commit(repo_root: Path | None = None) -> str | None:
    """Return current HEAD commit hash when inside a Git repository, or ``None``."""
    try:
        completed = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=str(repo_root) if repo_root is not None else None,
            capture_output=True,
            text=True,
            check=True,
            timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    commit = completed.stdout.strip()
    return commit or None


def collect_dependency_versions() -> dict[str, str]:
    """Collect installed versions of runtime dependencies relevant to reproducibility."""
    packages = (
        "vitallink-core",
        "numpy",
        "ortools",
        "pandas",
        "pyarrow",
        "pydantic",
        "PyYAML",
        "scipy",
    )
    versions: dict[str, str] = {}
    for pkg in packages:
        try:
            versions[pkg] = importlib.metadata.version(pkg)
        except importlib.metadata.PackageNotFoundError:
            continue
    return versions


class ArtifactFileMetadata(StrictModel):
    """Metadata and cryptographic hash for one generated artifact file."""

    filename: str
    sha256: str
    row_count: int = Field(ge=0)


class RunManifest(StrictModel):
    """Auditable manifest recorded alongside every Phase 6 experiment run."""

    schema_version: str = ARTIFACT_SCHEMA_VERSION
    run_id: str
    experiments: list[str]
    config: dict[str, Any]
    config_hash: str
    master_seed: int = Field(ge=0)
    rng_algorithm: str = RNG_ALGORITHM
    seed_derivation: str = SEED_DERIVATION_STRATEGY
    monte_carlo_draws: int = Field(ge=0)
    n_hospitals: int = Field(ge=1)
    n_scenarios: int = Field(ge=1)
    mechanisms: list[MechanismCode]
    strategy_profiles: list[list[float]] = Field(default_factory=list)
    execution_mode: ExecutionMode
    worker_count: int = Field(ge=1)
    started_at: str
    completed_at: str
    runtime_seconds: float = Field(ge=0.0)
    python_version: str = Field(default_factory=platform.python_version)
    core_version: str
    dependency_versions: dict[str, str]
    git_commit: str | None = None
    outputs: dict[str, ArtifactFileMetadata]
    baseline_snapshot_hash: str | None = None


def write_manifest(manifest: RunManifest, path: Path) -> str:
    """Serialize ``RunManifest`` to formatted JSON and return its SHA-256 digest."""
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(manifest.model_dump(mode="json"), indent=2, sort_keys=True) + "\n"
    path.write_text(text, encoding="utf-8")
    return sha256_file(path)


def load_manifest(path: Path) -> RunManifest:
    """Load and validate a ``RunManifest`` from disk."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    return RunManifest.model_validate(raw)


class BaselineSnapshot(StrictModel):
    """Compact deterministic snapshot used to detect unintended numerical drift."""

    schema_version: str = ARTIFACT_SCHEMA_VERSION
    config_hash: str
    master_seed: int = Field(ge=0)
    monte_carlo_draws: int = Field(ge=0)
    mechanisms: list[MechanismCode]
    summary_metrics: dict[str, Any]
    profile_payoffs_summary: dict[str, Any]


def write_baseline_snapshot(snapshot: BaselineSnapshot, path: Path) -> str:
    """Write ``BaselineSnapshot`` canonically and return its SHA-256 hex digest."""
    data = canonical_json_bytes(snapshot.model_dump(mode="json"))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return sha256_bytes(data)


# =============================================================================
# Stage C: Confidence Intervals, E1-E7 Runners, Verification, and Publishing
# =============================================================================

DEFAULT_RESERVE_SCALES: tuple[float, ...] = (0.0, 0.5, 1.0, 1.5, 2.0)
DEFAULT_THETA_VALUES: tuple[float, ...] = (0.0, 0.5, 1.0)
DEFAULT_TRANSPORT_SCALES: tuple[float, ...] = (0.5, 1.0, 2.0)
DEFAULT_SURGE_SCALES: tuple[float, ...] = (0.5, 1.0, 1.5)
DEFAULT_ETA_VALUES: tuple[float, ...] = (0.0, 50.0, 100.0)


@dataclass(frozen=True)
class ConfidenceInterval:
    """Summary statistic with 95% CI (z = 1.96, sample std with ddof = 1)."""

    mean: float
    std: float | None
    ci_low: float | None
    ci_high: float | None
    n: int
    ci_status: Literal["estimated", "insufficient_sample_n_lt_2"]


def compute_confidence_interval(values: Sequence[float], *, z: float = 1.96) -> ConfidenceInterval:
    """Compute mean, sample std (ddof=1), and 95% CI; never fabricates 0-width CI for N < 2."""
    n = len(values)
    if n == 0:
        raise ValueError("Cannot compute confidence interval for empty observations.")
    clean = [float(v) for v in values]
    for v in clean:
        if not math.isfinite(v):
            raise ValueError(f"Non-finite observation {v!r} in confidence interval calculation.")

    mean = math.fsum(clean) / n
    if n < 2:
        return ConfidenceInterval(
            mean=mean,
            std=None,
            ci_low=None,
            ci_high=None,
            n=n,
            ci_status="insufficient_sample_n_lt_2",
        )

    variance = math.fsum((x - mean) ** 2 for x in clean) / (n - 1)
    std = math.sqrt(max(0.0, variance))
    half_width = z * std / math.sqrt(n)
    return ConfidenceInterval(
        mean=mean,
        std=std,
        ci_low=mean - half_width,
        ci_high=mean + half_width,
        n=n,
        ci_status="estimated",
    )


def compute_optional_confidence_interval(
    values: Sequence[float | None],
    *,
    z: float = 1.96,
) -> ConfidenceInterval | None:
    """Compute CI over defined (non-None) values, or return ``None`` if all are undefined."""
    defined = [v for v in values if v is not None]
    if not defined:
        return None
    return compute_confidence_interval(defined, z=z)


def hospital_state_from_config(
    config: ProjectConfig,
    *,
    reserve_scale: float | None = None,
    transport_scale: float | None = None,
) -> HospitalState:
    """Build immutable ``HospitalState`` from ``ProjectConfig`` with optional sweep scales.

    When ``reserve_scale`` is supplied, reserves scale directly as ``round_half_up(c * M_ig)``
    without clamping to inventory or altering inventory (Decision 4).
    """
    hospitals = tuple(h.id for h in config.hospitals)
    inventory = {(h.id, g): qty for h in config.hospitals for g, qty in h.inventory.items()}
    replenishment = {(h.id, g): qty for h in config.hospitals for g, qty in h.replenishment.items()}

    if reserve_scale is None:
        reserve = {(h.id, g): qty for h in config.hospitals for g, qty in h.reserve.items()}
    else:
        scale_dec = Decimal(str(_validate_non_negative_finite(reserve_scale, "reserve_scale")))
        reserve = {}
        for h in config.hospitals:
            for g, qty in h.reserve.items():
                scaled = int((scale_dec * Decimal(qty)).to_integral_value(rounding=ROUND_HALF_UP))
                if scaled > 0:
                    reserve[(h.id, g)] = scaled

    if transport_scale is None:
        transport_cost: dict[tuple[str, str], int | float] = {
            (i, j): c for i, dests in config.transport_costs.items() for j, c in dests.items()
        }
    else:
        t_dec = Decimal(str(_validate_non_negative_finite(transport_scale, "transport_scale")))
        transport_cost = {}
        for i, dests in config.transport_costs.items():
            for j, c in dests.items():
                if i == j:
                    transport_cost[(i, j)] = 0
                else:
                    scaled_dec = t_dec * Decimal(str(c))
                    transport_cost[(i, j)] = (
                        int(scaled_dec)
                        if scaled_dec == scaled_dec.to_integral_value()
                        else float(scaled_dec)
                    )

    return HospitalState(
        hospitals=hospitals,
        inventory=inventory,
        reserve=reserve,
        transport_cost=transport_cost,
        replenishment=replenishment,
    )


def weights_from_config(
    config: ProjectConfig,
    *,
    theta_override: float | None = None,
    eta_override: float | None = None,
) -> Weights:
    """Construct ``Weights`` from ``ProjectConfig`` with optional sweep overrides."""
    theta = config.weights.theta if theta_override is None else float(theta_override)
    eta_bar = (
        config.weights.eta_bar
        if eta_override is None
        else _validate_non_negative_finite(eta_override, "eta_bar")
    )
    return Weights(
        lambda_t=config.weights.lambda_t,
        lambda_p=config.weights.lambda_p,
        lambda_s=config.weights.lambda_s,
        eta_bar=eta_bar,
        kappa=config.weights.kappa,
        theta=theta,
    )


def hospital_weights_from_config(config: ProjectConfig) -> dict[str, HospitalWeights] | None:
    """Resolve optional per-hospital utility weight overrides, or ``None`` when homogeneous."""
    has_override = any(
        any(
            v is not None for v in (h.weights.alpha, h.weights.beta, h.weights.gamma, h.weights.eta)
        )
        for h in config.hospitals
    )
    if not has_override:
        return None
    sys_w = config.weights
    return {
        h.id: HospitalWeights(
            alpha=float(sys_w.lambda_s if h.weights.alpha is None else h.weights.alpha),
            beta=float(sys_w.lambda_t if h.weights.beta is None else h.weights.beta),
            gamma=float(sys_w.lambda_p if h.weights.gamma is None else h.weights.gamma),
            eta=float(sys_w.eta_bar if h.weights.eta is None else h.weights.eta),
        )
        for h in config.hospitals
    }


def _minimal_integer_scale(values: Sequence[int | float | None]) -> int:
    """Compute minimal positive integer scale making every finite value an exact integer."""
    lcm_val = 1
    for val in values:
        if val is None:
            continue
        frac = Fraction(Decimal(str(val)))
        lcm_val = math.lcm(lcm_val, frac.denominator)
        if lcm_val > 1_000_000:
            raise ValueError(f"Exact integer scale exceeded 1_000_000 for value {val!r}.")
    return lcm_val


def _scales_for_problem(state: HospitalState, weights: Weights) -> tuple[int, int]:
    cost_scale = _minimal_integer_scale([weights.kappa, *state.transport_cost.values()])
    weight_scale = _minimal_integer_scale([weights.lambda_t, weights.lambda_p, weights.lambda_s])
    return cost_scale, weight_scale


def _surge_scenario_ids(config: ProjectConfig) -> tuple[str, ...]:
    """Identify non-normal surge scenarios for E7 surge-magnitude sweeps."""
    non_normal = tuple(s.id for s in config.scenarios if s.id != "normal")
    if non_normal:
        return non_normal
    if len(config.scenarios) > 1:
        return tuple(s.id for s in config.scenarios[1:])
    return tuple(s.id for s in config.scenarios)


def _scale_finite_scenario_set(config: ProjectConfig, surge_scale: float) -> ScenarioSet:
    """Scale surge scenario demands deterministically when monte_carlo_draws == 0."""
    mult = _validate_non_negative_finite(surge_scale, "surge_scale")
    surge_ids = set(_surge_scenario_ids(config))
    hospitals = tuple(h.id for h in config.hospitals)
    named: list[NamedScenario] = []
    for item in config.scenarios:
        base = {
            (h_id, group): qty
            for h_id, group_map in item.demand.items()
            for group, qty in group_map.items()
        }
        if item.id in surge_ids:
            scaled = scale_deterministic_demand(
                hospitals,
                base,
                hospital_multipliers={h_id: mult for h_id in hospitals},
            )
            demand = {k: v for k, v in scaled.items() if v > 0}
        else:
            demand = base
        named.append(
            NamedScenario(
                id=item.id,
                scenario=Scenario(demand=demand, probability=item.probability),
                kind="custom",
                description=item.name,
            )
        )
    return ScenarioSet(scenarios=tuple(named))


# =============================================================================
# Parquet Schemas
# =============================================================================

COMPATIBILITY_SCHEMA = pa.schema(
    [
        ("donor", pa.string()),
        ("recipient", pa.string()),
        ("compatible", pa.bool_()),
        ("penalty_kappa_1", pa.int64()),
        ("missing_antigens", pa.string()),
    ]
)

ORACLE_CHECKS_SCHEMA = pa.schema(
    [
        ("instance_id", pa.int64()),
        ("mechanism", pa.string()),
        ("n_hospitals", pa.int64()),
        ("n_groups", pa.int64()),
        ("flow_objective", pa.int64()),
        ("milp_objective", pa.int64()),
        ("abs_gap", pa.int64()),
        ("matched", pa.bool_()),
    ]
)

PROFILE_PAYOFFS_SCHEMA = pa.schema(
    [
        ("mechanism", pa.string()),
        ("profile", pa.string()),
        ("hospital", pa.string()),
        ("expected_utility", pa.float64()),
        ("std", pa.float64()),
        ("ci_low", pa.float64()),
        ("ci_high", pa.float64()),
        ("n", pa.int64()),
        ("ci_status", pa.string()),
    ]
)

EQUILIBRIA_SCHEMA = pa.schema(
    [
        ("mechanism", pa.string()),
        ("profile", pa.string()),
        ("equilibrium_frequency", pa.float64()),
        ("strict_frequency", pa.float64()),
        ("fallback_frequency", pa.float64()),
        ("social_cost", pa.float64()),
        ("social_cost_ci_low", pa.float64()),
        ("social_cost_ci_high", pa.float64()),
        ("max_regret_mean", pa.float64()),
        ("n", pa.int64()),
    ]
)

METRICS_SCHEMA = pa.schema(
    [
        ("mechanism", pa.string()),
        ("scenario_id", pa.string()),
        ("dfr", pa.float64()),
        ("dfr_ci_low", pa.float64()),
        ("dfr_ci_high", pa.float64()),
        ("unmet", pa.float64()),
        ("unmet_ci_low", pa.float64()),
        ("unmet_ci_high", pa.float64()),
        ("tc", pa.float64()),
        ("tc_ci_low", pa.float64()),
        ("tc_ci_high", pa.float64()),
        ("sc", pa.float64()),
        ("retained", pa.float64()),
        ("future_exposure", pa.float64()),
        ("social_cost", pa.float64()),
        ("social_cost_ci_low", pa.float64()),
        ("social_cost_ci_high", pa.float64()),
        ("n", pa.int64()),
        ("ci_status", pa.string()),
    ]
)

SUMMARY_SCHEMA = pa.schema(
    [
        ("mechanism", pa.string()),
        ("metric", pa.string()),
        ("mean", pa.float64()),
        ("std", pa.float64()),
        ("ci_low", pa.float64()),
        ("ci_high", pa.float64()),
        ("n", pa.int64()),
        ("ci_status", pa.string()),
    ]
)

POA_POS_SCHEMA = pa.schema(
    [
        ("mechanism", pa.string()),
        ("metric_kind", pa.string()),
        ("poa", pa.float64()),
        ("poa_std", pa.float64()),
        ("poa_ci_low", pa.float64()),
        ("poa_ci_high", pa.float64()),
        ("pos", pa.float64()),
        ("pos_std", pa.float64()),
        ("pos_ci_low", pa.float64()),
        ("pos_ci_high", pa.float64()),
        ("absolute_gap", pa.float64()),
        ("pos_gap", pa.float64()),
        ("cooperation_efficiency", pa.float64()),
        ("cooperation_efficiency_ci_low", pa.float64()),
        ("cooperation_efficiency_ci_high", pa.float64()),
        ("n_equilibria", pa.float64()),
        ("pure_equilibrium_rate", pa.float64()),
        ("n", pa.int64()),
        ("n_total", pa.int64()),
        ("ci_status", pa.string()),
    ]
)

REPEATED_GAME_SCHEMA = pa.schema(
    [
        ("mechanism", pa.string()),
        ("target_choice", pa.string()),
        ("punishment_profile", pa.string()),
        ("hospital", pa.string()),
        ("u_T", pa.float64()),
        ("u_C", pa.float64()),
        ("u_P", pa.float64()),
        ("u_sucker", pa.float64()),
        ("u_security", pa.float64()),
        ("delta_star", pa.float64()),
        ("delta_star_ci_low", pa.float64()),
        ("delta_star_ci_high", pa.float64()),
        ("system_threshold", pa.float64()),
        ("valid", pa.bool_()),
        ("pd_valid_rate", pa.float64()),
        ("threshold_defined_rate", pa.float64()),
        ("occurrence_rate", pa.float64()),
        ("n", pa.int64()),
        ("n_total", pa.int64()),
        ("ci_status", pa.string()),
    ]
)

SWEEPS_SCHEMA = pa.schema(
    [
        ("parameter", pa.string()),
        ("value", pa.float64()),
        ("param2", pa.string()),
        ("value2", pa.float64()),
        ("mechanism", pa.string()),
        ("metric", pa.string()),
        ("mean", pa.float64()),
        ("std", pa.float64()),
        ("ci_low", pa.float64()),
        ("ci_high", pa.float64()),
        ("n", pa.int64()),
        ("ci_status", pa.string()),
        ("crn_digest", pa.string()),
    ]
)

REPLICATES_SCHEMA = pa.schema(
    [
        ("replicate_id", pa.int64()),
        ("mechanism", pa.string()),
        ("crn_draw_digest", pa.string()),
        ("omega_set_id", pa.string()),
        ("unmet_demand", pa.float64()),
        ("demand_fulfillment_rate", pa.float64()),
        ("transport_cost", pa.float64()),
        ("substitution_cost", pa.float64()),
        ("retained_inventory", pa.float64()),
        ("future_exposure", pa.float64()),
        ("social_cost", pa.float64()),
        ("metric_kind", pa.string()),
        ("poa", pa.float64()),
        ("pos", pa.float64()),
        ("poa_gap", pa.float64()),
        ("pos_gap", pa.float64()),
        ("cooperation_efficiency", pa.float64()),
        ("n_equilibria", pa.int64()),
    ]
)


def _format_profile(profile: StrategyTuple) -> str:
    return ",".join(str(x) for x in profile)


# =============================================================================
# E1 & E2 Deterministic Verification Experiments
# =============================================================================


@dataclass(frozen=True)
class E1Result:
    """Outputs and theorem assertions from E1 (compatibility matrix & T1-T7)."""

    rows: list[dict[str, Any]]
    true_pair_count: int
    theorems_verified: dict[str, bool]


def run_e1_compatibility() -> E1Result:
    """Run E1: derive 8x8 compatibility matrix from antigen-set predicate and verify T1-T7."""
    matrix = compat_matrix()
    rows: list[dict[str, Any]] = []
    for donor in BLOOD_GROUPS:
        for recipient in BLOOD_GROUPS:
            trace = derivation(donor, recipient)
            penalty = substitution_penalty(donor, recipient, 1)
            rows.append(
                {
                    "donor": donor,
                    "recipient": recipient,
                    "compatible": matrix[donor][recipient],
                    "penalty_kappa_1": None if penalty is None else int(penalty),
                    "missing_antigens": ",".join(sorted(trace.missing_antigens)),
                }
            )

    t1 = all(compatible(g, g) for g in BLOOD_GROUPS)
    t2 = all(
        (not (compatible(g, h) and compatible(h, r))) or compatible(g, r)
        for g in BLOOD_GROUPS
        for h in BLOOD_GROUPS
        for r in BLOOD_GROUPS
    )
    t3 = all(
        (not (compatible(g, r) and compatible(r, g))) or (g == r)
        for g in BLOOD_GROUPS
        for r in BLOOD_GROUPS
    )
    t4 = all(compatible("O-", r) for r in BLOOD_GROUPS)
    t5 = all(compatible(g, "AB+") for g in BLOOD_GROUPS)
    t6 = all(
        not compatible(g, r) for g in BLOOD_GROUPS if "+" in g for r in BLOOD_GROUPS if "-" in r
    )
    true_count = sum(1 for row in rows if row["compatible"])
    t7 = true_count == 27

    theorems = {
        "T1": t1,
        "T2": t2,
        "T3": t3,
        "T4": t4,
        "T5": t5,
        "T6": t6,
        "T7": t7,
    }
    if not all(theorems.values()):
        raise AssertionError(f"E1 theorem verification failed: {theorems}.")
    return E1Result(rows=rows, true_pair_count=true_count, theorems_verified=theorems)


@dataclass(frozen=True)
class E2Result:
    """Outputs and objective-gap verification from E2 (flow solver vs MILP oracle)."""

    rows: list[dict[str, Any]]
    max_abs_gap: int
    total_runtime_seconds: float


def run_e2_oracle_checks(master_seed: int, n_instances: int) -> E2Result:
    """Run E2: verify min-cost flow against independent scipy MILP oracle."""
    _validate_non_negative_int(master_seed, "master_seed")
    _validate_non_negative_int(n_instances, "n_instances")
    if n_instances == 0:
        return E2Result(rows=[], max_abs_gap=0, total_runtime_seconds=0.0)

    from vitallink_core.optimization.oracle_milp import solve_milp_oracle

    rng = make_replicate_rng(master_seed, 2_000_000)
    mechanisms: tuple[MechanismCode, ...] = ("M0", "M1", "M2", "M3-pool")
    weights = Weights(lambda_t=1, lambda_p=2, kappa=1, theta=0.5)
    t0 = time.perf_counter()
    rows: list[dict[str, Any]] = []
    max_gap = 0

    for inst_id in range(n_instances):
        n_hosp = int(rng.integers(2, 5))
        n_groups = int(rng.integers(2, 5))
        hospitals = tuple(f"H{idx + 1}" for idx in range(n_hosp))
        active_groups = tuple(
            BLOOD_GROUPS[idx] for idx in rng.choice(len(BLOOD_GROUPS), size=n_groups, replace=False)
        )
        inventory = {(h, g): int(rng.integers(0, 16)) for h in hospitals for g in active_groups}
        reserve = {(h, g): int(rng.integers(0, 12)) for h in hospitals for g in active_groups}
        transport_cost: dict[tuple[str, str], int] = {}
        for i in hospitals:
            for j in hospitals:
                transport_cost[(i, j)] = 0 if i == j else int(rng.integers(1, 10))
        demand = {(h, g): int(rng.integers(0, 16)) for h in hospitals for g in active_groups}
        state = HospitalState(
            hospitals=hospitals,
            inventory=inventory,
            reserve=reserve,
            transport_cost=transport_cost,
        )
        scenario = Scenario(demand=demand, probability=1.0)
        profile = {h: float([0.0, 0.5, 1.0][int(rng.integers(0, 3))]) for h in hospitals}
        mech_code = mechanisms[inst_id % len(mechanisms)]
        rule = get_access_rule(mech_code)

        alloc = clear(state, scenario, profile, rule, weights)
        oracle = solve_milp_oracle(state, scenario, profile, rule, weights)
        gap = abs(alloc.objective - oracle.objective)
        max_gap = max(max_gap, gap)
        matched = gap == 0
        if not matched:
            raise AssertionError(
                f"E2 MILP oracle mismatch at instance {inst_id} ({mech_code}): "
                f"flow={alloc.objective} != milp={oracle.objective}."
            )
        rows.append(
            {
                "instance_id": inst_id,
                "mechanism": mech_code,
                "n_hospitals": n_hosp,
                "n_groups": n_groups,
                "flow_objective": int(alloc.objective),
                "milp_objective": int(oracle.objective),
                "abs_gap": int(gap),
                "matched": matched,
            }
        )

    elapsed = time.perf_counter() - t0
    return E2Result(rows=rows, max_abs_gap=max_gap, total_runtime_seconds=elapsed)


# =============================================================================
# E3-E6 Shared CRN Strategic, Evaluation & Repeated-Game Pass
# =============================================================================


@dataclass(frozen=True)
class _ReplicateMechanismOutcome:
    mechanism: str
    headline_profile: StrategyTuple
    headline_metrics: ProfileMetrics
    scenario_metrics: Mapping[str, ProfileMetrics]
    efficiency: EfficiencyGapResult | None
    cooperation_efficiency: float | None
    n_equilibria: int
    strict_equilibria: int
    weak_equilibria: int
    h1_zero_is_ne: bool | None = None
    h1_weakly_best_all: bool | None = None
    h1_weakly_dominant_all: bool | None = None


@dataclass(frozen=True)
class _SingleReplicateBundle:
    replicate_id: int
    crn_draw_digest: str
    omega_set_id: str
    mechanism_outcomes: Mapping[str, _ReplicateMechanismOutcome]
    profile_payoffs: Mapping[tuple[str, str, str], float]
    equilibrium_records: Mapping[tuple[str, str], tuple[bool, bool, bool, float, float]]
    repeated_game_rows: list[dict[str, Any]]
    cache_hits: int
    cache_misses: int


def _single_scenario_metrics(
    state: HospitalState,
    named_scenario: NamedScenario,
    allocation: Allocation,
    weights: Weights,
    future_scenarios: ScenarioSet,
    cache: FutureExposureCache,
) -> ProfileMetrics:
    one_set = ScenarioSet(
        scenarios=(
            NamedScenario(
                id=named_scenario.id,
                scenario=Scenario(demand=named_scenario.scenario.demand, probability=1.0),
                kind=named_scenario.kind,
                description=named_scenario.description,
            ),
        )
    )
    return compute_profile_metrics(
        state=state,
        scenario_set=one_set,
        allocations_by_scenario={named_scenario.id: allocation},
        weights=weights,
        future_scenarios=future_scenarios,
        exposure_cache=cache,
        use_cache=True,
    )


def _compute_efficiency_against_m3_opt(
    eq_analysis: EquilibriumAnalysis,
    mech_social_costs: Mapping[StrategyTuple, ExpectedSocialCost],
    opt_profile: StrategyTuple,
    opt_cost: Decimal,
) -> EfficiencyGapResult:
    cost_lookup = {prof: sc.total_expected_cost for prof, sc in mech_social_costs.items()}
    return _build_efficiency_gap_result(
        equilibria=eq_analysis.equilibria,
        social_optimum_profile=opt_profile,
        opt_cost=opt_cost,
        cost_lookup=cost_lookup,
        epsilon_fallback=eq_analysis.epsilon_fallback,
    )


def _allocations_for_profile(
    state: HospitalState,
    scenario_set: ScenarioSet,
    profile: StrategyTuple,
    rule: NoSharingAccess | OpenAccess | ReciprocityAccess,
    weights: Weights,
    *,
    cost_scale: int,
    weight_scale: int,
) -> dict[str, Allocation]:
    """Clear a single profile across every scenario in ``scenario_set``."""
    profile_dict = profile_to_dict(state.hospitals, profile)
    return {
        ns.id: clear(
            state=state,
            scenario=ns.scenario,
            a=profile_dict,
            rule=rule,
            weights=weights,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )
        for ns in scenario_set.scenarios
    }


def _benchmarks_from_social_costs(
    hospitals: tuple[str, ...],
    profiles: Sequence[StrategyTuple],
    costs_by_profile: Mapping[StrategyTuple, ExpectedSocialCost],
) -> SocialCostProfileEvaluation:
    """Assemble ``SocialCostProfileEvaluation`` deterministically from precomputed costs."""
    opt_profile: StrategyTuple | None = None
    opt_cost: Decimal | None = None
    for profile in profiles:
        sc = costs_by_profile[profile]
        if opt_cost is None or sc.total_expected_cost < opt_cost:
            opt_profile = profile
            opt_cost = sc.total_expected_cost
    assert opt_profile is not None and opt_cost is not None
    pool_profile = tuple(Decimal("1") for _ in hospitals)
    if pool_profile not in costs_by_profile:
        raise ValueError(
            f"M3-pool profile {pool_profile!r} is missing from evaluated strategy space."
        )
    pool_cost = costs_by_profile[pool_profile].total_expected_cost
    if opt_cost > pool_cost:
        raise AssertionError(f"M3-opt cost ({opt_cost}) cannot exceed M3-pool cost ({pool_cost}).")
    return SocialCostProfileEvaluation(
        social_costs=costs_by_profile,
        m3_pool_profile=pool_profile,
        m3_pool_cost=pool_cost,
        m3_opt_profile=opt_profile,
        m3_opt_cost=opt_cost,
    )


def _evaluate_single_replicate(
    rep: MonteCarloReplicate,
    state: HospitalState,
    weights: Weights,
    future_scenarios: ScenarioSet,
    *,
    sharing_levels: tuple[Decimal, ...],
    mechanisms: tuple[MechanismCode, ...],
    hospital_weights: Mapping[str, HospitalWeights] | None,
    repeated_game_targets: tuple[RepeatedGameTarget, ...],
    include_repeated_game: bool,
    shared_cache: FutureExposureCache | None = None,
    precomputed_strategic: (
        Mapping[str, tuple[PayoffTable, Mapping[StrategyTuple, ExpectedSocialCost]]] | None
    ) = None,
) -> _SingleReplicateBundle:
    """Evaluate all requested mechanisms and profiles once on replicate ``rep`` (exact CRN)."""
    cache = FutureExposureCache() if shared_cache is None else shared_cache
    hits_before = cache.hits
    misses_before = cache.misses
    cost_scale, weight_scale = _scales_for_problem(state, weights)

    mech_set = set(mechanisms)
    needs_m1_game = bool(mech_set & {"M1", "M2", "M3-pool", "M3-opt"}) or include_repeated_game

    m1_eval: GameEvaluation | None = None
    m1_benchmarks: SocialCostProfileEvaluation | None = None
    m2_eval: GameEvaluation | None = None
    m2_sc_map: Mapping[StrategyTuple, ExpectedSocialCost] | None = None

    if precomputed_strategic is not None:
        if needs_m1_game:
            m1_table, m1_sc_pre = precomputed_strategic["M1"]
            m1_benchmarks = _benchmarks_from_social_costs(
                state.hospitals, m1_table.profiles(), m1_sc_pre
            )
    elif needs_m1_game:
        m1_eval = evaluate_strategic_game(
            state=state,
            scenario_set=rep.scenario_set,
            rule=OpenAccess(),
            weights=weights,
            levels=sharing_levels,
            future_scenarios=future_scenarios,
            hospital_weights=hospital_weights,
            exposure_cache=cache,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )
        m1_benchmarks = evaluate_social_costs_and_benchmarks(
            state=state,
            scenario_set=rep.scenario_set,
            weights=weights,
            m1_evaluation=m1_eval,
            levels=sharing_levels,
            future_scenarios=future_scenarios,
            exposure_cache=cache,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )

    def _get_allocs(mech_code: str, profile: StrategyTuple) -> dict[str, Allocation]:
        if mech_code == "M1" and m1_eval is not None:
            return dict(m1_eval.allocations[profile])
        if mech_code == "M2" and m2_eval is not None:
            return dict(m2_eval.allocations[profile])
        rule_obj = OpenAccess() if mech_code == "M1" else ReciprocityAccess()
        return _allocations_for_profile(
            state,
            rep.scenario_set,
            profile,
            rule_obj,
            weights,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )

    # Always compute M0 baseline so cooperation efficiency (UD_M0 - UD_k) / (UD_M0 - UD_pool) holds
    zero_prof = tuple(Decimal("0") for _ in state.hospitals)
    m0_allocs = _allocations_for_profile(
        state,
        rep.scenario_set,
        zero_prof,
        NoSharingAccess(),
        weights,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    )
    m0_headline = compute_profile_metrics(
        state=state,
        scenario_set=rep.scenario_set,
        allocations_by_scenario=m0_allocs,
        weights=weights,
        future_scenarios=future_scenarios,
        exposure_cache=cache,
    )

    m3_pool_allocs: dict[str, Allocation] | None = None
    m3_pool_headline: ProfileMetrics | None = None
    if m1_benchmarks is not None:
        m3_pool_allocs = _get_allocs("M1", m1_benchmarks.m3_pool_profile)
        m3_pool_headline = compute_profile_metrics(
            state=state,
            scenario_set=rep.scenario_set,
            allocations_by_scenario=m3_pool_allocs,
            weights=weights,
            future_scenarios=future_scenarios,
            exposure_cache=cache,
        )

    outcomes: dict[str, _ReplicateMechanismOutcome] = {}
    profile_payoffs: dict[tuple[str, str, str], float] = {}
    equilibrium_records: dict[tuple[str, str], tuple[bool, bool, bool, float, float]] = {}
    rg_rows: list[dict[str, Any]] = []

    if "M0" in mech_set:
        m0_scen = {
            ns.id: _single_scenario_metrics(
                state, ns, m0_allocs[ns.id], weights, future_scenarios, cache
            )
            for ns in rep.scenario_set.scenarios
        }
        ce_m0 = (
            cooperation_efficiency(
                m0_headline.unmet_demand,
                m0_headline.unmet_demand,
                m3_pool_headline.unmet_demand,
            )
            if m3_pool_headline is not None
            else None
        )
        outcomes["M0"] = _ReplicateMechanismOutcome(
            mechanism="M0",
            headline_profile=zero_prof,
            headline_metrics=m0_headline,
            scenario_metrics=m0_scen,
            efficiency=None,
            cooperation_efficiency=None if ce_m0 is None else float(ce_m0),
            n_equilibria=0,
            strict_equilibria=0,
            weak_equilibria=0,
        )

    strategic_evals: list[tuple[str, PayoffTable, Mapping[StrategyTuple, ExpectedSocialCost]]] = []
    if "M1" in mech_set:
        assert m1_benchmarks is not None
        if precomputed_strategic is not None:
            m1_tbl, _ = precomputed_strategic["M1"]
        else:
            assert m1_eval is not None
            m1_tbl = m1_eval.payoff_table
        strategic_evals.append(("M1", m1_tbl, m1_benchmarks.social_costs))
    if "M2" in mech_set:
        assert m1_benchmarks is not None
        if precomputed_strategic is not None:
            m2_tbl, m2_sc_map = precomputed_strategic["M2"]
        else:
            m2_eval = evaluate_strategic_game(
                state=state,
                scenario_set=rep.scenario_set,
                rule=ReciprocityAccess(),
                weights=weights,
                levels=sharing_levels,
                future_scenarios=future_scenarios,
                hospital_weights=hospital_weights,
                exposure_cache=cache,
                cost_scale=cost_scale,
                weight_scale=weight_scale,
            )
            m2_sc_map = {
                prof: social_cost(
                    state=state,
                    scenario_set=rep.scenario_set,
                    allocations_by_scenario=m2_eval.allocations[prof],
                    weights=weights,
                    future_scenarios=future_scenarios,
                    exposure_cache=cache,
                )
                for prof in m2_eval.payoff_table.profiles()
            }
            m2_tbl = m2_eval.payoff_table
        strategic_evals.append(("M2", m2_tbl, m2_sc_map))

    for mech_name, table, mech_sc in strategic_evals:
        assert m1_benchmarks is not None and m3_pool_headline is not None
        eq_analysis = analyze_equilibria(table)
        eff = _compute_efficiency_against_m3_opt(
            eq_analysis, mech_sc, m1_benchmarks.m3_opt_profile, m1_benchmarks.m3_opt_cost
        )
        if eq_analysis.equilibria:
            assert eff.worst_equilibrium_profile is not None
            headline_prof = eff.worst_equilibrium_profile
        else:
            assert eq_analysis.epsilon_fallback is not None
            headline_prof = eq_analysis.epsilon_fallback.profile

        headline_allocs = _get_allocs(mech_name, headline_prof)
        headline_metrics = compute_profile_metrics(
            state=state,
            scenario_set=rep.scenario_set,
            allocations_by_scenario=headline_allocs,
            weights=weights,
            future_scenarios=future_scenarios,
            exposure_cache=cache,
        )
        scen_metrics = {
            ns.id: _single_scenario_metrics(
                state,
                ns,
                headline_allocs[ns.id],
                weights,
                future_scenarios,
                cache,
            )
            for ns in rep.scenario_set.scenarios
        }
        ce_val = cooperation_efficiency(
            m0_headline.unmet_demand, headline_metrics.unmet_demand, m3_pool_headline.unmet_demand
        )

        # Payoff table records
        for prof in table.profiles():
            prof_key = _format_profile(prof)
            vec = table.payoff_vector(prof)
            for idx, h_id in enumerate(state.hospitals):
                profile_payoffs[(mech_name, prof_key, h_id)] = float(vec[idx])

        # Equilibrium / fallback records
        fb_prof = (
            eq_analysis.epsilon_fallback.profile
            if eq_analysis.epsilon_fallback is not None
            else None
        )
        fb_regret = (
            float(eq_analysis.epsilon_fallback.max_regret)
            if eq_analysis.epsilon_fallback is not None
            else 0.0
        )
        for eq in eq_analysis.equilibria:
            equilibrium_records[(mech_name, _format_profile(eq.profile))] = (
                True,
                eq.strict,
                False,
                0.0,
                float(mech_sc[eq.profile].total_expected_cost),
            )
        if fb_prof is not None:
            equilibrium_records[(mech_name, _format_profile(fb_prof))] = (
                False,
                False,
                True,
                fb_regret,
                float(mech_sc[fb_prof].total_expected_cost),
            )

        h1_zero: bool | None = None
        h1_best: bool | None = None
        h1_dom: bool | None = None
        if mech_name == "M1" and Decimal("0") in sharing_levels:
            eq_profiles = {eq.profile for eq in eq_analysis.equilibria}
            h1_zero = zero_prof in eq_profiles
            dom_checks = [check_weak_dominance(table, h_id, 0) for h_id in state.hospitals]
            h1_best = all(dc.weakly_best_everywhere for dc in dom_checks)
            h1_dom = all(dc.weakly_dominant for dc in dom_checks)

        strict_cnt = sum(1 for eq in eq_analysis.equilibria if eq.strict)
        weak_cnt = len(eq_analysis.equilibria) - strict_cnt
        outcomes[mech_name] = _ReplicateMechanismOutcome(
            mechanism=mech_name,
            headline_profile=headline_prof,
            headline_metrics=headline_metrics,
            scenario_metrics=scen_metrics,
            efficiency=eff,
            cooperation_efficiency=None if ce_val is None else float(ce_val),
            n_equilibria=len(eq_analysis.equilibria),
            strict_equilibria=strict_cnt,
            weak_equilibria=weak_cnt,
            h1_zero_is_ne=h1_zero,
            h1_weakly_best_all=h1_best,
            h1_weakly_dominant_all=h1_dom,
        )

        if (
            include_repeated_game
            and Decimal("1") in sharing_levels
            and Decimal("0") in sharing_levels
        ):
            for target_choice in repeated_game_targets:
                rg = repeated_game_report(
                    table,
                    target=target_choice,
                    social_optimum=m1_benchmarks if target_choice == "social_optimum" else None,
                )
                for p_rep in rg.punishment_reports:
                    p_str = _format_profile(p_rep.punishment_profile)
                    for h_id in state.hospitals:
                        hr = p_rep.hospital_results[h_id]
                        rg_rows.append(
                            {
                                "mechanism": mech_name,
                                "target_choice": target_choice,
                                "punishment_profile": p_str,
                                "hospital": h_id,
                                "u_T": float(hr.u_T),
                                "u_C": float(hr.u_C),
                                "u_P": float(hr.u_P),
                                "u_sucker": float(hr.u_sucker),
                                "u_security": float(hr.u_security),
                                "delta_star": (
                                    None
                                    if hr.threshold_result.threshold is None
                                    else float(hr.threshold_result.threshold)
                                ),
                                "system_threshold": (
                                    None
                                    if p_rep.system_threshold is None
                                    else float(p_rep.system_threshold)
                                ),
                                "pd_valid": hr.validity.all_pd_checks_pass,
                                "threshold_defined": hr.threshold_result.is_defined,
                            }
                        )

    if "M3-pool" in mech_set:
        assert (
            m1_benchmarks is not None
            and m3_pool_allocs is not None
            and m3_pool_headline is not None
        )
        pool_prof = m1_benchmarks.m3_pool_profile
        pool_scen = {
            ns.id: _single_scenario_metrics(
                state, ns, m3_pool_allocs[ns.id], weights, future_scenarios, cache
            )
            for ns in rep.scenario_set.scenarios
        }
        ce_pool = cooperation_efficiency(
            m0_headline.unmet_demand,
            m3_pool_headline.unmet_demand,
            m3_pool_headline.unmet_demand,
        )
        outcomes["M3-pool"] = _ReplicateMechanismOutcome(
            mechanism="M3-pool",
            headline_profile=pool_prof,
            headline_metrics=m3_pool_headline,
            scenario_metrics=pool_scen,
            efficiency=None,
            cooperation_efficiency=None if ce_pool is None else float(ce_pool),
            n_equilibria=0,
            strict_equilibria=0,
            weak_equilibria=0,
        )

    if "M3-opt" in mech_set:
        assert m1_benchmarks is not None and m3_pool_headline is not None
        opt_prof = m1_benchmarks.m3_opt_profile
        opt_allocs = _get_allocs("M1", opt_prof)
        opt_headline = compute_profile_metrics(
            state=state,
            scenario_set=rep.scenario_set,
            allocations_by_scenario=opt_allocs,
            weights=weights,
            future_scenarios=future_scenarios,
            exposure_cache=cache,
        )
        opt_scen = {
            ns.id: _single_scenario_metrics(
                state, ns, opt_allocs[ns.id], weights, future_scenarios, cache
            )
            for ns in rep.scenario_set.scenarios
        }
        ce_opt = cooperation_efficiency(
            m0_headline.unmet_demand, opt_headline.unmet_demand, m3_pool_headline.unmet_demand
        )
        outcomes["M3-opt"] = _ReplicateMechanismOutcome(
            mechanism="M3-opt",
            headline_profile=opt_prof,
            headline_metrics=opt_headline,
            scenario_metrics=opt_scen,
            efficiency=None,
            cooperation_efficiency=None if ce_opt is None else float(ce_opt),
            n_equilibria=0,
            strict_equilibria=0,
            weak_equilibria=0,
        )

    return _SingleReplicateBundle(
        replicate_id=rep.replicate_id,
        crn_draw_digest=rep.crn_draw_digest,
        omega_set_id=rep.scenario_set.omega_set_id,
        mechanism_outcomes=outcomes,
        profile_payoffs=profile_payoffs,
        equilibrium_records=equilibrium_records,
        repeated_game_rows=rg_rows,
        cache_hits=cache.hits - hits_before,
        cache_misses=cache.misses - misses_before,
    )


def _aggregate_bundles(
    bundles: Sequence[_SingleReplicateBundle],
    mechanisms: Sequence[MechanismCode],
) -> dict[str, Any]:
    """Aggregate per-replicate outcomes into E3-E6 Parquet tables with 95% CIs."""
    n_reps = len(bundles)
    summary_rows: list[dict[str, Any]] = []
    metrics_rows: list[dict[str, Any]] = []
    poa_pos_rows: list[dict[str, Any]] = []
    profile_payoff_rows: list[dict[str, Any]] = []
    equilibria_rows: list[dict[str, Any]] = []
    repeated_game_rows: list[dict[str, Any]] = []
    replicate_rows: list[dict[str, Any]] = []

    metric_extractors: tuple[tuple[str, Callable[[ProfileMetrics], Decimal]], ...] = (
        ("demand_fulfillment_rate", lambda m: m.demand_fulfillment_rate),
        ("unmet_demand", lambda m: m.unmet_demand),
        ("transport_cost", lambda m: m.transport_cost),
        ("substitution_cost", lambda m: m.substitution_cost),
        ("retained_inventory", lambda m: m.retained_inventory),
        ("future_exposure", lambda m: m.future_exposure),
        ("social_cost", lambda m: m.social_cost),
    )

    for bundle in bundles:
        for mech in mechanisms:
            if mech not in bundle.mechanism_outcomes:
                continue
            out = bundle.mechanism_outcomes[mech]
            eff = out.efficiency
            replicate_rows.append(
                {
                    "replicate_id": bundle.replicate_id,
                    "mechanism": mech,
                    "crn_draw_digest": bundle.crn_draw_digest,
                    "omega_set_id": bundle.omega_set_id,
                    "unmet_demand": float(out.headline_metrics.unmet_demand),
                    "demand_fulfillment_rate": float(out.headline_metrics.demand_fulfillment_rate),
                    "transport_cost": float(out.headline_metrics.transport_cost),
                    "substitution_cost": float(out.headline_metrics.substitution_cost),
                    "retained_inventory": float(out.headline_metrics.retained_inventory),
                    "future_exposure": float(out.headline_metrics.future_exposure),
                    "social_cost": float(out.headline_metrics.social_cost),
                    "metric_kind": None if eff is None else eff.metric_kind,
                    "poa": None if eff is None or eff.poa is None else float(eff.poa),
                    "pos": None if eff is None or eff.pos is None else float(eff.pos),
                    "poa_gap": None if eff is None or eff.poa_gap is None else float(eff.poa_gap),
                    "pos_gap": None if eff is None or eff.pos_gap is None else float(eff.pos_gap),
                    "cooperation_efficiency": out.cooperation_efficiency,
                    "n_equilibria": out.n_equilibria,
                }
            )

    for mech in mechanisms:
        mech_outs = [b.mechanism_outcomes[mech] for b in bundles if mech in b.mechanism_outcomes]
        if not mech_outs:
            continue

        for metric_name, extractor in metric_extractors:
            ci = compute_confidence_interval(
                [float(extractor(o.headline_metrics)) for o in mech_outs]
            )
            summary_rows.append(
                {
                    "mechanism": mech,
                    "metric": metric_name,
                    "mean": ci.mean,
                    "std": ci.std,
                    "ci_low": ci.ci_low,
                    "ci_high": ci.ci_high,
                    "n": ci.n,
                    "ci_status": ci.ci_status,
                }
            )

        # Scenario-level breakdown
        scenario_ids = list(mech_outs[0].scenario_metrics.keys())
        for s_id in scenario_ids:
            dfr_ci = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].demand_fulfillment_rate) for o in mech_outs]
            )
            unmet_ci = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].unmet_demand) for o in mech_outs]
            )
            tc_ci = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].transport_cost) for o in mech_outs]
            )
            sc_mean = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].substitution_cost) for o in mech_outs]
            ).mean
            ret_mean = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].retained_inventory) for o in mech_outs]
            ).mean
            fe_mean = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].future_exposure) for o in mech_outs]
            ).mean
            soc_ci = compute_confidence_interval(
                [float(o.scenario_metrics[s_id].social_cost) for o in mech_outs]
            )
            metrics_rows.append(
                {
                    "mechanism": mech,
                    "scenario_id": s_id,
                    "dfr": dfr_ci.mean,
                    "dfr_ci_low": dfr_ci.ci_low,
                    "dfr_ci_high": dfr_ci.ci_high,
                    "unmet": unmet_ci.mean,
                    "unmet_ci_low": unmet_ci.ci_low,
                    "unmet_ci_high": unmet_ci.ci_high,
                    "tc": tc_ci.mean,
                    "tc_ci_low": tc_ci.ci_low,
                    "tc_ci_high": tc_ci.ci_high,
                    "sc": sc_mean,
                    "retained": ret_mean,
                    "future_exposure": fe_mean,
                    "social_cost": soc_ci.mean,
                    "social_cost_ci_low": soc_ci.ci_low,
                    "social_cost_ci_high": soc_ci.ci_high,
                    "n": soc_ci.n,
                    "ci_status": soc_ci.ci_status,
                }
            )

        # Strategic PoA / PoS / Cooperation Efficiency
        eff_list = [o.efficiency for o in mech_outs if o.efficiency is not None]
        if eff_list:
            poa_vals = [float(e.poa) if e.poa is not None else None for e in eff_list]
            pos_vals = [float(e.pos) if e.pos is not None else None for e in eff_list]
            gap_poa_vals = [float(e.poa_gap) if e.poa_gap is not None else None for e in eff_list]
            gap_pos_vals = [float(e.pos_gap) if e.pos_gap is not None else None for e in eff_list]
            ce_vals = [o.cooperation_efficiency for o in mech_outs]

            poa_ci = compute_optional_confidence_interval(poa_vals)
            pos_ci = compute_optional_confidence_interval(pos_vals)
            gap_poa_ci = compute_optional_confidence_interval(gap_poa_vals)
            gap_pos_ci = compute_optional_confidence_interval(gap_pos_vals)
            ce_ci = compute_optional_confidence_interval(ce_vals)
            neq_ci = compute_confidence_interval([float(o.n_equilibria) for o in mech_outs])
            pure_rate = sum(1 for e in eff_list if e.has_pure_equilibrium) / len(eff_list)
            kinds = {e.metric_kind for e in eff_list}
            metric_kind = next(iter(kinds)) if len(kinds) == 1 else "mixed"

            if poa_ci is not None:
                n_defined = poa_ci.n
                poa_ci_status = poa_ci.ci_status
            elif gap_poa_ci is not None:
                n_defined = gap_poa_ci.n
                poa_ci_status = gap_poa_ci.ci_status
            else:
                n_defined = 0
                poa_ci_status = "insufficient_sample_n_lt_2"

            poa_pos_rows.append(
                {
                    "mechanism": mech,
                    "metric_kind": metric_kind,
                    "poa": None if poa_ci is None else poa_ci.mean,
                    "poa_std": None if poa_ci is None else poa_ci.std,
                    "poa_ci_low": None if poa_ci is None else poa_ci.ci_low,
                    "poa_ci_high": None if poa_ci is None else poa_ci.ci_high,
                    "pos": None if pos_ci is None else pos_ci.mean,
                    "pos_std": None if pos_ci is None else pos_ci.std,
                    "pos_ci_low": None if pos_ci is None else pos_ci.ci_low,
                    "pos_ci_high": None if pos_ci is None else pos_ci.ci_high,
                    "absolute_gap": None if gap_poa_ci is None else gap_poa_ci.mean,
                    "pos_gap": None if gap_pos_ci is None else gap_pos_ci.mean,
                    "cooperation_efficiency": None if ce_ci is None else ce_ci.mean,
                    "cooperation_efficiency_ci_low": None if ce_ci is None else ce_ci.ci_low,
                    "cooperation_efficiency_ci_high": None if ce_ci is None else ce_ci.ci_high,
                    "n_equilibria": neq_ci.mean,
                    "pure_equilibrium_rate": pure_rate,
                    "n": n_defined,
                    "n_total": len(eff_list),
                    "ci_status": poa_ci_status,
                }
            )

    # Profile payoffs across replicates
    payoff_groups: dict[tuple[str, str, str], list[float]] = {}
    for bundle in bundles:
        for payoff_key, val in bundle.profile_payoffs.items():
            payoff_groups.setdefault(payoff_key, []).append(val)
    for (mech_name, prof_key, h_id), vals in sorted(payoff_groups.items()):
        ci = compute_confidence_interval(vals)
        profile_payoff_rows.append(
            {
                "mechanism": mech_name,
                "profile": prof_key,
                "hospital": h_id,
                "expected_utility": ci.mean,
                "std": ci.std,
                "ci_low": ci.ci_low,
                "ci_high": ci.ci_high,
                "n": ci.n,
                "ci_status": ci.ci_status,
            }
        )

    # Equilibrium profile frequencies across replicates
    eq_groups: dict[tuple[str, str], list[tuple[bool, bool, bool, float, float]]] = {}
    for bundle in bundles:
        for eq_key, rec in bundle.equilibrium_records.items():
            eq_groups.setdefault(eq_key, []).append(rec)
    for (mech_name, prof_key), recs in sorted(eq_groups.items()):
        sc_ci = compute_confidence_interval([r[4] for r in recs])
        reg_ci = compute_confidence_interval([r[3] for r in recs])
        equilibria_rows.append(
            {
                "mechanism": mech_name,
                "profile": prof_key,
                "equilibrium_frequency": sum(1 for r in recs if r[0]) / n_reps,
                "strict_frequency": sum(1 for r in recs if r[1]) / n_reps,
                "fallback_frequency": sum(1 for r in recs if r[2]) / n_reps,
                "social_cost": sc_ci.mean,
                "social_cost_ci_low": sc_ci.ci_low,
                "social_cost_ci_high": sc_ci.ci_high,
                "max_regret_mean": reg_ci.mean,
                "n": len(recs),
            }
        )

    # Repeated-game rows
    rg_groups: dict[tuple[str, str, str, str], list[dict[str, Any]]] = {}
    for bundle in bundles:
        for row in bundle.repeated_game_rows:
            rg_key = (
                row["mechanism"],
                row["target_choice"],
                row["punishment_profile"],
                row["hospital"],
            )
            rg_groups.setdefault(rg_key, []).append(row)
    for (mech_name, target_c, p_prof, h_id), rlist in sorted(rg_groups.items()):
        ut_ci = compute_confidence_interval([float(r["u_T"]) for r in rlist])
        uc_ci = compute_confidence_interval([float(r["u_C"]) for r in rlist])
        up_ci = compute_confidence_interval([float(r["u_P"]) for r in rlist])
        us_ci = compute_confidence_interval([float(r["u_sucker"]) for r in rlist])
        usec_ci = compute_confidence_interval([float(r["u_security"]) for r in rlist])
        delta_ci = compute_optional_confidence_interval([r["delta_star"] for r in rlist])
        sys_ci = compute_optional_confidence_interval([r["system_threshold"] for r in rlist])
        pd_rate = sum(1 for r in rlist if r["pd_valid"]) / len(rlist)
        def_rate = sum(1 for r in rlist if r["threshold_defined"]) / len(rlist)
        repeated_game_rows.append(
            {
                "mechanism": mech_name,
                "target_choice": target_c,
                "punishment_profile": p_prof,
                "hospital": h_id,
                "u_T": ut_ci.mean,
                "u_C": uc_ci.mean,
                "u_P": up_ci.mean,
                "u_sucker": us_ci.mean,
                "u_security": usec_ci.mean,
                "delta_star": None if delta_ci is None else delta_ci.mean,
                "delta_star_ci_low": None if delta_ci is None else delta_ci.ci_low,
                "delta_star_ci_high": None if delta_ci is None else delta_ci.ci_high,
                "system_threshold": None if sys_ci is None else sys_ci.mean,
                "valid": pd_rate == 1.0 and def_rate == 1.0,
                "pd_valid_rate": pd_rate,
                "threshold_defined_rate": def_rate,
                "occurrence_rate": len(rlist) / n_reps,
                "n": 0 if delta_ci is None else delta_ci.n,
                "n_total": len(rlist),
                "ci_status": (
                    delta_ci.ci_status if delta_ci is not None else "insufficient_sample_n_lt_2"
                ),
            }
        )

    return {
        "summary": summary_rows,
        "metrics": metrics_rows,
        "poa_pos": poa_pos_rows,
        "profile_payoffs": profile_payoff_rows,
        "equilibria": equilibria_rows,
        "repeated_game": repeated_game_rows,
        "replicates": replicate_rows,
    }


# =============================================================================
# E7 Sensitivity Sweeps (OAT + Optional 2D Grid)
# =============================================================================


def _sweep_specs(
    config: ProjectConfig,
) -> tuple[
    list[tuple[SweepParameter, float, str | None, float | None]],
    dict[SweepParameter, tuple[float, ...]],
]:
    cfg_sw: SensitivityConfig | None = config.experiment.sweeps
    oat_map: dict[SweepParameter, tuple[float, ...]] = {
        "reserve_scale": (
            tuple(cfg_sw.reserve_scale)
            if cfg_sw is not None and cfg_sw.reserve_scale is not None
            else DEFAULT_RESERVE_SCALES
        ),
        "theta": (
            tuple(cfg_sw.theta)
            if cfg_sw is not None and cfg_sw.theta is not None
            else DEFAULT_THETA_VALUES
        ),
        "transport_scale": (
            tuple(cfg_sw.transport_scale)
            if cfg_sw is not None and cfg_sw.transport_scale is not None
            else DEFAULT_TRANSPORT_SCALES
        ),
        "surge_scale": (
            tuple(cfg_sw.surge_scale)
            if cfg_sw is not None and cfg_sw.surge_scale is not None
            else DEFAULT_SURGE_SCALES
        ),
        "eta_bar": (
            tuple(cfg_sw.eta_bar)
            if cfg_sw is not None and cfg_sw.eta_bar is not None
            else DEFAULT_ETA_VALUES
        ),
    }

    points: list[tuple[SweepParameter, float, str | None, float | None]] = []
    for param, values in oat_map.items():
        for val in values:
            points.append((param, float(val), None, None))

    if cfg_sw is not None and cfg_sw.grid_2d is not None:
        g = cfg_sw.grid_2d
        for v1 in g.values1:
            for v2 in g.values2:
                points.append((g.param1, float(v1), g.param2, float(v2)))

    return points, oat_map


def _apply_sweep_parameters_for_replicate(
    config: ProjectConfig,
    rep: MonteCarloReplicate,
    p1: SweepParameter,
    v1: float,
    p2: str | None,
    v2: float | None,
) -> tuple[HospitalState, Weights, MonteCarloReplicate, ScenarioSet]:
    """Apply sweep overrides for a single replicate without sampling sibling draws."""
    params: dict[str, float] = {p1: v1}
    if p2 is not None and v2 is not None:
        params[p2] = v2

    state = hospital_state_from_config(
        config,
        reserve_scale=params.get("reserve_scale"),
        transport_scale=params.get("transport_scale"),
    )
    weights = weights_from_config(
        config,
        theta_override=params.get("theta"),
        eta_override=params.get("eta_bar"),
    )

    surge_val = params.get("surge_scale")
    if surge_val is None:
        return state, weights, rep, scenario_set_from_config(config)

    surge_ids = _surge_scenario_ids(config)
    scaled_ref = _scale_finite_scenario_set(config, surge_val)
    if config.experiment.monte_carlo_draws == 0:
        return (
            state,
            weights,
            MonteCarloReplicate(
                replicate_id=0,
                is_sampled=False,
                scenario_set=scaled_ref,
                uniforms=None,
                crn_draw_digest=scaled_ref.omega_set_id,
            ),
            scaled_ref,
        )

    assert rep.uniforms is not None
    s_mults = {s_id: surge_val for s_id in surge_ids}
    sampled = sample_replicate_scenario_set(config, rep.uniforms, scenario_multipliers=s_mults)
    coupled_rep = MonteCarloReplicate(
        replicate_id=rep.replicate_id,
        is_sampled=True,
        scenario_set=sampled,
        uniforms=rep.uniforms,
        crn_draw_digest=rep.uniforms.digest,
    )
    return state, weights, coupled_rep, scaled_ref


def _apply_sweep_parameters(
    config: ProjectConfig,
    base_replicates: Sequence[MonteCarloReplicate],
    p1: SweepParameter,
    v1: float,
    p2: str | None,
    v2: float | None,
) -> tuple[HospitalState, Weights, tuple[MonteCarloReplicate, ...], ScenarioSet]:
    params: dict[str, float] = {p1: v1}
    if p2 is not None and v2 is not None:
        params[p2] = v2

    state = hospital_state_from_config(
        config,
        reserve_scale=params.get("reserve_scale"),
        transport_scale=params.get("transport_scale"),
    )
    weights = weights_from_config(
        config,
        theta_override=params.get("theta"),
        eta_override=params.get("eta_bar"),
    )

    surge_val = params.get("surge_scale")
    if surge_val is None:
        return state, weights, tuple(base_replicates), scenario_set_from_config(config)

    surge_ids = _surge_scenario_ids(config)
    scaled_ref = _scale_finite_scenario_set(config, surge_val)
    if config.experiment.monte_carlo_draws == 0:
        return (
            state,
            weights,
            (
                MonteCarloReplicate(
                    replicate_id=0,
                    is_sampled=False,
                    scenario_set=scaled_ref,
                    uniforms=None,
                    crn_draw_digest=scaled_ref.omega_set_id,
                ),
            ),
            scaled_ref,
        )

    # CRN for rate-varying surge sweep: reuse exact same ReplicateUniforms per replicate
    s_mults = {s_id: surge_val for s_id in surge_ids}
    coupled_reps: list[MonteCarloReplicate] = []
    for rep in base_replicates:
        assert rep.uniforms is not None
        sampled = sample_replicate_scenario_set(config, rep.uniforms, scenario_multipliers=s_mults)
        coupled_reps.append(
            MonteCarloReplicate(
                replicate_id=rep.replicate_id,
                is_sampled=True,
                scenario_set=sampled,
                uniforms=rep.uniforms,
                crn_draw_digest=rep.uniforms.digest,
            )
        )
    return state, weights, tuple(coupled_reps), scaled_ref


def _mp_strategic_replicate_worker(
    task: tuple[dict[str, Any], int, tuple[MechanismCode, ...], bool],
) -> tuple[_SingleReplicateBundle, int, int]:
    """Top-level spawn worker evaluating all mechanisms for one Monte Carlo replicate."""
    config_payload, rep_id, mechanisms, include_rg = task
    cfg = ProjectConfig.model_validate(config_payload)
    rep = _prepare_single_mc_replicate(cfg, rep_id)
    cache = FutureExposureCache()
    bundle = _evaluate_single_replicate(
        rep=rep,
        state=hospital_state_from_config(cfg),
        weights=weights_from_config(cfg),
        future_scenarios=scenario_set_from_config(cfg),
        sharing_levels=tuple(normalize_strategy_level(v) for v in cfg.experiment.sharing_levels),
        mechanisms=mechanisms,
        hospital_weights=hospital_weights_from_config(cfg),
        repeated_game_targets=tuple(cfg.experiment.repeated_game_targets),
        include_repeated_game=include_rg,
        shared_cache=cache,
    )
    return bundle, cache.hits, cache.misses


def _mp_profile_chunk_worker(
    task: tuple[dict[str, Any], str, tuple[StrategyTuple, ...]],
) -> tuple[str, list[tuple[StrategyTuple, tuple[Decimal, ...], ExpectedSocialCost]], int, int]:
    """Top-level spawn worker evaluating a profile chunk for single-replicate runs."""
    config_payload, mech_code, profile_chunk = task
    cfg = ProjectConfig.model_validate(config_payload)
    rep = _prepare_single_mc_replicate(cfg, 0)
    state = hospital_state_from_config(cfg)
    weights = weights_from_config(cfg)
    future_ref = scenario_set_from_config(cfg)
    h_weights = hospital_weights_from_config(cfg)
    cost_scale, weight_scale = _scales_for_problem(state, weights)
    rule = OpenAccess() if mech_code == "M1" else ReciprocityAccess()
    cache = FutureExposureCache()

    chunk_results: list[tuple[StrategyTuple, tuple[Decimal, ...], ExpectedSocialCost]] = []
    for profile in profile_chunk:
        allocs = _allocations_for_profile(
            state,
            rep.scenario_set,
            profile,
            rule,
            weights,
            cost_scale=cost_scale,
            weight_scale=weight_scale,
        )
        eu_map = expected_utility(
            state=state,
            scenario_set=rep.scenario_set,
            allocations_by_scenario=allocs,
            weights=weights,
            future_scenarios=future_ref,
            hospital_weights=h_weights,
            exposure_cache=cache,
            use_cache=True,
        )
        sc_val = social_cost(
            state=state,
            scenario_set=rep.scenario_set,
            allocations_by_scenario=allocs,
            weights=weights,
            future_scenarios=future_ref,
            exposure_cache=cache,
            use_cache=True,
        )
        payoff_vec = tuple(Decimal(str(eu_map[h])) for h in state.hospitals)
        chunk_results.append((profile, payoff_vec, sc_val))

    return mech_code, chunk_results, cache.hits, cache.misses


def _mp_e7_task_worker(
    task: tuple[dict[str, Any], int, SweepParameter, float, str | None, float | None, int],
) -> tuple[int, int, _SingleReplicateBundle, int, int]:
    """Top-level spawn worker evaluating one E7 ``(sweep_point, replicate)`` task."""
    config_payload, point_idx, p1, v1, p2, v2, rep_id = task
    cfg = ProjectConfig.model_validate(config_payload)
    base_rep = _prepare_single_mc_replicate(cfg, rep_id)
    state, weights, rep, future_ref = _apply_sweep_parameters_for_replicate(
        cfg, base_rep, p1, v1, p2, v2
    )
    cache = FutureExposureCache()
    bundle = _evaluate_single_replicate(
        rep=rep,
        state=state,
        weights=weights,
        future_scenarios=future_ref,
        sharing_levels=tuple(normalize_strategy_level(v) for v in cfg.experiment.sharing_levels),
        mechanisms=tuple(cfg.experiment.mechanisms),
        hospital_weights=hospital_weights_from_config(cfg),
        repeated_game_targets=(),
        include_repeated_game=False,
        shared_cache=cache,
    )
    return point_idx, rep_id, bundle, cache.hits, cache.misses


def run_e7_sweeps(
    config: ProjectConfig,
    base_replicates: Sequence[MonteCarloReplicate],
    *,
    shared_cache: FutureExposureCache | None = None,
    workers: int = 1,
    execution_mode: ExecutionMode = "serial",
) -> tuple[list[dict[str, Any]], int, int]:
    """Run E7 one-at-a-time (and optional 2D) sensitivity sweeps reusing CRN uniforms."""
    _validate_execution_params(execution_mode, workers)
    cache = FutureExposureCache() if shared_cache is None else shared_cache
    hits0, misses0 = cache.hits, cache.misses
    points, _ = _sweep_specs(config)
    sharing_levels = tuple(normalize_strategy_level(v) for v in config.experiment.sharing_levels)
    mechanisms = tuple(config.experiment.mechanisms)
    h_weights = hospital_weights_from_config(config)
    sweep_rows: list[dict[str, Any]] = []

    crn_digest = sha256_bytes(canonical_json_bytes([r.crn_draw_digest for r in base_replicates]))

    bundles_by_point: dict[int, list[_SingleReplicateBundle]] = {}
    worker_hits = 0
    worker_misses = 0

    if execution_mode == "multiprocessing":
        config_payload = config.model_dump(mode="python")
        tasks = [
            (config_payload, point_idx, p1, v1, p2, v2, rep.replicate_id)
            for point_idx, (p1, v1, p2, v2) in enumerate(points)
            for rep in base_replicates
        ]
        results = _run_spawn_pool(_mp_e7_task_worker, tasks, max_workers=workers)
        grouped: dict[int, list[tuple[int, _SingleReplicateBundle]]] = {}
        for point_idx, rep_id, bundle, w_hits, w_misses in results:
            grouped.setdefault(point_idx, []).append((rep_id, bundle))
            worker_hits += w_hits
            worker_misses += w_misses
        for point_idx, items in grouped.items():
            items.sort(key=lambda pair: pair[0])
            bundles_by_point[point_idx] = [bundle for _, bundle in items]
    else:
        for point_idx, (p1, v1, p2, v2) in enumerate(points):
            state, weights, reps, future_ref = _apply_sweep_parameters(
                config, base_replicates, p1, v1, p2, v2
            )
            bundles_by_point[point_idx] = [
                _evaluate_single_replicate(
                    rep=rep,
                    state=state,
                    weights=weights,
                    future_scenarios=future_ref,
                    sharing_levels=sharing_levels,
                    mechanisms=mechanisms,
                    hospital_weights=h_weights,
                    repeated_game_targets=(),
                    include_repeated_game=False,
                    shared_cache=cache,
                )
                for rep in reps
            ]

    for point_idx, (p1, v1, p2, v2) in enumerate(points):
        bundles = bundles_by_point[point_idx]

        for mech in mechanisms:
            mech_outs = [
                b.mechanism_outcomes[mech] for b in bundles if mech in b.mechanism_outcomes
            ]
            if not mech_outs:
                continue
            metric_series: list[tuple[str, Sequence[float | None]]] = [
                (
                    "unmet_demand",
                    [float(o.headline_metrics.unmet_demand) for o in mech_outs],
                ),
                (
                    "demand_fulfillment_rate",
                    [float(o.headline_metrics.demand_fulfillment_rate) for o in mech_outs],
                ),
                (
                    "transport_cost",
                    [float(o.headline_metrics.transport_cost) for o in mech_outs],
                ),
                (
                    "substitution_cost",
                    [float(o.headline_metrics.substitution_cost) for o in mech_outs],
                ),
                (
                    "retained_inventory",
                    [float(o.headline_metrics.retained_inventory) for o in mech_outs],
                ),
                (
                    "social_cost",
                    [float(o.headline_metrics.social_cost) for o in mech_outs],
                ),
            ]
            if mech in ("M1", "M2"):
                metric_series.extend(
                    [
                        (
                            "poa",
                            [
                                None
                                if o.efficiency is None or o.efficiency.poa is None
                                else float(o.efficiency.poa)
                                for o in mech_outs
                            ],
                        ),
                        (
                            "pos",
                            [
                                None
                                if o.efficiency is None or o.efficiency.pos is None
                                else float(o.efficiency.pos)
                                for o in mech_outs
                            ],
                        ),
                    ]
                )

            for metric_name, vals in metric_series:
                ci = compute_optional_confidence_interval(vals)
                if ci is None:
                    continue
                sweep_rows.append(
                    {
                        "parameter": p1,
                        "value": v1,
                        "param2": p2,
                        "value2": v2,
                        "mechanism": mech,
                        "metric": metric_name,
                        "mean": ci.mean,
                        "std": ci.std,
                        "ci_low": ci.ci_low,
                        "ci_high": ci.ci_high,
                        "n": ci.n,
                        "ci_status": ci.ci_status,
                        "crn_digest": crn_digest,
                    }
                )

    return sweep_rows, (cache.hits - hits0) + worker_hits, (cache.misses - misses0) + worker_misses


# =============================================================================
# Experiment Registry, Runner, Verifier & Publisher
# =============================================================================


@dataclass(frozen=True)
class CacheStats:
    """Measured future-exposure cache performance for an experiment run."""

    evaluations: int
    hits: int
    misses: int
    hit_rate: float


@dataclass(frozen=True)
class ExperimentRunResult:
    """Complete returned summary from ``run_experiment``."""

    run_id: str
    paths: RunPaths
    manifest: RunManifest
    snapshot: BaselineSnapshot
    snapshot_hash: str
    cache_stats: CacheStats
    h1_diagnostic: dict[str, Any]
    h2_diagnostic: dict[str, Any]


def _resolve_config(config_or_path: ProjectConfig | str | Path) -> ProjectConfig:
    if isinstance(config_or_path, ProjectConfig):
        return config_or_path
    return load_config(config_or_path)


@dataclass(frozen=True)
class ExperimentSpec:
    """Declarative metadata and handler for an experiment code E1-E7."""

    code: ExperimentCode
    description: str
    handler: Callable[[_SuiteExecutionContext], None]


def _emitted_mechanisms_for_experiments(
    configured: Sequence[MechanismCode],
    exp_set: set[ExperimentCode],
) -> tuple[MechanismCode, ...]:
    """Return mechanisms emitted into tables for the selected experiments."""
    if "E4" in exp_set:
        return tuple(configured)
    if exp_set & {"E3", "E5", "E6"}:
        return ("M1",)
    return ()


@dataclass
class _SuiteExecutionContext:
    """Lazy shared state allowing E1-E7 handlers to reuse CRN evaluations cleanly."""

    config: ProjectConfig
    exps: tuple[ExperimentCode, ...]
    exp_set: set[ExperimentCode]
    emitted_mechanisms: tuple[MechanismCode, ...]
    state: HospitalState
    weights: Weights
    h_weights: dict[str, HospitalWeights] | None
    omega_ref: ScenarioSet
    sharing_levels: tuple[Decimal, ...]
    shared_cache: FutureExposureCache
    base_replicates: tuple[MonteCarloReplicate, ...]
    workers: int = 1
    execution_mode: ExecutionMode = "serial"
    worker_cache_hits: int = 0
    worker_cache_misses: int = 0
    tables: dict[str, tuple[list[dict[str, Any]], pa.Schema, tuple[str, ...]]] = field(
        default_factory=dict
    )
    e1_summary: dict[str, Any] = field(default_factory=dict)
    e2_summary: dict[str, Any] = field(default_factory=dict)
    h1_diag: dict[str, Any] = field(default_factory=dict)
    h2_diag: dict[str, Any] = field(default_factory=dict)
    _strategic_cache: tuple[list[_SingleReplicateBundle], dict[str, Any]] | None = None

    def ensure_strategic(self) -> tuple[list[_SingleReplicateBundle], dict[str, Any]]:
        """Evaluate strategic/comparison mechanisms once across replicates and aggregate."""
        if self._strategic_cache is not None:
            return self._strategic_cache
        include_rg = "E6" in self.exp_set
        rg_targets = tuple(self.config.experiment.repeated_game_targets)

        if self.execution_mode == "serial":
            bundles = [
                _evaluate_single_replicate(
                    rep=rep,
                    state=self.state,
                    weights=self.weights,
                    future_scenarios=self.omega_ref,
                    sharing_levels=self.sharing_levels,
                    mechanisms=self.emitted_mechanisms,
                    hospital_weights=self.h_weights,
                    repeated_game_targets=rg_targets,
                    include_repeated_game=include_rg,
                    shared_cache=self.shared_cache,
                )
                for rep in self.base_replicates
            ]
        elif len(self.base_replicates) > 1 or self.workers == 1:
            config_payload = self.config.model_dump(mode="python")
            rep_tasks = [
                (config_payload, rep.replicate_id, self.emitted_mechanisms, include_rg)
                for rep in self.base_replicates
            ]
            rep_results = _run_spawn_pool(
                _mp_strategic_replicate_worker, rep_tasks, max_workers=self.workers
            )
            bundles_unsorted: list[_SingleReplicateBundle] = []
            for bundle, w_hits, w_misses in rep_results:
                bundles_unsorted.append(bundle)
                self.worker_cache_hits += w_hits
                self.worker_cache_misses += w_misses
            bundles = sorted(bundles_unsorted, key=lambda b: b.replicate_id)
        else:
            # Single replicate (N <= 1) with multiple workers: parallel profile-chunk pool
            mech_set = set(self.emitted_mechanisms)
            needs_m1_game = bool(mech_set & {"M1", "M2", "M3-pool", "M3-opt"}) or include_rg
            strategic_mechs: list[str] = []
            if needs_m1_game:
                strategic_mechs.append("M1")
            if "M2" in mech_set:
                strategic_mechs.append("M2")

            precomputed: dict[
                str, tuple[PayoffTable, Mapping[StrategyTuple, ExpectedSocialCost]]
            ] = {}
            if strategic_mechs:
                profiles = enumerate_profiles(len(self.state.hospitals), levels=self.sharing_levels)
                n_chunks = min(len(profiles), max(self.workers, self.workers * 2))
                chunk_size = max(1, math.ceil(len(profiles) / n_chunks))
                chunks = [
                    profiles[idx : idx + chunk_size] for idx in range(0, len(profiles), chunk_size)
                ]
                config_payload = self.config.model_dump(mode="python")
                prof_tasks = [
                    (config_payload, mech_code, chunk)
                    for mech_code in strategic_mechs
                    for chunk in chunks
                ]
                chunk_outputs = _run_spawn_pool(
                    _mp_profile_chunk_worker, prof_tasks, max_workers=self.workers
                )
                merged_payoffs: dict[str, dict[StrategyTuple, tuple[Decimal, ...]]] = {
                    m: {} for m in strategic_mechs
                }
                merged_sc: dict[str, dict[StrategyTuple, ExpectedSocialCost]] = {
                    m: {} for m in strategic_mechs
                }
                for mech_code, chunk_rows, w_hits, w_misses in chunk_outputs:
                    self.worker_cache_hits += w_hits
                    self.worker_cache_misses += w_misses
                    for prof, payoff_vec, sc_val in chunk_rows:
                        merged_payoffs[mech_code][prof] = payoff_vec
                        merged_sc[mech_code][prof] = sc_val

                strat_sets = tuple(self.sharing_levels for _ in self.state.hospitals)
                for mech_code in strategic_mechs:
                    ordered_payoffs = {prof: merged_payoffs[mech_code][prof] for prof in profiles}
                    ordered_sc = {prof: merged_sc[mech_code][prof] for prof in profiles}
                    tbl = PayoffTable(
                        players=self.state.hospitals,
                        strategy_sets=strat_sets,
                        payoffs=ordered_payoffs,
                    )
                    precomputed[mech_code] = (tbl, ordered_sc)

            bundles = [
                _evaluate_single_replicate(
                    rep=self.base_replicates[0],
                    state=self.state,
                    weights=self.weights,
                    future_scenarios=self.omega_ref,
                    sharing_levels=self.sharing_levels,
                    mechanisms=self.emitted_mechanisms,
                    hospital_weights=self.h_weights,
                    repeated_game_targets=rg_targets,
                    include_repeated_game=include_rg,
                    shared_cache=self.shared_cache,
                    precomputed_strategic=precomputed,
                )
            ]

        agg = _aggregate_bundles(bundles, self.emitted_mechanisms)
        self._strategic_cache = (bundles, agg)
        return bundles, agg


def _attach_strategic_summary_tables(ctx: _SuiteExecutionContext, agg: dict[str, Any]) -> None:
    """Attach E3/E4 summary, scenario metrics, replicates, payoffs, and equilibria tables."""
    ctx.tables["summary"] = (agg["summary"], SUMMARY_SCHEMA, ("mechanism", "metric"))
    ctx.tables["metrics"] = (agg["metrics"], METRICS_SCHEMA, ("mechanism", "scenario_id"))
    ctx.tables["replicates"] = (
        agg["replicates"],
        REPLICATES_SCHEMA,
        ("replicate_id", "mechanism"),
    )
    if agg["profile_payoffs"]:
        ctx.tables["profile_payoffs"] = (
            agg["profile_payoffs"],
            PROFILE_PAYOFFS_SCHEMA,
            ("mechanism", "profile", "hospital"),
        )
    if agg["equilibria"]:
        ctx.tables["equilibria"] = (
            agg["equilibria"],
            EQUILIBRIA_SCHEMA,
            ("mechanism", "profile"),
        )


def _compute_h1_diag(bundles: Sequence[_SingleReplicateBundle]) -> dict[str, Any]:
    """Summarize H1 diagnostics from M1 outcomes across replicates."""
    m1_outs = [b.mechanism_outcomes["M1"] for b in bundles if "M1" in b.mechanism_outcomes]
    if not m1_outs:
        return {}
    return {
        "zero_is_equilibrium_rate": (sum(1 for o in m1_outs if o.h1_zero_is_ne) / len(m1_outs)),
        "weakly_best_everywhere_rate": (
            sum(1 for o in m1_outs if o.h1_weakly_best_all) / len(m1_outs)
        ),
        "weakly_dominant_rate": (
            sum(1 for o in m1_outs if o.h1_weakly_dominant_all) / len(m1_outs)
        ),
    }


def _handle_e1(ctx: _SuiteExecutionContext) -> None:
    e1 = run_e1_compatibility()
    ctx.tables["compatibility"] = (e1.rows, COMPATIBILITY_SCHEMA, ("donor", "recipient"))
    ctx.e1_summary = {"true_pair_count": e1.true_pair_count, "theorems": e1.theorems_verified}


def _handle_e2(ctx: _SuiteExecutionContext) -> None:
    e2 = run_e2_oracle_checks(ctx.config.experiment.seed, ctx.config.experiment.oracle_instances)
    ctx.tables["oracle_checks"] = (
        e2.rows,
        ORACLE_CHECKS_SCHEMA,
        ("instance_id", "mechanism"),
    )
    ctx.e2_summary = {
        "instances": len(e2.rows),
        "max_abs_gap": e2.max_abs_gap,
        "runtime_seconds": e2.total_runtime_seconds,
    }


def _handle_e3(ctx: _SuiteExecutionContext) -> None:
    bundles, agg = ctx.ensure_strategic()
    _attach_strategic_summary_tables(ctx, agg)
    if not ctx.h1_diag:
        ctx.h1_diag = _compute_h1_diag(bundles)


def _handle_e4(ctx: _SuiteExecutionContext) -> None:
    bundles, agg = ctx.ensure_strategic()
    _attach_strategic_summary_tables(ctx, agg)
    if not ctx.h1_diag:
        ctx.h1_diag = _compute_h1_diag(bundles)
    m1_outs = [b.mechanism_outcomes["M1"] for b in bundles if "M1" in b.mechanism_outcomes]
    m2_outs = [b.mechanism_outcomes["M2"] for b in bundles if "M2" in b.mechanism_outcomes]
    if m1_outs and m2_outs:
        m1_unmet = compute_confidence_interval(
            [float(o.headline_metrics.unmet_demand) for o in m1_outs]
        ).mean
        m2_unmet = compute_confidence_interval(
            [float(o.headline_metrics.unmet_demand) for o in m2_outs]
        ).mean
        ctx.h2_diag = {
            "m1_unmet_mean": m1_unmet,
            "m2_unmet_mean": m2_unmet,
            "m2_reduces_or_matches_unmet": m2_unmet <= m1_unmet,
        }


def _handle_e5(ctx: _SuiteExecutionContext) -> None:
    _, agg = ctx.ensure_strategic()
    if agg["poa_pos"]:
        ctx.tables["poa_pos"] = (agg["poa_pos"], POA_POS_SCHEMA, ("mechanism",))
    if "replicates" not in ctx.tables:
        ctx.tables["replicates"] = (
            agg["replicates"],
            REPLICATES_SCHEMA,
            ("replicate_id", "mechanism"),
        )


def _handle_e6(ctx: _SuiteExecutionContext) -> None:
    _, agg = ctx.ensure_strategic()
    ctx.tables["repeated_game"] = (
        agg["repeated_game"],
        REPEATED_GAME_SCHEMA,
        ("mechanism", "target_choice", "punishment_profile", "hospital"),
    )
    if "replicates" not in ctx.tables:
        ctx.tables["replicates"] = (
            agg["replicates"],
            REPLICATES_SCHEMA,
            ("replicate_id", "mechanism"),
        )


def _handle_e7(ctx: _SuiteExecutionContext) -> None:
    sweep_rows, e7_hits, e7_misses = run_e7_sweeps(
        ctx.config,
        ctx.base_replicates,
        shared_cache=ctx.shared_cache,
        workers=ctx.workers,
        execution_mode=ctx.execution_mode,
    )
    if ctx.execution_mode == "multiprocessing":
        ctx.worker_cache_hits += e7_hits
        ctx.worker_cache_misses += e7_misses
    ctx.tables["sweeps"] = (
        sweep_rows,
        SWEEPS_SCHEMA,
        ("parameter", "value", "param2", "value2", "mechanism", "metric"),
    )


EXPERIMENT_REGISTRY: dict[ExperimentCode, ExperimentSpec] = {
    "E1": ExperimentSpec(
        code="E1",
        description="Compatibility matrix & predicate-logic theorems T1-T7",
        handler=_handle_e1,
    ),
    "E2": ExperimentSpec(
        code="E2",
        description="Min-cost flow vs independent scipy MILP oracle",
        handler=_handle_e2,
    ),
    "E3": ExperimentSpec(
        code="E3",
        description="Open-access (M1) strategic game, equilibria, and H1 check",
        handler=_handle_e3,
    ),
    "E4": ExperimentSpec(
        code="E4",
        description="Reciprocity (M2), no-sharing (M0), and pooling (M3) comparisons",
        handler=_handle_e4,
    ),
    "E5": ExperimentSpec(
        code="E5",
        description="Social cost, PoA, PoS, and cooperation efficiency",
        handler=_handle_e5,
    ),
    "E6": ExperimentSpec(
        code="E6",
        description="Repeated-game Grim Trigger discount thresholds & validity checks",
        handler=_handle_e6,
    ),
    "E7": ExperimentSpec(
        code="E7",
        description="One-at-a-time and optional 2D CRN sensitivity sweeps",
        handler=_handle_e7,
    ),
}


def _validate_shortage_first_preflight(
    config: ProjectConfig,
    base_replicates: Sequence[MonteCarloReplicate],
) -> None:
    """Validate §7.2 shortage-first bound across base replicates and E7 sweep configurations.

    Sensitivity scaling and Poisson draws can increase residual demand or scaled transport costs
    beyond fixed ``weights.lambda_s``. Preserves the §7.2 invariant by failing fast before
    experiment execution rather than clamping or weakening ``lambda_s``.
    """
    exp_set = set(config.experiment.experiments)
    emitted = _emitted_mechanisms_for_experiments(config.experiment.mechanisms, exp_set)
    transfer_mechs = {"M1", "M2", "M3-pool", "M3-opt"}

    def _check_reps(
        label: str,
        st: HospitalState,
        wt: Weights,
        reps: Sequence[MonteCarloReplicate],
        rule: NoSharingAccess | OpenAccess,
    ) -> None:
        c_scale, w_scale = _scales_for_problem(st, wt)
        for rep in reps:
            for ns in rep.scenario_set.scenarios:
                residual = local_first(st, ns.scenario)
                try:
                    prepare_scaled_costs(
                        st,
                        residual,
                        rule,
                        wt,
                        cost_scale=c_scale,
                        weight_scale=w_scale,
                    )
                except ValueError as exc:
                    raise ValueError(
                        f"{exc} (during preflight at {label}, scenario {ns.id!r}, "
                        f"replicate {rep.replicate_id}; increase weights.lambda_s or narrow "
                        "sweep/demand scales)"
                    ) from exc

    if exp_set & {"E3", "E4", "E5", "E6"} and emitted:
        base_rule: NoSharingAccess | OpenAccess = (
            OpenAccess()
            if (bool(set(emitted) & transfer_mechs) or ("E6" in exp_set))
            else NoSharingAccess()
        )
        _check_reps(
            "baseline",
            hospital_state_from_config(config),
            weights_from_config(config),
            base_replicates,
            base_rule,
        )

    if "E7" in exp_set:
        e7_rule: NoSharingAccess | OpenAccess = (
            OpenAccess()
            if (set(config.experiment.mechanisms) & transfer_mechs)
            else NoSharingAccess()
        )
        points, _ = _sweep_specs(config)
        for p1, v1, p2, v2 in points:
            s_state, s_wt, s_reps, _ = _apply_sweep_parameters(
                config, base_replicates, p1, v1, p2, v2
            )
            lbl = f"E7 {p1}={v1}" if p2 is None else f"E7 {p1}={v1}, {p2}={v2}"
            _check_reps(lbl, s_state, s_wt, s_reps, e7_rule)


def _expected_artifact_filenames(config: ProjectConfig) -> set[str]:
    """Derive expected Parquet artifact filenames strictly from ``ProjectConfig``."""
    exp_set = set(config.experiment.experiments)
    emitted_mechs = _emitted_mechanisms_for_experiments(config.experiment.mechanisms, exp_set)
    has_strategic = bool(set(emitted_mechs) & {"M1", "M2"})

    expected: set[str] = set()
    if "E1" in exp_set:
        expected.add("compatibility.parquet")
    if "E2" in exp_set:
        expected.add("oracle_checks.parquet")
    if ("E3" in exp_set or "E4" in exp_set) and emitted_mechs:
        expected.update({"summary.parquet", "metrics.parquet", "replicates.parquet"})
        if has_strategic:
            expected.update({"profile_payoffs.parquet", "equilibria.parquet"})
    if "E5" in exp_set and emitted_mechs:
        expected.add("replicates.parquet")
        if has_strategic:
            expected.add("poa_pos.parquet")
    if "E6" in exp_set and emitted_mechs:
        expected.update({"repeated_game.parquet", "replicates.parquet"})
    if "E7" in exp_set:
        expected.add("sweeps.parquet")
    return expected


def _execute_experiment_suite(
    config: ProjectConfig,
    *,
    workers: int = 1,
    execution_mode: ExecutionMode = "serial",
) -> dict[str, Any]:
    """Execute requested E1-E7 suite cleanly and return serialized table payloads + stats."""
    _validate_execution_params(execution_mode, workers)

    exps = tuple(config.experiment.experiments)
    exp_set = set(exps)
    emitted_mechanisms = _emitted_mechanisms_for_experiments(config.experiment.mechanisms, exp_set)
    base_replicates = (
        prepare_mc_replicates(config) if exp_set & {"E3", "E4", "E5", "E6", "E7"} else ()
    )
    if base_replicates:
        _validate_shortage_first_preflight(config, base_replicates)

    ctx = _SuiteExecutionContext(
        config=config,
        exps=exps,
        exp_set=exp_set,
        emitted_mechanisms=emitted_mechanisms,
        state=hospital_state_from_config(config),
        weights=weights_from_config(config),
        h_weights=hospital_weights_from_config(config),
        omega_ref=scenario_set_from_config(config),
        sharing_levels=tuple(normalize_strategy_level(v) for v in config.experiment.sharing_levels),
        shared_cache=FutureExposureCache(),
        base_replicates=base_replicates,
        workers=workers,
        execution_mode=execution_mode,
    )

    for exp_code in exps:
        EXPERIMENT_REGISTRY[exp_code].handler(ctx)

    total_hits = ctx.shared_cache.hits + ctx.worker_cache_hits
    total_misses = ctx.shared_cache.misses + ctx.worker_cache_misses
    total_evals = total_hits + total_misses
    cache_stats = CacheStats(
        evaluations=total_evals,
        hits=total_hits,
        misses=total_misses,
        hit_rate=(total_hits / total_evals) if total_evals > 0 else 0.0,
    )
    return {
        "tables": ctx.tables,
        "emitted_mechanisms": ctx.emitted_mechanisms,
        "exp_set": exp_set,
        "e1_summary": ctx.e1_summary,
        "e2_summary": ctx.e2_summary,
        "h1_diagnostic": ctx.h1_diag,
        "h2_diagnostic": ctx.h2_diag,
        "cache_stats": cache_stats,
        "replicates": ctx.base_replicates,
    }


def _build_baseline_snapshot(
    config: ProjectConfig,
    cfg_hash: str,
    exec_res: Mapping[str, Any],
) -> BaselineSnapshot:
    """Assemble ``BaselineSnapshot`` deterministically from executed tables."""
    tables: dict[str, tuple[list[dict[str, Any]], pa.Schema, tuple[str, ...]]] = exec_res["tables"]
    summary_rows = tables["summary"][0] if "summary" in tables else []
    summary_dict: dict[str, Any] = {}
    for row in summary_rows:
        summary_dict.setdefault(row["mechanism"], {})[row["metric"]] = row["mean"]
    if exec_res["e1_summary"]:
        summary_dict["E1"] = exec_res["e1_summary"]
    if exec_res["e2_summary"]:
        summary_dict["E2"] = {
            "instances": exec_res["e2_summary"]["instances"],
            "max_abs_gap": exec_res["e2_summary"]["max_abs_gap"],
        }

    poa_summary: dict[str, Any] = {}
    if "poa_pos" in tables:
        for row in tables["poa_pos"][0]:
            poa_summary[row["mechanism"]] = {
                "metric_kind": row["metric_kind"],
                "poa": row["poa"],
                "pos": row["pos"],
                "absolute_gap": row["absolute_gap"],
                "n_equilibria": row["n_equilibria"],
            }

    emitted: tuple[MechanismCode, ...] = tuple(exec_res["emitted_mechanisms"])
    exp_set: set[ExperimentCode] = set(exec_res["exp_set"])
    snap_mechanisms = (
        list(emitted)
        if emitted
        else (list(config.experiment.mechanisms) if "E7" in exp_set else [])
    )
    return BaselineSnapshot(
        config_hash=cfg_hash,
        master_seed=config.experiment.seed,
        monte_carlo_draws=config.experiment.monte_carlo_draws,
        mechanisms=snap_mechanisms,
        summary_metrics=summary_dict,
        profile_payoffs_summary=poa_summary,
    )


def run_experiment(
    config_or_path: ProjectConfig | str | Path,
    *,
    output_root: Path = DEFAULT_RESULTS_DIR,
    run_id: str | None = None,
    workers: int = 1,
    execution_mode: ExecutionMode = "serial",
) -> ExperimentRunResult:
    """Execute configured experiments, write deterministic artifacts, manifest, and snapshot."""
    _validate_execution_params(execution_mode, workers)
    config = _resolve_config(config_or_path)
    cfg_hash = canonical_config_hash(config)
    started_dt = datetime.now(UTC)
    resolved_run_id = (
        make_run_id(config, config_hash=cfg_hash, timestamp=started_dt)
        if run_id is None
        else run_id
    )
    paths = build_run_paths(output_root, resolved_run_id)
    if paths.run_dir.exists():
        raise FileExistsError(
            f"Run directory already exists at {paths.run_dir}; refusing to overwrite."
        )

    t0 = time.perf_counter()
    exec_res = _execute_experiment_suite(config, workers=workers, execution_mode=execution_mode)
    runtime_sec = time.perf_counter() - t0
    completed_dt = datetime.now(UTC)

    paths = create_run_directory(output_root, resolved_run_id)

    outputs_meta: dict[str, ArtifactFileMetadata] = {}
    tables: dict[str, tuple[list[dict[str, Any]], pa.Schema, tuple[str, ...]]] = exec_res["tables"]
    for table_name in sorted(tables):
        rows, schema, sort_cols = tables[table_name]
        t_path = paths.table_path(table_name)
        digest = write_deterministic_parquet(rows, schema, t_path, sort_by=sort_cols)
        outputs_meta[t_path.name] = ArtifactFileMetadata(
            filename=t_path.name,
            sha256=digest,
            row_count=len(rows),
        )

    snapshot = _build_baseline_snapshot(config, cfg_hash, exec_res)
    snap_hash = write_baseline_snapshot(snapshot, paths.snapshot_path)

    levels = tuple(normalize_strategy_level(v) for v in config.experiment.sharing_levels)
    profiles_list = [
        [float(v) for v in prof]
        for prof in enumerate_profiles(len(config.hospitals), levels=levels)
    ]

    deps = collect_dependency_versions()
    manifest = RunManifest(
        schema_version=ARTIFACT_SCHEMA_VERSION,
        run_id=resolved_run_id,
        experiments=list(config.experiment.experiments),
        config=config.model_dump(mode="json"),
        config_hash=cfg_hash,
        master_seed=config.experiment.seed,
        monte_carlo_draws=config.experiment.monte_carlo_draws,
        n_hospitals=len(config.hospitals),
        n_scenarios=len(config.scenarios),
        mechanisms=list(config.experiment.mechanisms),
        strategy_profiles=profiles_list,
        execution_mode=execution_mode,
        worker_count=workers,
        started_at=started_dt.isoformat().replace("+00:00", "Z"),
        completed_at=completed_dt.isoformat().replace("+00:00", "Z"),
        runtime_seconds=runtime_sec,
        core_version=deps.get("vitallink-core", "0.1.0"),
        dependency_versions=deps,
        git_commit=get_git_commit(),
        outputs=outputs_meta,
        baseline_snapshot_hash=snap_hash,
    )
    write_manifest(manifest, paths.manifest_path)

    return ExperimentRunResult(
        run_id=resolved_run_id,
        paths=paths,
        manifest=manifest,
        snapshot=snapshot,
        snapshot_hash=snap_hash,
        cache_stats=exec_res["cache_stats"],
        h1_diagnostic=exec_res["h1_diagnostic"],
        h2_diagnostic=exec_res["h2_diagnostic"],
    )


@dataclass(frozen=True)
class RunVerificationResult:
    """Structured result of ``verify_run`` checks including recomputation scope."""

    run_id: str
    passed: bool
    checks: dict[str, bool]
    failures: tuple[str, ...]
    verified_scope: str
    hash_verified_artifacts: tuple[str, ...] = ()
    recomputed_artifacts: tuple[str, ...] = ()


def _values_numerically_equal(
    actual: Any,
    expected: Any,
    *,
    abs_tol: float = 1e-9,
    rel_tol: float = 1e-9,
) -> bool:
    """Recursively compare JSON/Parquet values with exact structural & float tolerance."""
    if actual is None or expected is None:
        return actual is None and expected is None
    if isinstance(actual, bool) or isinstance(expected, bool):
        return type(actual) is type(expected) and bool(actual) == bool(expected)
    if isinstance(actual, (int, float)) and isinstance(expected, (int, float)):
        a_f = float(actual)
        e_f = float(expected)
        if not (math.isfinite(a_f) and math.isfinite(e_f)):
            return False
        return math.isclose(a_f, e_f, rel_tol=rel_tol, abs_tol=abs_tol)
    if isinstance(actual, dict) and isinstance(expected, dict):
        return set(actual.keys()) == set(expected.keys()) and all(
            _values_numerically_equal(actual[k], expected[k], abs_tol=abs_tol, rel_tol=rel_tol)
            for k in actual
        )
    if isinstance(actual, list) and isinstance(expected, list):
        return len(actual) == len(expected) and all(
            _values_numerically_equal(a, e, abs_tol=abs_tol, rel_tol=rel_tol)
            for a, e in zip(actual, expected, strict=True)
        )
    return bool(actual == expected)


def _compare_table_rows(
    stored_rows: Sequence[dict[str, Any]],
    expected_rows: Sequence[dict[str, Any]],
    schema: pa.Schema,
    sort_by: Sequence[str],
) -> tuple[bool, str | None]:
    """Compare stored Parquet rows against canonically ordered expected rows."""
    expected_canonical = _sort_rows_deterministically(
        pa.Table.from_pylist(list(expected_rows), schema=schema).to_pylist(),
        schema,
        sort_by,
    )
    stored_canonical = _sort_rows_deterministically(list(stored_rows), schema, sort_by)
    if len(stored_canonical) != len(expected_canonical):
        return (
            False,
            "row count mismatch "
            f"(stored={len(stored_canonical)} vs recomputed={len(expected_canonical)})",
        )
    expected_cols = set(schema.names)
    for idx, (s_row, e_row) in enumerate(zip(stored_canonical, expected_canonical, strict=True)):
        if set(s_row.keys()) != expected_cols:
            return (
                False,
                f"row {idx} schema columns mismatch: "
                f"{sorted(s_row.keys())} vs {sorted(expected_cols)}",
            )
        for col in schema.names:
            if not _values_numerically_equal(s_row[col], e_row[col]):
                return (
                    False,
                    f"row {idx} column {col!r}: stored={s_row[col]!r} vs recomputed={e_row[col]!r}",
                )
    return True, None


def _verify_snapshot_consistency_from_tables(
    snap: BaselineSnapshot,
    config: ProjectConfig,
    manifest: RunManifest,
    paths: RunPaths,
    *,
    e1_summary: Mapping[str, Any] | None = None,
    e2_summary: Mapping[str, Any] | None = None,
) -> tuple[bool, list[str]]:
    """Verify baseline_snapshot.json content completely against verified tables & summaries."""
    errs: list[str] = []
    exp_set = set(config.experiment.experiments)
    emitted_mechs = _emitted_mechanisms_for_experiments(config.experiment.mechanisms, exp_set)
    expected_mechs = (
        list(emitted_mechs)
        if emitted_mechs
        else (list(config.experiment.mechanisms) if "E7" in exp_set else [])
    )

    if snap.config_hash != manifest.config_hash:
        errs.append(f"snapshot config_hash {snap.config_hash} != manifest {manifest.config_hash}")
    if snap.master_seed != manifest.master_seed:
        errs.append(f"snapshot master_seed {snap.master_seed} != manifest {manifest.master_seed}")
    if snap.monte_carlo_draws != manifest.monte_carlo_draws:
        errs.append(
            f"snapshot monte_carlo_draws {snap.monte_carlo_draws} "
            f"!= manifest {manifest.monte_carlo_draws}"
        )
    if list(snap.mechanisms) != expected_mechs:
        errs.append(f"snapshot mechanisms {snap.mechanisms} != expected {expected_mechs}")

    expected_summary: dict[str, Any] = {}
    if "summary.parquet" in _expected_artifact_filenames(config):
        if paths.table_path("summary").exists():
            for row in read_parquet_rows(paths.table_path("summary")):
                expected_summary.setdefault(row["mechanism"], {})[row["metric"]] = row["mean"]
        else:
            errs.append("Cannot verify snapshot summary_metrics: missing summary.parquet.")
    if e1_summary:
        expected_summary["E1"] = dict(e1_summary)
    if e2_summary:
        expected_summary["E2"] = dict(e2_summary)

    if not _values_numerically_equal(snap.summary_metrics, expected_summary):
        errs.append(
            "snapshot summary_metrics disagrees with verified E1/E2/summary tables "
            f"(keys {sorted(snap.summary_metrics)} vs {sorted(expected_summary)})."
        )

    expected_poa: dict[str, Any] = {}
    if "poa_pos.parquet" in _expected_artifact_filenames(config):
        if paths.table_path("poa_pos").exists():
            for row in read_parquet_rows(paths.table_path("poa_pos")):
                expected_poa[row["mechanism"]] = {
                    "metric_kind": row["metric_kind"],
                    "poa": row["poa"],
                    "pos": row["pos"],
                    "absolute_gap": row["absolute_gap"],
                    "n_equilibria": row["n_equilibria"],
                }
        else:
            errs.append("Cannot verify snapshot profile_payoffs_summary: missing poa_pos.parquet.")

    if not _values_numerically_equal(snap.profile_payoffs_summary, expected_poa):
        errs.append(
            "snapshot profile_payoffs_summary disagrees with verified poa_pos.parquet "
            f"(keys {sorted(snap.profile_payoffs_summary)} vs {sorted(expected_poa)})."
        )
    return not errs, errs


def verify_run(
    run_id: str,
    *,
    output_root: Path = DEFAULT_RESULTS_DIR,
) -> RunVerificationResult:
    """Verify artifact set, hashes, mandatory snapshot, and mathematical recomputation."""
    paths = build_run_paths(output_root, run_id)
    checks: dict[str, bool] = {}
    failures: list[str] = []
    hash_verified: list[str] = []
    recomputed: list[str] = []

    if not paths.manifest_path.exists():
        return RunVerificationResult(
            run_id=run_id,
            passed=False,
            checks={"manifest_exists": False},
            failures=(f"Missing manifest at {paths.manifest_path}.",),
            verified_scope="none",
        )

    manifest = load_manifest(paths.manifest_path)
    checks["manifest_exists"] = True

    config = ProjectConfig.model_validate(manifest.config)
    recomputed_cfg_hash = canonical_config_hash(config)
    cfg_ok = recomputed_cfg_hash == manifest.config_hash
    checks["config_hash"] = cfg_ok
    if not cfg_ok:
        failures.append(
            f"Config hash mismatch: expected {manifest.config_hash}, got {recomputed_cfg_hash}."
        )

    manifest_meta_ok = (
        list(manifest.experiments) == list(config.experiment.experiments)
        and manifest.master_seed == config.experiment.seed
        and manifest.monte_carlo_draws == config.experiment.monte_carlo_draws
        and list(manifest.mechanisms) == list(config.experiment.mechanisms)
    )
    checks["manifest_config_match"] = manifest_meta_ok
    if not manifest_meta_ok:
        failures.append("Manifest top-level metadata disagrees with embedded manifest.config.")

    # Mandatory config-derived artifact-set validation (applies to every N >= 0)
    expected_filenames = _expected_artifact_filenames(config)
    manifest_filenames = set(manifest.outputs.keys())
    disk_parquet_names = (
        {p.name for p in paths.run_dir.glob("*.parquet")} if paths.run_dir.exists() else set()
    )
    missing_from_manifest = sorted(expected_filenames - manifest_filenames)
    missing_from_disk = sorted(expected_filenames - disk_parquet_names)
    extra_in_manifest = sorted(manifest_filenames - expected_filenames)
    extra_on_disk = sorted(disk_parquet_names - expected_filenames)

    checks["missing_outputs"] = not missing_from_manifest and not missing_from_disk
    checks["unexpected_outputs"] = not extra_in_manifest and not extra_on_disk
    if missing_from_manifest:
        failures.append(
            f"Manifest outputs missing required artifacts for config: {missing_from_manifest}."
        )
    if missing_from_disk:
        failures.append(f"Run directory missing required artifact files: {missing_from_disk}.")
    if extra_in_manifest:
        failures.append(
            "Manifest outputs include unexpected artifacts outside config scope: "
            f"{extra_in_manifest}."
        )
    if extra_on_disk:
        failures.append(
            "Run directory contains unexpected Parquet files outside config scope: "
            f"{extra_on_disk}."
        )

    # Verify SHA-256 hash & row count for every expected and listed Parquet file
    for filename in sorted(expected_filenames | manifest_filenames):
        fpath = paths.run_dir / filename
        meta = manifest.outputs.get(filename)
        if not fpath.exists() or meta is None:
            checks[f"file:{filename}"] = False
            continue
        actual_hash = sha256_file(fpath)
        rows = read_parquet_rows(fpath)
        ok = (actual_hash == meta.sha256) and (len(rows) == meta.row_count)
        checks[f"file:{filename}"] = ok
        if ok:
            hash_verified.append(filename)
        else:
            failures.append(
                f"Artifact {filename} integrity failure "
                f"(hash match={actual_hash == meta.sha256}, rows={len(rows)} vs {meta.row_count})."
            )

    # Mandatory baseline_snapshot.json verification (never skippable via null manifest hash)
    loaded_snap: BaselineSnapshot | None = None
    if manifest.baseline_snapshot_hash is None:
        checks["snapshot_hash"] = False
        failures.append("Manifest is missing mandatory baseline_snapshot_hash.")
    elif not paths.snapshot_path.exists():
        checks["snapshot_hash"] = False
        failures.append("Missing mandatory baseline_snapshot.json.")
    else:
        snap_hash = sha256_file(paths.snapshot_path)
        snap_ok = snap_hash == manifest.baseline_snapshot_hash
        checks["snapshot_hash"] = snap_ok
        if snap_ok:
            hash_verified.append(paths.snapshot_path.name)
        else:
            failures.append(
                f"Snapshot hash mismatch: expected {manifest.baseline_snapshot_hash}, "
                f"got {snap_hash}."
            )

    if paths.snapshot_path.exists():
        try:
            loaded_snap = BaselineSnapshot.model_validate(
                json.loads(paths.snapshot_path.read_text(encoding="utf-8"))
            )
        except Exception as exc:
            checks["snapshot_schema"] = False
            failures.append(f"Invalid baseline_snapshot.json schema/JSON: {exc}")

    exp_set = set(config.experiment.experiments)
    n_draws = config.experiment.monte_carlo_draws

    if n_draws <= 1:
        # Full deterministic mathematical recomputation across the entire configured scope
        recomputed_suite = _execute_experiment_suite(config)
        expected_tables: dict[str, tuple[list[dict[str, Any]], pa.Schema, tuple[str, ...]]] = (
            recomputed_suite["tables"]
        )
        for table_name in sorted(expected_tables):
            filename = f"{table_name}.parquet"
            expected_rows, schema, sort_cols = expected_tables[table_name]
            tpath = paths.table_path(table_name)
            if filename not in manifest.outputs or not tpath.exists():
                checks[f"recompute:{table_name}"] = False
                continue
            stored_rows = read_parquet_rows(tpath)
            matched, diff_msg = _compare_table_rows(stored_rows, expected_rows, schema, sort_cols)
            checks[f"recompute:{table_name}"] = matched
            if table_name == "compatibility":
                checks["recompute_E1"] = matched
            if table_name == "replicates":
                checks["recompute_replicate_0"] = matched
            recomputed.append(filename)
            if not matched:
                failures.append(f"Mathematical mismatch in {filename}: {diff_msg}.")

        if loaded_snap is None:
            checks["recompute:snapshot"] = False
            failures.append("Missing or invalid baseline_snapshot.json for snapshot recomputation.")
        else:
            expected_snap = _build_baseline_snapshot(config, recomputed_cfg_hash, recomputed_suite)
            snap_content_ok = _values_numerically_equal(
                loaded_snap.model_dump(mode="json"),
                expected_snap.model_dump(mode="json"),
            )
            checks["recompute:snapshot"] = snap_content_ok
            recomputed.append(paths.snapshot_path.name)
            if not snap_content_ok:
                failures.append(
                    "baseline_snapshot.json content disagrees with full mathematical recomputation."
                )

        verified_scope = (
            "full mathematical recomputation of deterministic finite-Omega artifacts & snapshot"
            if n_draws == 0
            else "full mathematical recomputation of all N=1 sampled CRN artifacts & snapshot"
        )
    else:
        # Monte Carlo N >= 2: verify exact E1/E2 + full replicate 0 + full replicate-aggregate rules
        recomputed_parts: list[str] = []
        hash_only_parts: list[str] = []
        e1_snap_summary: dict[str, Any] | None = None
        e2_snap_summary: dict[str, Any] | None = None

        if "E1" in exp_set:
            e1_check = run_e1_compatibility()
            e1_snap_summary = {
                "true_pair_count": e1_check.true_pair_count,
                "theorems": e1_check.theorems_verified,
            }
            if (
                "compatibility.parquet" in manifest.outputs
                and paths.table_path("compatibility").exists()
            ):
                stored_compat = read_parquet_rows(paths.table_path("compatibility"))
                matched, diff_msg = _compare_table_rows(
                    stored_compat, e1_check.rows, COMPATIBILITY_SCHEMA, ("donor", "recipient")
                )
                checks["recompute:compatibility"] = matched
                checks["recompute_E1"] = matched
                recomputed.append("compatibility.parquet")
                recomputed_parts.append("compatibility.parquet (E1 exact)")
                if not matched:
                    failures.append(f"Mathematical mismatch in compatibility.parquet: {diff_msg}.")
            else:
                checks["recompute:compatibility"] = False
                checks["recompute_E1"] = False

        if "E2" in exp_set:
            e2_check = run_e2_oracle_checks(
                config.experiment.seed, config.experiment.oracle_instances
            )
            e2_snap_summary = {
                "instances": len(e2_check.rows),
                "max_abs_gap": e2_check.max_abs_gap,
            }
            if (
                "oracle_checks.parquet" in manifest.outputs
                and paths.table_path("oracle_checks").exists()
            ):
                stored_e2 = read_parquet_rows(paths.table_path("oracle_checks"))
                matched, diff_msg = _compare_table_rows(
                    stored_e2, e2_check.rows, ORACLE_CHECKS_SCHEMA, ("instance_id", "mechanism")
                )
                checks["recompute:oracle_checks"] = matched
                recomputed.append("oracle_checks.parquet")
                recomputed_parts.append(
                    f"oracle_checks.parquet (E2 {len(e2_check.rows)} instances exact)"
                )
                if not matched:
                    failures.append(f"Mathematical mismatch in oracle_checks.parquet: {diff_msg}.")
            else:
                checks["recompute:oracle_checks"] = False

        emitted_mechs = _emitted_mechanisms_for_experiments(config.experiment.mechanisms, exp_set)
        if "replicates.parquet" in expected_filenames:
            if (
                "replicates.parquet" not in manifest.outputs
                or not paths.table_path("replicates").exists()
            ):
                checks["recompute:replicate_0"] = False
                checks["recompute_replicate_0"] = False
                checks["consistency:replicate_aggregates"] = False
            else:
                reps = prepare_mc_replicates(config)
                rep0 = reps[0]
                bundle0 = _evaluate_single_replicate(
                    rep=rep0,
                    state=hospital_state_from_config(config),
                    weights=weights_from_config(config),
                    future_scenarios=scenario_set_from_config(config),
                    sharing_levels=tuple(
                        normalize_strategy_level(v) for v in config.experiment.sharing_levels
                    ),
                    mechanisms=emitted_mechs,
                    hospital_weights=hospital_weights_from_config(config),
                    repeated_game_targets=tuple(config.experiment.repeated_game_targets),
                    include_repeated_game=("E6" in exp_set),
                )
                all_rep_rows = read_parquet_rows(paths.table_path("replicates"))
                stored_rep0 = [r for r in all_rep_rows if r["replicate_id"] == 0]
                rep0_err: str | None = None
                if len(stored_rep0) != len(bundle0.mechanism_outcomes):
                    rep0_err = (
                        f"replicate 0 count={len(stored_rep0)} "
                        f"vs expected={len(bundle0.mechanism_outcomes)}"
                    )
                else:
                    for row in stored_rep0:
                        mech = row["mechanism"]
                        if mech not in bundle0.mechanism_outcomes:
                            rep0_err = f"unexpected mechanism {mech!r} in replicate 0"
                            break
                        out = bundle0.mechanism_outcomes[mech]
                        eff = out.efficiency
                        expected_rep_row: dict[str, Any] = {
                            "replicate_id": bundle0.replicate_id,
                            "mechanism": mech,
                            "crn_draw_digest": bundle0.crn_draw_digest,
                            "omega_set_id": bundle0.omega_set_id,
                            "unmet_demand": float(out.headline_metrics.unmet_demand),
                            "demand_fulfillment_rate": float(
                                out.headline_metrics.demand_fulfillment_rate
                            ),
                            "transport_cost": float(out.headline_metrics.transport_cost),
                            "substitution_cost": float(out.headline_metrics.substitution_cost),
                            "retained_inventory": float(out.headline_metrics.retained_inventory),
                            "future_exposure": float(out.headline_metrics.future_exposure),
                            "social_cost": float(out.headline_metrics.social_cost),
                            "metric_kind": None if eff is None else eff.metric_kind,
                            "poa": None if eff is None or eff.poa is None else float(eff.poa),
                            "pos": None if eff is None or eff.pos is None else float(eff.pos),
                            "poa_gap": (
                                None if eff is None or eff.poa_gap is None else float(eff.poa_gap)
                            ),
                            "pos_gap": (
                                None if eff is None or eff.pos_gap is None else float(eff.pos_gap)
                            ),
                            "cooperation_efficiency": out.cooperation_efficiency,
                            "n_equilibria": out.n_equilibria,
                        }
                        for col, exp_val in expected_rep_row.items():
                            if not _values_numerically_equal(row.get(col), exp_val):
                                rep0_err = (
                                    f"mechanism {mech!r} col {col!r}: stored={row.get(col)!r} "
                                    f"vs recomputed={exp_val!r}"
                                )
                                break
                        if rep0_err is not None:
                            break
                checks["recompute:replicate_0"] = rep0_err is None
                checks["recompute_replicate_0"] = rep0_err is None
                recomputed.append("replicates.parquet[replicate_id=0]")
                recomputed_parts.append(
                    f"replicates.parquet[replicate_id=0] of {n_draws} CRN draws"
                )
                hash_only_parts.append(
                    f"replicates.parquet rows 1..{n_draws - 1} (and inputs to summary/poa_pos)"
                )
                if rep0_err is not None:
                    failures.append(f"Recomputed replicate 0 mismatch: {rep0_err}.")

                # Reconstruct full summary & poa_pos fields from replicates.parquet
                agg_ok = True
                rep_keys = [(r["replicate_id"], r["mechanism"]) for r in all_rep_rows]
                expected_rep_keys = [
                    (rid, mech) for rid in range(n_draws) for mech in emitted_mechs
                ]
                if sorted(rep_keys) != sorted(expected_rep_keys):
                    agg_ok = False
                    failures.append(
                        "replicates.parquet key set (replicate_id, mechanism) does not match "
                        f"expected {n_draws}x{len(emitted_mechs)} grid."
                    )

                if "summary.parquet" in expected_filenames:
                    if (
                        "summary.parquet" not in manifest.outputs
                        or not paths.table_path("summary").exists()
                    ):
                        agg_ok = False
                    else:
                        metric_col_map: tuple[tuple[str, str], ...] = (
                            ("demand_fulfillment_rate", "demand_fulfillment_rate"),
                            ("unmet_demand", "unmet_demand"),
                            ("transport_cost", "transport_cost"),
                            ("substitution_cost", "substitution_cost"),
                            ("retained_inventory", "retained_inventory"),
                            ("future_exposure", "future_exposure"),
                            ("social_cost", "social_cost"),
                        )
                        expected_sum_rows: list[dict[str, Any]] = []
                        for mech in emitted_mechs:
                            m_rows = [r for r in all_rep_rows if r["mechanism"] == mech]
                            if not m_rows:
                                continue
                            for rep_col, metric_name in metric_col_map:
                                ci = compute_confidence_interval(
                                    [float(r[rep_col]) for r in m_rows]
                                )
                                expected_sum_rows.append(
                                    {
                                        "mechanism": mech,
                                        "metric": metric_name,
                                        "mean": ci.mean,
                                        "std": ci.std,
                                        "ci_low": ci.ci_low,
                                        "ci_high": ci.ci_high,
                                        "n": ci.n,
                                        "ci_status": ci.ci_status,
                                    }
                                )
                        stored_sum = read_parquet_rows(paths.table_path("summary"))
                        s_ok, s_diff = _compare_table_rows(
                            stored_sum,
                            expected_sum_rows,
                            SUMMARY_SCHEMA,
                            ("mechanism", "metric"),
                        )
                        if not s_ok:
                            agg_ok = False
                            failures.append(
                                "summary.parquet disagrees with replicates.parquet reconstruction: "
                                f"{s_diff}."
                            )

                if "poa_pos.parquet" in expected_filenames:
                    if (
                        "poa_pos.parquet" not in manifest.outputs
                        or not paths.table_path("poa_pos").exists()
                    ):
                        agg_ok = False
                    else:
                        expected_poa_rows: list[dict[str, Any]] = []
                        for mech in emitted_mechs:
                            if mech not in ("M1", "M2"):
                                continue
                            m_rows = [r for r in all_rep_rows if r["mechanism"] == mech]
                            if not m_rows:
                                continue
                            poa_ci = compute_optional_confidence_interval(
                                [r["poa"] for r in m_rows]
                            )
                            pos_ci = compute_optional_confidence_interval(
                                [r["pos"] for r in m_rows]
                            )
                            gap_poa_ci = compute_optional_confidence_interval(
                                [r["poa_gap"] for r in m_rows]
                            )
                            gap_pos_ci = compute_optional_confidence_interval(
                                [r["pos_gap"] for r in m_rows]
                            )
                            ce_ci = compute_optional_confidence_interval(
                                [r["cooperation_efficiency"] for r in m_rows]
                            )
                            neq_ci = compute_confidence_interval(
                                [float(r["n_equilibria"]) for r in m_rows]
                            )
                            pure_rate = sum(1 for r in m_rows if int(r["n_equilibria"]) > 0) / len(
                                m_rows
                            )
                            kinds = {
                                r["metric_kind"] for r in m_rows if r["metric_kind"] is not None
                            }
                            metric_kind = next(iter(kinds)) if len(kinds) == 1 else "mixed"
                            if poa_ci is not None:
                                n_defined = poa_ci.n
                                poa_ci_status = poa_ci.ci_status
                            elif gap_poa_ci is not None:
                                n_defined = gap_poa_ci.n
                                poa_ci_status = gap_poa_ci.ci_status
                            else:
                                n_defined = 0
                                poa_ci_status = "insufficient_sample_n_lt_2"
                            expected_poa_rows.append(
                                {
                                    "mechanism": mech,
                                    "metric_kind": metric_kind,
                                    "poa": None if poa_ci is None else poa_ci.mean,
                                    "poa_std": None if poa_ci is None else poa_ci.std,
                                    "poa_ci_low": None if poa_ci is None else poa_ci.ci_low,
                                    "poa_ci_high": None if poa_ci is None else poa_ci.ci_high,
                                    "pos": None if pos_ci is None else pos_ci.mean,
                                    "pos_std": None if pos_ci is None else pos_ci.std,
                                    "pos_ci_low": None if pos_ci is None else pos_ci.ci_low,
                                    "pos_ci_high": None if pos_ci is None else pos_ci.ci_high,
                                    "absolute_gap": (
                                        None if gap_poa_ci is None else gap_poa_ci.mean
                                    ),
                                    "pos_gap": (None if gap_pos_ci is None else gap_pos_ci.mean),
                                    "cooperation_efficiency": (
                                        None if ce_ci is None else ce_ci.mean
                                    ),
                                    "cooperation_efficiency_ci_low": (
                                        None if ce_ci is None else ce_ci.ci_low
                                    ),
                                    "cooperation_efficiency_ci_high": (
                                        None if ce_ci is None else ce_ci.ci_high
                                    ),
                                    "n_equilibria": neq_ci.mean,
                                    "pure_equilibrium_rate": pure_rate,
                                    "n": n_defined,
                                    "n_total": len(m_rows),
                                    "ci_status": poa_ci_status,
                                }
                            )
                        stored_poa = read_parquet_rows(paths.table_path("poa_pos"))
                        p_ok, p_diff = _compare_table_rows(
                            stored_poa, expected_poa_rows, POA_POS_SCHEMA, ("mechanism",)
                        )
                        if not p_ok:
                            agg_ok = False
                            failures.append(
                                "poa_pos.parquet disagrees with replicates.parquet "
                                f"reconstruction: {p_diff}."
                            )
                checks["consistency:replicate_aggregates"] = agg_ok

        for derived_tbl in (
            "metrics.parquet",
            "profile_payoffs.parquet",
            "equilibria.parquet",
            "repeated_game.parquet",
            "sweeps.parquet",
        ):
            if derived_tbl in expected_filenames:
                hash_only_parts.append(derived_tbl)

        if loaded_snap is None:
            checks["consistency:snapshot"] = False
            failures.append(
                "Missing or invalid baseline_snapshot.json for snapshot consistency check."
            )
        else:
            snap_consistent, snap_errs = _verify_snapshot_consistency_from_tables(
                loaded_snap,
                config,
                manifest,
                paths,
                e1_summary=e1_snap_summary,
                e2_summary=e2_snap_summary,
            )
            checks["consistency:snapshot"] = snap_consistent
            if not snap_consistent:
                failures.extend(snap_errs)

        scope_segments = ["full SHA-256 hash verification"]
        if recomputed_parts:
            scope_segments.append(
                "mathematical recomputation from scratch of " + ", ".join(recomputed_parts)
            )
        consistency_notes: list[str] = []
        if "summary.parquet" in expected_filenames or "poa_pos.parquet" in expected_filenames:
            consistency_notes.append(
                "summary.parquet & poa_pos.parquet reconstructed from hash-verified "
                "replicates.parquet"
            )
        if loaded_snap is not None:
            consistency_notes.append("baseline_snapshot.json verified against verified summaries")
        if consistency_notes:
            scope_segments.append("; ".join(consistency_notes))
        if hash_only_parts:
            scope_segments.append(
                "hash-verified only (underlying draws/values not independently recomputed): "
                + ", ".join(hash_only_parts)
            )
        verified_scope = "; ".join(scope_segments)

    return RunVerificationResult(
        run_id=run_id,
        passed=all(checks.values()),
        checks=checks,
        failures=tuple(failures),
        verified_scope=verified_scope,
        hash_verified_artifacts=tuple(sorted(hash_verified)),
        recomputed_artifacts=tuple(sorted(recomputed)),
    )


class PublishedBundle(StrictModel):
    """Compact schema-validated JSON bundle exported for frontend consumption."""

    schema_version: str = PUBLISHED_SCHEMA_VERSION
    core_version: str
    run_id: str
    experiments: list[str]
    config_hash: str
    master_seed: int = Field(ge=0)
    monte_carlo_draws: int = Field(ge=0)
    n_hospitals: int = Field(ge=1)
    n_scenarios: int = Field(ge=1)
    mechanisms: list[MechanismCode]
    synthetic_data_notice: str = (
        "All results use synthetic scenario/inventory data. No real patient records."
    )
    clinical_boundary_notice: str = (
        "Simplified ABO/Rh strategic simulation only; not a clinical transfusion tool."
    )
    compatibility_summary: dict[str, Any] = Field(default_factory=dict)
    oracle_summary: dict[str, Any] = Field(default_factory=dict)
    summary: list[dict[str, Any]] = Field(default_factory=list)
    poa_pos: list[dict[str, Any]] = Field(default_factory=list)
    equilibria: list[dict[str, Any]] = Field(default_factory=list)
    metrics: list[dict[str, Any]] = Field(default_factory=list)
    repeated_game: list[dict[str, Any]] = Field(default_factory=list)
    sweeps: list[dict[str, Any]] = Field(default_factory=list)


def publish_run(
    run_id: str,
    *,
    output_root: Path = DEFAULT_RESULTS_DIR,
    out_path: Path | None = None,
) -> Path:
    """Validate run artifacts and export a compact schema-validated JSON bundle."""
    ver = verify_run(run_id, output_root=output_root)
    if not ver.passed:
        raise ValueError(
            f"Cannot publish run {run_id!r}; verification failed: {list(ver.failures)}"
        )

    paths = build_run_paths(output_root, run_id)
    manifest = load_manifest(paths.manifest_path)

    compat_summary: dict[str, Any] = {}
    if paths.table_path("compatibility").exists():
        c_rows = read_parquet_rows(paths.table_path("compatibility"))
        compat_summary = {
            "total_pairs": len(c_rows),
            "compatible_pairs": sum(1 for r in c_rows if r["compatible"]),
        }

    oracle_summary: dict[str, Any] = {}
    if paths.table_path("oracle_checks").exists():
        o_rows = read_parquet_rows(paths.table_path("oracle_checks"))
        oracle_summary = {
            "instances": len(o_rows),
            "max_abs_gap": max((int(r["abs_gap"]) for r in o_rows), default=0),
            "all_matched": all(bool(r["matched"]) for r in o_rows),
        }

    def _maybe_rows(name: str) -> list[dict[str, Any]]:
        tpath = paths.table_path(name)
        return read_parquet_rows(tpath) if tpath.exists() else []

    bundle = PublishedBundle(
        core_version=manifest.core_version,
        run_id=manifest.run_id,
        experiments=manifest.experiments,
        config_hash=manifest.config_hash,
        master_seed=manifest.master_seed,
        monte_carlo_draws=manifest.monte_carlo_draws,
        n_hospitals=manifest.n_hospitals,
        n_scenarios=manifest.n_scenarios,
        mechanisms=manifest.mechanisms,
        compatibility_summary=compat_summary,
        oracle_summary=oracle_summary,
        summary=_maybe_rows("summary"),
        poa_pos=_maybe_rows("poa_pos"),
        equilibria=_maybe_rows("equilibria"),
        metrics=_maybe_rows("metrics"),
        repeated_game=_maybe_rows("repeated_game"),
        sweeps=_maybe_rows("sweeps"),
    )
    target = paths.published_path if out_path is None else out_path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        json.dumps(
            bundle.model_dump(mode="json"), separators=(",", ":"), sort_keys=True, allow_nan=False
        ),
        encoding="utf-8",
    )
    return target
