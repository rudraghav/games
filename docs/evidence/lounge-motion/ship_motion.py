"""One authorized Games production release. Offline unless --ship is supplied."""
import argparse
import fcntl
import hashlib
import json
import os
import re
import secrets
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
WORKFLOW = ROOT / ".git/codex-workflow"
OPERATORS = ROOT.parent / "house-party-destinations/scripts"
BASE = "1a75c566335332b4267295d686f80c62d8148520"
BROWSER = "fc420a690c6717d972516991ed5258985bb86e0f"
PRIOR = "dpl_3zobXx1cHGBeQLrN4khba1iqtUff"
REVISION = "a92f6d3b7ce1"
RUNTIME = "6d5c3cd8d83ceb5f7380a7ef053f2e38f4bae4fad24bd548c185c3f4f9478980"
PROOFS = {
    "motion-check.log": "7cbd794a058fe50099ae7221cd69651beef7cd83e196962e5e2983426fde43fa",
    "party-realtime.log": "907e0d31d87e4df06427925e79de0164f17272dbff2ae2d0c58896dfa49c30e3",
    "remaining-games.log": "c22f90adf6a7661a8b5063422e4ac88bfce55e56d1a3da36ba33ae5e1382657c",
    "party-repairs.log": "0c29197980d3699e31aaa464168a44a07ef60e127e0dd79d456e87da2639130f",
}
HELPERS = {
    "party_preview.py": "58b7a3fb68e6f7dd3537f435327f513e1bd48d8a637251d673bea72311c0b18e",
    "release/release.py": "60df4377cb54a9e471ca1d5cadd5ce8aa06bdf4c12410e0baa08e9d154e3edfe",
    "release/houseparty13.py": "615d8d88cd0a455e2ed17139a91da571d2a95c3a06f3edbb13ea29c7b923edfe",
    "release/houseparty14.py": "0395cb0f9cf2bf44a44570c818e9ceb075eee918e1bf36c3fcd3c71d584120ba",
    "release/houseparty15.py": "a6906e66812c5762fa819f54ebe5c5ea8974f2873c743e3a09058f3990beb530",
}


def checked_files(folder, expected):
    for name, digest in expected.items():
        path = folder / name
        if path.resolve() != path or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise SystemExit("Reviewed release inputs differ. Check " + name)


# Only use the read helpers, guest check and CLI bootstrap of the previous releases.
checked_files(OPERATORS, HELPERS)
sys.path.insert(0, str(OPERATORS / "release"))
import houseparty15 as voice
from houseparty13 import HOME, PUBLIC, RECORDS, Stop, git, release, require, run, step
from houseparty14 import PROJECT, TEAM, previous

lounge = voice.lounge
PYTHON = ROOT / previous.PY
FIXED = "houseparty16"
ATTEMPT = RECORDS / f"{FIXED}-requested.json"
PUSH = RECORDS / f"{FIXED}-push.json"


def local_inputs():
    require(ROOT == Path("/Users/rudraghav/games/output/house-party-motion") and HOME == ROOT.parents[1],
            "Use the dedicated Games checkout.")
    checked_files(WORKFLOW, PROOFS)
    run(ROOT, "node", "-e",
        "require('node:fs').accessSync(require('@playwright/test').chromium.executablePath());")
    run(previous.SOURCE, "node", "-e",
        "require('node:fs').accessSync(require('@playwright/test').chromium.executablePath());")
    for report_id, groups in [
        ("6947e732c68b4b41b9fbdcb3d231bbd2", ["frontend"]),
        ("e1552e2421a5497cbf071495cdf7fa16", ["backend", "contracts", "tooling"]),
        ("3939daeb78bf40e48d906f64d7edd02b", ["migrations", "multiplayer"]),
        ("815ed2a00ee241e5886dafb5cdf5c5d9", ["tooling"]),
    ]:
        report = release.read_json(WORKFLOW / "reports" / f"verify-{report_id}.json")
        require(report["groups"] == groups and report["status"] == "passed" and report["source_stable"],
                "Review the local verification records.")
    for name in ("scripts/release/release.py", "scripts/cloud_preview.py", "backend/app/cloud_config.py",
                 "backend/app/db.py", "scripts/check_hosted_http.mjs"):
        require((ROOT / name).read_bytes() == (HOME / name).read_bytes(), "Local release helper changed.")
    link = release.read_json(RECORDS / "project.json")
    require(link["projectId"] == PROJECT and link["orgId"] == TEAM, "Wrong Vercel project.")
    for file in [HOME / ".env.cloud.local", HOME / ".env.release.local",
                 RECORDS / "personal-auth/auth.json", RECORDS / "preview-app-secret"]:
        require(file.is_file() and file.resolve() == file and file.stat().st_uid == os.getuid()
                and not file.stat().st_mode & 0o077, "Check personal Games file permissions.")
    proof = release.read_json(RECORDS / "houseparty15-e9403ca9f578-verified.json")
    require(proof["id"] == PRIOR and proof["sha"] == BASE and proof["alias"] == PUBLIC
            and proof["syntheticAudio"] is True, "Unexpected voice release baseline.")
    return proof["integrity"]


