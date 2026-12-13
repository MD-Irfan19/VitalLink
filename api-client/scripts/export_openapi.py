"""Deterministically export or verify ``api-client/openapi.json`` from FastAPI."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

_REPO_ROOT = Path(__file__).resolve().parents[2]
_API_DIR = _REPO_ROOT / "api"
if str(_API_DIR) not in sys.path:
    sys.path.insert(0, str(_API_DIR))

from app.main import create_app  # noqa: E402

_SNAPSHOT_PATH = _REPO_ROOT / "api-client" / "openapi.json"


def _canonical_openapi_json() -> tuple[dict[str, object], str]:
    app = create_app()
    spec = app.openapi()
    text = json.dumps(spec, indent=2, sort_keys=True) + "\n"
    return spec, text


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Export or verify FastAPI OpenAPI snapshot.")
    parser.add_argument(
        "--check",
        action="store_true",
        help="Fail with non-zero exit code if api-client/openapi.json is missing or stale.",
    )
    parser.add_argument(
        "--snapshot",
        type=Path,
        default=_SNAPSHOT_PATH,
        help="Path to the OpenAPI snapshot file to write or verify.",
    )
    args = parser.parse_args(argv)

    snapshot_path: Path = args.snapshot
    spec, expected_text = _canonical_openapi_json()

    if args.check:
        if not snapshot_path.is_file():
            print(f"ERROR: OpenAPI snapshot not found: {snapshot_path}", file=sys.stderr)
            return 1
        actual_raw = snapshot_path.read_text(encoding="utf-8")
        try:
            actual_obj = json.loads(actual_raw)
        except json.JSONDecodeError as exc:
            print(f"ERROR: Invalid JSON in {snapshot_path}: {exc}", file=sys.stderr)
            return 1
        if actual_obj != spec or actual_raw.replace("\r\n", "\n") != expected_text:
            print(
                "ERROR: api-client/openapi.json is stale. Run "
                "'npm run generate:openapi && npm run generate:types' inside api-client/.",
                file=sys.stderr,
            )
            return 1
        print("OK: api-client/openapi.json matches create_app().openapi().")
        return 0

    snapshot_path.parent.mkdir(parents=True, exist_ok=True)
    snapshot_path.write_text(expected_text, encoding="utf-8", newline="\n")
    print(f"Wrote deterministic OpenAPI snapshot to {snapshot_path}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
