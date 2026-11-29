#!/usr/bin/env python3
"""Production release checks for Games. Read-only against production; never deploys.

Every record goes to the ignored `.vercel/<prefix>-*.json` with owner-only
permissions. Failures print a summary only: credentials, tokens, cookies,
database URLs and private rows are never printed. See docs/DEPLOYMENT.md.

  start    record the release commit and start time (before the deploy)
  runtime  fingerprint the runtime files (--phase before|after)
  owner    fingerprint the owner's account, profile, rooms and memberships (--phase before|after)
  inspect  check the production alias serves the release commit
  logs     count runtime errors/warnings and 5xx requests since the start
  qa       read back the release's test rooms (read-only)

`owner`, `inspect` and `qa` need the backend environment: run them with
backend/.venv/bin/python. The owner's email comes from GAMES_RELEASE_OWNER_EMAIL
or the ignored, owner-only `.env.release.local`; it is never hard-coded or printed.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PRODUCTION_HOST = "games-seven-black.vercel.app"
PROJECT_ID = "prj_ktWnIpFSa7waRIO8gm7dQrkAB6Za"
REGIONS = ["bom1"]
VERCEL_CLI = ["pnpm", "dlx", "vercel@65.8.0"]
VERCEL_SCOPE = ["--scope", "rudraghavs-projects", "--global-config", ".vercel/personal-auth"]
OWNER_ENV = "GAMES_RELEASE_OWNER_EMAIL"
OWNER_FILE = ".env.release.local"
NEXT_ENV = "apps/web/next-env.d.ts"
PREFIX = re.compile(r"[a-z0-9][a-z0-9-]{0,47}")

# The runtime fingerprint: what the deployment builds and serves.
RUNTIME_PREFIXES = ("apps/web/", "backend/app/", "packages/ui/", "packages/api-client/")
RUNTIME_FILES = frozenset({"package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "vercel.json",
                           "backend/main.py", "backend/pyproject.toml", "backend/uv.lock"})
SKIP_SUFFIXES = (".md", ".test.tsx", ".stories.tsx")
SKIP_PREFIXES = ("apps/web/src/stories/", "apps/web/src/tests/", "backend/tests/", "backend/alembic/")


class ReleaseError(Exception):
    """A failure whose message is written here and safe to print."""


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("start", "runtime", "owner", "inspect", "logs", "qa"):
        command = commands.add_parser(name)
        command.add_argument("--prefix", required=True, type=prefix,
                             help="Release name, e.g. batch4: lowercase letters, digits and dashes")
        if name in ("runtime", "owner"):
            command.add_argument("--phase", required=True, choices=("before", "after"))
            command.add_argument("--replace", action="store_true",
                                 help="Retake an existing before snapshot")
    return parser


def prefix(value: str) -> str:
    if not PREFIX.fullmatch(value):
        raise argparse.ArgumentTypeError("use 1-48 lowercase letters, digits and dashes, starting with a letter or digit")
    return value


def git(root: Path, *args: str) -> str:
    result = subprocess.run(["git", *args], cwd=root, capture_output=True, text=True)
    if result.returncode:
        raise ReleaseError("A git command failed: git " + " ".join(args[:2]))
    return result.stdout


def record(root: Path, release: str, name: str) -> Path:
    return root / ".vercel" / f"{release}-{name}"


def write_private(root: Path, path: Path, content: str, *, replace: bool = True) -> None:
    """Write an owner-only file inside the ignored .vercel folder."""
    if path.parent != root / ".vercel":
        raise ReleaseError("Release records live directly in .vercel")
    path.parent.mkdir(mode=0o700, exist_ok=True)
    relative = str(path.relative_to(root))
    if subprocess.run(["git", "check-ignore", "-q", relative], cwd=root).returncode != 0:
        raise ReleaseError(f"{relative} is not ignored by Git; refusing to write a release record")
    if path.is_symlink():
        raise ReleaseError(f"{relative} must not be a symlink")
    if path.exists() and not replace:
        raise ReleaseError(f"{relative} exists; pass --replace to retake it, or use a new --prefix")
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w") as handle:
        handle.write(content)
    path.chmod(0o600)


def write_json(root: Path, path: Path, value: object, *, replace: bool = True) -> None:
    write_private(root, path, json.dumps(value, indent=2, default=str) + "\n", replace=replace)


def read_json(path: Path) -> dict:
    if not path.is_file():
        raise ReleaseError(f"Missing release record .vercel/{path.name}; run the earlier step first")
    return json.loads(path.read_text())


def read_text(path: Path) -> str:
    if not path.is_file():
        raise ReleaseError(f"Missing release record .vercel/{path.name}; run `start` first")
    return path.read_text().strip()


def owner_email(root: Path) -> str:
    value = os.environ.get(OWNER_ENV, "").strip()
    path = root / OWNER_FILE
    if not value and path.is_file() and not path.is_symlink():
        if path.stat().st_mode & 0o077:
            raise ReleaseError(f"{OWNER_FILE} must be readable only by its owner (chmod 600)")
        for line in path.read_text().splitlines():
            name, _, raw = line.partition("=")
            if name.strip() == OWNER_ENV:
                value = raw.strip().strip('"').strip("'")
    if "@" not in value:
        raise ReleaseError(f"Set {OWNER_ENV} in the environment or in the ignored {OWNER_FILE}")
    return value.lower()


def digest(value: object) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, default=str, separators=(",", ":")).encode()).hexdigest()


def now() -> str:
    return datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


# start ---------------------------------------------------------------------

def start(root: Path, release: str) -> dict:
    if git(root, "status", "--porcelain", "--untracked-files=no").strip():
        raise ReleaseError("Tracked files differ from HEAD; commit or restore them before the release starts")
    sha = git(root, "rev-parse", "HEAD").strip()
    if git(root, "rev-parse", "origin/main").strip() != sha:
        raise ReleaseError("HEAD is not origin/main; push the release commit first")
    if git(root, "log", "-1", "--format=%ae").strip().lower() != owner_email(root):
        raise ReleaseError("The release commit's author is not the owner identity; Vercel's author gate would block it")
    started = now()
    write_private(root, record(root, release, "application-sha"), sha + "\n", replace=False)
    write_private(root, record(root, release, "release-start"), started + "\n", replace=False)
    return {"applicationCommit": sha, "start": started}


# runtime -------------------------------------------------------------------

def runtime_files(root: Path) -> list[str]:
    """Tracked and untracked, not ignored, files the deployment builds or serves."""
    listed = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
                            cwd=root, capture_output=True, check=True).stdout
    names = []
    for raw in listed.split(b"\0"):
        name = raw.decode()
        if not name or not (root / name).is_file():
            continue
        if name.endswith(SKIP_SUFFIXES) or name.startswith(SKIP_PREFIXES):
            continue
        if name.startswith(RUNTIME_PREFIXES) or name in RUNTIME_FILES:
            names.append(name)
    return sorted(set(names))


def next_env_guard(root: Path) -> None:
    """The dev server rewrites next-env.d.ts; a before snapshot of that copy cannot match."""
    if subprocess.run(["git", "diff", "--quiet", "HEAD", "--", NEXT_ENV], cwd=root).returncode != 0:
        raise ReleaseError(f"{NEXT_ENV} differs from HEAD (the dev server rewrites it); "
                           f"run `git restore {NEXT_ENV}` and retake the before snapshot")


def runtime(root: Path, release: str, phase: str, *, replace: bool = False) -> dict:
    if phase == "before":
        next_env_guard(root)
    files = {name: hashlib.sha256((root / name).read_bytes()).hexdigest() for name in runtime_files(root)}
    fingerprint = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
    write_json(root, record(root, release, f"runtime-{phase}.json"),
               {"checkedAt": now(), "fingerprint": fingerprint, "files": files},
               replace=replace or phase == "after")
    summary = {"phase": phase, "runtimeFiles": len(files), "fingerprint": fingerprint}
    if phase == "after":
        before = read_json(record(root, release, "runtime-before.json"))
        if before["fingerprint"] != fingerprint:
            old = before["files"]
            changed = sorted(name for name in old.keys() | files.keys() if old.get(name) != files.get(name))
            summary["changed"] = changed[:50]
            print(json.dumps(summary))
            raise ReleaseError(f"Runtime files changed since the before snapshot: {len(changed)} file(s)")
    return summary


# owner ---------------------------------------------------------------------

def backend_engine(root: Path):
    sys.path.insert(0, str(root / "backend"))
    from app.cloud_config import CloudConfig
    from app.db import connection_args
    from sqlalchemy import create_engine
    from sqlalchemy.pool import NullPool

    url = CloudConfig.read(root / ".env.cloud.local").database_url(migration=True)
    return create_engine(url, poolclass=NullPool, connect_args=connection_args(url))


def owner(root: Path, release: str, phase: str, *, replace: bool = False) -> dict:
    email = owner_email(root)
    engine = backend_engine(root)
    from app.cloud_config import PREVIEW_REF
    from sqlalchemy import text

    try:
        with engine.connect() as connection:
            def rows(query: str, **values: object) -> list[dict]:
                return [dict(row) for row in connection.execute(text(query), values).mappings().all()]

            account = rows("select id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous "
                           "from auth.users where lower(email) = :email", email=email)
            if len(account) != 1:
                raise ReleaseError("Expected exactly one owner account")
            uid = str(account[0]["id"])
            groups = {
                "account": account,
                "profile": rows("select * from games.profiles where id = :id", id=uid),
                "rooms": rows("select * from games.rooms where owner_id = :id order by id", id=uid),
                "memberships": rows("select room_id, user_id, ready, seated, active, joined_at "
                                    "from games.room_members where user_id = :id order by room_id", id=uid),
                "identities": rows("select id, provider, provider_id, user_id from auth.identities "
                                   "where user_id = :id order by id", id=uid),
            }
            head = connection.scalar(text("select version_num from public.alembic_version"))
    finally:
        engine.dispose()
    result = {
        "checkedAt": now(), "project": PREVIEW_REF, "alembicHead": head,
        "counts": {"profile": len(groups["profile"]), "ownedRooms": len(groups["rooms"]),
                   "memberships": len(groups["memberships"]), "identities": len(groups["identities"])},
        "permanentGoogleAccount": not account[0]["is_anonymous"]
        and any(item["provider"] == "google" for item in groups["identities"]),
        "fingerprints": {name: digest(value) for name, value in groups.items()},
    }
    write_json(root, record(root, release, f"owner-{phase}.json"), result, replace=replace or phase == "after")
    if phase == "after":
        before = read_json(record(root, release, "owner-before.json"))
        if before["fingerprints"] != result["fingerprints"]:
            changed = sorted(name for name, value in result["fingerprints"].items()
                             if before["fingerprints"].get(name) != value)
            raise ReleaseError("Owner records changed during the release: " + ", ".join(changed))
    return result


# inspect -------------------------------------------------------------------

def inspect(root: Path, release: str) -> dict:
    import httpx

    expected = read_text(record(root, release, "application-sha"))
    link = json.loads((root / ".vercel/project.json").read_text())
    if link.get("projectId") != PROJECT_ID:
        raise ReleaseError("The linked Vercel project is not the personal Games project")
    token = json.loads((root / ".vercel/personal-auth/auth.json").read_text())["token"]
    params = {"teamId": link["orgId"]}
    with httpx.Client(base_url="https://api.vercel.com", headers={"Authorization": "Bearer " + token},
                      timeout=30) as client:
        response = client.get(f"/v4/aliases/{PRODUCTION_HOST}", params=params)
        response.raise_for_status()
        alias = response.json()
        deployment_id = alias.get("deploymentId") or alias.get("deployment", {}).get("id")
        response = client.get(f"/v13/deployments/{deployment_id}", params=params)
        response.raise_for_status()
        deployment = response.json()
    meta = deployment.get("meta", {})
    checks = {
        "project": deployment.get("projectId") == PROJECT_ID,
        "production": deployment.get("target") == "production",
        "ready": deployment.get("readyState") == "READY",
        "bothSourceMetadataFieldsMatch": meta.get("githubCommitSha") == expected == meta.get("releaseSourceSha"),
        "branch": meta.get("releaseBranch") == "main",
        "region": deployment.get("regions") == REGIONS,
        "alias": PRODUCTION_HOST in deployment.get("alias", []) and deployment_id == deployment.get("id"),
    }
    write_json(root, record(root, release, "deployment-current-private.json"), deployment)
    result = {"checkedAt": now(), "id": deployment.get("id"), "target": deployment.get("target"),
              "readyState": deployment.get("readyState"), "regions": deployment.get("regions"),
              "alias": f"https://{PRODUCTION_HOST}", "applicationCommit": expected, "checks": checks}
    write_json(root, record(root, release, "rollout.json"), result)
    failed = [name for name, passed in checks.items() if not passed]
    if failed:
        raise ReleaseError("Production deployment check failed: " + ", ".join(failed))
    return result


# logs ----------------------------------------------------------------------

def logs(root: Path, release: str) -> dict:
    deployment = read_json(record(root, release, "deployment-current-private.json"))
    started = read_text(record(root, release, "release-start"))
    result: dict = {"start": started, "end": now()}
    for kind, query in (("runtime", "level:(error OR fatal OR warning)"), ("requests", "httpStatus >= 500")):
        command = [*VERCEL_CLI, "logs", kind, "--deployment", deployment["id"], "--since", started,
                   "--until", result["end"], "--limit", "10000", "--query", query, "--json", *VERCEL_SCOPE]
        output = subprocess.run(command, cwd=root, capture_output=True, text=True)
        if output.returncode:
            raise ReleaseError(f"The Vercel {kind} log query failed; raw output suppressed")
        lines = [json.loads(line) for line in output.stdout.splitlines() if line.startswith("{")]
        summaries = [line for line in lines if line.get("type") == "summary"]
        if len(summaries) != 1:
            raise ReleaseError(f"The {kind} log query returned no single summary")
        if summaries[0]["pagination"]["hasMore"] or summaries[0]["excludedIntervals"]:
            raise ReleaseError(f"The {kind} log query is incomplete (more pages or excluded intervals)")
        count = sum(summary.get("recordsReturned", 0) for summary in summaries)
        result[kind] = {"count": count, "summaries": summaries}
        if count:
            write_private(root, record(root, release, f"{kind}-records-private.json"), json.dumps(lines))
    write_json(root, record(root, release, "log-summary.json"), result)
    if result["runtime"]["count"] or result["requests"]["count"]:
        raise ReleaseError("Logs are not empty; investigate the private records in .vercel")
    return result


# qa ------------------------------------------------------------------------

def qa(root: Path, release: str) -> dict:
    started = datetime.fromisoformat(read_text(record(root, release, "release-start")).replace("Z", "+00:00"))
    engine = backend_engine(root)
    from sqlalchemy import text

    try:
        with engine.connect() as connection:
            connection.execute(text("SET TRANSACTION READ ONLY"))
            since = {"start": started.timestamp()}
            by_status = connection.execute(text(
                "select r.status, count(*) as n from games.rooms r join games.profiles p on p.id = r.owner_id "
                "where r.created_at >= :start and p.created_at >= :start group by r.status"), since).mappings().all()
            active = connection.scalar(text(
                "select count(*) from games.room_members m join games.rooms r on r.id = m.room_id "
                "join games.profiles p on p.id = r.owner_id "
                "where m.active and r.created_at >= :start and p.created_at >= :start"), since)
    finally:
        engine.dispose()
    result = {"checkedAt": now(), "qaRoomsByStatus": {row["status"]: row["n"] for row in by_status},
              "activeMemberships": active, "readOnly": True}
    write_json(root, record(root, release, "qa-readback.json"), result)
    return result


def main(argv: list[str] | None = None, root: Path = ROOT) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "start":
            result = start(root, args.prefix)
        elif args.command == "runtime":
            result = runtime(root, args.prefix, args.phase, replace=args.replace)
        elif args.command == "owner":
            result = owner(root, args.prefix, args.phase, replace=args.replace)
        else:
            result = {"inspect": inspect, "logs": logs, "qa": qa}[args.command](root, args.prefix)
    except ReleaseError as error:
        print(f"{args.command} failed: {error}", file=sys.stderr)
        return 1
    except Exception as error:  # noqa: BLE001  (summarise; never print credentials or rows)
        print(f"{args.command} failed ({type(error).__name__}); credentials and private rows suppressed.",
              file=sys.stderr)
        return 1
    print(json.dumps(result, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