def candidate():
    pin = WORKFLOW / "motion-release.sha"
    require(pin.is_file() and pin.resolve() == pin and not pin.stat().st_mode & 0o077,
            "Missing reviewed Games commit.")
    sha = pin.read_text().strip()
    require(re.fullmatch("[a-f0-9]{40}", sha) and sha == git(ROOT, "rev-parse", "HEAD")
            and git(ROOT, "branch", "--show-current") == "lounge-motion"
            and git(ROOT, "rev-parse", "HEAD^") == BROWSER
            and git(ROOT, "rev-parse", "HEAD~3") == BASE
            and not git(ROOT, "status", "--porcelain"), "Motion checkout or approval changed.")
    require(git(ROOT, "log", "-1", "--format=%ae").lower() == release.owner_email(HOME),
            "Owner identity does not match.")
    return sha


def clean(root, sha):
    require(git(root, "rev-parse", "HEAD") == sha and git(root, "branch", "--show-current") == "main"
            and not git(root, "status", "--porcelain"), "Unexpected release checkout changes.")
    for flags in ((), ("--push",)):
        require(git(root, "remote", "get-url", *flags, "--all", "origin") == previous.REMOTE,
                "Wrong GitHub destination.")
    require(previous.EXCLUDED <= set((root / ".vercelignore").read_text().splitlines()),
            "Missing upload exclusions.")


def checkout(root, sha):
    git(root.parent, "clone", "--quiet", "--shared", "--no-checkout", str(ROOT), str(root))
    git(root, "remote", "set-url", "origin", previous.REMOTE)
    git(root, "switch", "-c", "main", sha)
    clean(root, sha)
    (root / ".vercel").mkdir(mode=0o700)
    (root / ".vercel/project.json").write_text(json.dumps({"projectId": PROJECT, "orgId": TEAM,
                                                         "projectName": "games"}))
    info = release.runtime(root, FIXED, "before")
    require(info["fingerprint"] == RUNTIME, "Release runtime differs from the tested app.")


def policy_gate():
    # The release is conditional on a fresh, isolated run. Never call the live migration operator.
    step("Checking recipient permissions in a temporary local PostgreSQL 17 database…")
    result = subprocess.run([PYTHON, "-B", "scripts/verify.py", "party-rls"], cwd=ROOT,
                            env=previous.ENV, timeout=900)
    require(result.returncode == 0, "Local role check failed. No push or deployment attempted.")


def verify_binding(client, deploy_id, sha):
    data = lounge.deployment(client, deploy_id)
    meta = data.get("meta") or {}
    require(meta.get("githubCommitSha") == sha == meta.get("releaseSourceSha")
            and meta.get("releaseBranch") == "main" and data["regions"] == release.REGIONS
            and data["readyState"] == "READY", "Unexpected deployment source, status or region.")
    require(lounge.alias(client) == deploy_id and voice.domains(client, deploy_id),
            "Production domain does not point to the expected deployment.")
    return data


def baseline(client):
    build = verify_binding(client, PRIOR, BASE)
    job = voice.assignment(client)
    require(job.get("jobStatus") not in ("pending", "running", "in-progress", "queued")
            and job.get("toDeploymentId") in (None, PRIOR), "Check pending domain assignments.")
    entries = voice.settings(client)
    require(voice.TYPES.keys() <= entries.keys()
            and all(int(stamp[1]) <= int(build.get("createdAt") or build["created"]) for stamp in entries.values()),
            "LiveKit settings are missing or pending settings have changed.")
    return entries


def cli(root, env, sha, *, dry):
    args = ["--dry"] if dry else ["--archive=tgz"]
    return json.loads(run(root, *release.VERCEL_CLI, "deploy", "--yes", *args, "--prod",
                          "--scope", "rudraghavs-projects", "--global-config", str(RECORDS / "personal-auth"),
                          "--meta", "releaseSourceSha=" + sha, "--meta", "githubCommitSha=" + sha,
                          "--meta", "releaseBranch=main", "--json", env=env, timeout=1500))


def prepare_upload(root, env, sha, sri):
    step("Verifying the signed LiveKit SDK, license and Vercel file list…")
    signature = run(root, "node", "scripts/install_party_voice.mjs")
    files = voice.assets(root)
    require(signature == sri == voice.integrity(files[voice.BUNDLE]), "The signed SDK no longer matches production.")
    listing = cli(root, env, sha, dry=True)["files"]
    voice.check_upload(listing, files)
    names = {f["path"].removeprefix("./") for f in listing}
    require({"vercel.json", "backend/main.py", "apps/web/src/features/lounge/world/PartyFloor.tsx"} <= names
            and not any(p.startswith(("docs/evidence/", "output/", ".claude/", "generated_images/")) for p in names),
            "Unexpected Vercel upload boundary.")
    clean(root, sha)
    return files


def save_local(root, prefix, name, local_prefix=None):
    src = release.record(root, local_prefix or prefix, name)
    release.write_private(HOME, release.record(HOME, prefix, name), src.read_text(), replace=False)


def already_pushed(remote, sha):
    require(not PUSH.is_symlink(), "Unexpected push record.")
    if PUSH.exists():
        require(release.read_json(PUSH) == {"base": BASE, "sha": sha}, "Previous push needs review.")
        current = remote("ls-remote", "--exit-code", previous.REMOTE, "refs/heads/main").split()
        if current == [sha, "refs/heads/main"]:
            return True
    previous.require_remote(remote, BASE)
    return False


def pushed(root, remote, sha):
    if already_pushed(remote, sha):
        step("Verified the previous push of this exact commit. Continuing without another push.")
    else:
        refspec = sha + ":refs/heads/main"
        remote("push", "--dry-run", "origin", refspec)
        clean(root, sha)
        if not PUSH.exists():
            release.write_json(HOME, PUSH, {"base": BASE, "sha": sha}, replace=False)
        step("Fast-forwarding personal Games main to " + sha[:12] + "…")
        remote("push", "origin", refspec)
    previous.require_remote(remote, sha)
    remote("fetch", "--no-tags", "origin", "refs/heads/main:refs/remotes/origin/main")
    require(git(root, "rev-parse", "origin/main") == sha, "Remote tracking commit is unexpected.")


def deploy_once(root, env, prefix, sha):
    require(not ATTEMPT.exists() and not ATTEMPT.is_symlink(), "A deployment was already requested. Inspect it first.")
    started = json.loads(run(root, PYTHON, "-B", "scripts/release/release.py", "start", "--prefix", prefix,
                             env={**previous.ENV, release.OWNER_ENV: release.owner_email(HOME)}))
    require(started["applicationCommit"] == sha, "Release head changed.")
    for name in ("application-sha", "release-start"):
        save_local(root, prefix, name)
    release.write_json(HOME, ATTEMPT, {"prefix": prefix, "sha": sha, "prior": PRIOR}, replace=False)
    step("Requesting one Games production deployment…")
    response = cli(root, env, sha, dry=False)
    deployment = response.get("deployment", response)["id"]
    require(re.fullmatch(r"dpl_[A-Za-z0-9]+", deployment) and deployment != PRIOR, "Unconfirmed deployment ID.")
    lounge.marker(prefix, "deployment-current-private", {"id": deployment})
    step("Production build returned " + deployment + ". Checking the public address…")
    return deployment


def verify_live(client, root, env, prefix, sha, deployment, files, settings):
    deadline = time.monotonic() + 180
    while True:
        current = lounge.alias(client)
        require(current in (PRIOR, deployment), "Another release is serving Games.")
        if current == deployment and voice.domains(client, deployment):
            break
        require(time.monotonic() < deadline, "Timed out waiting for the public Games alias.")
        time.sleep(3)
    verify_binding(client, deployment, sha)
    require(voice.settings(client) == settings, "Review changes to production settings.")
    lounge.marker(prefix, "rollout", {"id": deployment, "sha": sha, "alias": PUBLIC, "region": "bom1"})
    step("Checking the public SDK, license, catalogue and game assets…")
    voice.check_assets(PUBLIC, files)
    hosted = dict(previous.ENV, GAMES_TEST_URL=PUBLIC)
    run(ROOT, "node", "scripts/check_hosted_http.mjs", env=hosted, timeout=240)
    lounge.guest(True)
    step("Checking the hosted games, private views and the Tarot spread…")
    result = run(ROOT, "node", "node_modules/@playwright/test/cli.js", "test", "tests/browser/hosted.spec.ts",
                 "--project=desktop", "--workers=1", "--trace=off", "--reporter=list", "--output",
                 root.parent / "results", env=hosted, timeout=1200)
    require(re.search(r"(?m)^\s*1 passed\b", result), "The hosted browser check did not complete.")
    qa = lounge.helper(prefix, "qa", env)
    require(qa["activeMemberships"] == 0 and set(qa["qaRoomsByStatus"]) <= {"closed"},
            "Check hosted test rooms and memberships.")
    after = lounge.helper(prefix, "owner", env, "after")
    require(after["alembicHead"] == REVISION and after["permanentGoogleAccount"], "Schema or owner changed.")
    release.runtime(root, FIXED, "after")
    save_local(root, prefix, "runtime-after.json", FIXED)
    verify_binding(client, deployment, sha)
    require(voice.settings(client) == settings, "Production settings changed during verification.")
    lounge.helper(prefix, "logs", env)
    lounge.marker(prefix, "verified", {"id": deployment, "sha": sha, "prior": PRIOR, "alias": PUBLIC,
                                     "zones": lounge.ZONES, "signedVoiceAssets": True,
                                     "microphonesTested": False, "revision": REVISION})
    step(f"Verified all five lounges, games and signed voice files • {sha} • {deployment} • {PUBLIC}/lounge")


def publish(root, env, sha, sri):
    prefix = FIXED + "-" + secrets.token_hex(6)
    step("Private Games verification record • " + prefix)
    with lounge.production_client(env) as client:
        remote = previous.github(root, interactive=True)
        already_pushed(remote, sha)
        step("Checking the previous production build, settings and migration…")
        settings = baseline(client)
        before = lounge.helper(prefix, "owner", env, "before")
        require(before["alembicHead"] == REVISION and before["permanentGoogleAccount"],
                "Expected the installed recipient policy and permanent owner. No database changes made.")
        save_local(root, prefix, "runtime-before.json", FIXED)
        files = prepare_upload(root, env, sha, sri)
    with lounge.production_client(env) as client:
        require(baseline(client) == settings and voice.assets(root) == files, "Release inputs changed.")
        require(candidate() == sha, "Source changed after the local checks.")
        pushed(root, remote, sha)
        require(baseline(client) == settings and voice.assets(root) == files, "Production or SDK changed.")
        clean(root, sha)
        previous.require_remote(remote, sha)
        deployment = deploy_once(root, env, prefix, sha)
    # Re-read the personal session after the build. The CLI can refresh it.
    with lounge.production_client(env) as client:
        verify_live(client, root, env, prefix, sha, deployment, files, settings)


def execute(ship):
    sha = candidate()
    sri = local_inputs()
    step("Verified local browser results, database receipt and source • " + sha)
    if ship:
        require(not ATTEMPT.exists() and not ATTEMPT.is_symlink(),
                "This release has already requested a deployment. Inspect it before any retry.")
        policy_gate()
        require(candidate() == sha, "Source changed during the local role check.")
    with tempfile.TemporaryDirectory(prefix="games-release-", dir="/tmp") as folder:
        work = Path(folder).resolve()
        previous.prepare_vercel(work)
        root = work / "games"
        step("Preparing a clean Games checkout and comparing runtime files…")
        checkout(root, sha)
        if not ship:
            step("Offline checks passed. No remote or database access.")
            return
        publish(root, previous.provider_env(root), sha, sri)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ship", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    try:
        with (WORKFLOW / "motion-release.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            execute(args.ship)
    except (Exception, KeyboardInterrupt) as error:
        if ATTEMPT.exists():
            step("A production request was recorded. Traffic may have switched. Inspect the deployment before retrying.")
        elif PUSH.exists():
            step("Check GitHub main. No deployment request recorded. Resuming checks will verify the exact commit.")
        reason = str(error) if isinstance(error, Stop) else type(error).__name__ + ". Private details withheld."
        raise SystemExit("Stopped. " + reason) from None


if __name__ == "__main__":
    main()
