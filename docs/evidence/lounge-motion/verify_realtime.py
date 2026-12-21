"""Guarded Games-only migration and synthetic delivery check. Default mode is offline."""
import argparse
import hashlib
import json
import os
import re
import secrets
import select
import signal
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from dataclasses import asdict, dataclass
from pathlib import Path
from uuid import UUID, uuid4

from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.runtime.migration import MigrationStep
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, delete, select as query, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(HERE), str(ROOT / "backend")]
import check_motion as qa
from app.cloud_config import CloudConfig, PREVIEW_REF
from app.db import connection_args
from app.models import LoungeBlock, Member, PartyPresence, Profile, Room
from app.rooms.repository import Repository

PREVIOUS = "7c93f0b21e46"
REVISION = "a92f6d3b7ce1"
EXPECTED = "3b640a262c9e51b4c2674f25f3b5d892e92c81cb7fb0068cc42e81a3d21d58bb"
RECEIPTS = ROOT / ".git/codex-workflow"
RECOVERY = RECEIPTS / "party-realtime-cleanup.json"
PROJECT = ROOT.parents[1]
NODE = HERE / "probe_party.cjs"
SENDER = "games.notify_party_change(text,text,text,text[])"
RECEIVER = "games.party_hint_receiver(text)"


class Stop(Exception):
    """Only messages constructed by this operator are safe to display."""


def require(condition, message):
    if not condition:
        raise Stop(message)


def report(message):
    print(message, flush=True)
    qa.note(message)


def revision():
    scripts = ScriptDirectory(str(ROOT / "backend/alembic"))
    item = scripts.get_revision(REVISION)
    require(item and scripts.get_heads() == [REVISION] and item.down_revision == PREVIOUS
            and hashlib.sha256(Path(item.path).read_bytes()).hexdigest() == EXPECTED,
            "The reviewed revision changed. Stopping.")
    return scripts, item


def steps(heads, context):
    require(heads == (PREVIOUS,), "Unexpected migration predecessor.")
    scripts, item = revision()
    return [MigrationStep.upgrade_from_script(scripts.revision_map, item)]


def head(conn):
    heads = conn.execute(text("SELECT version_num FROM public.alembic_version")).scalars().all()
    require(heads in ([PREVIOUS], [REVISION]), "Unexpected Games schema revision.")
    return heads[0]


def check_access(conn):
    policy = conn.execute(text("""
        SELECT cmd, roles::text[] AS roles, qual, with_check FROM pg_policies
        WHERE schemaname='realtime' AND tablename='messages' AND policyname='games_party_receivers'
    """)).one()
    require(policy.cmd == "SELECT" and policy.roles == ["authenticated"] and
            "party_hint_receiver" in policy.qual and "broadcast" in policy.qual
            and policy.with_check is None, "Unexpected party read policy.")
    for role in ("authenticated", "anon"):
        row = conn.execute(text("""
            SELECT has_function_privilege(:role, :sender, 'EXECUTE'),
                   has_function_privilege(:role, :receiver, 'EXECUTE'),
                   has_table_privilege(:role, 'games.party_presence', 'SELECT')
        """), {"role": role, "sender": SENDER, "receiver": RECEIVER}).one()
        require(tuple(row) == (False, role == "authenticated", False),
                "Unexpected guest execution or table privileges.")


def install(engine):
    # One short transaction. Locks cannot wait behind a busy live table, and
    # unexpected grants or a failed postcondition abort the entire revision.
    with engine.begin() as conn:
        conn.exec_driver_sql("SET LOCAL lock_timeout = '1500ms'")
        conn.exec_driver_sql("SET LOCAL statement_timeout = '8s'")
        require(conn.scalar(text("SELECT pg_try_advisory_xact_lock(21417286, 16)")), "Check already active.")
        require(conn.scalar(text("""
            SELECT current_database()='postgres' AND current_user='postgres'
              AND to_regprocedure('auth.uid()') IS NOT NULL
              AND to_regprocedure('realtime.topic()') IS NOT NULL
              AND to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NOT NULL
              AND (SELECT relrowsecurity FROM pg_class WHERE oid='realtime.messages'::regclass)
              AND (SELECT count(*) = 17 AND bool_and(relrowsecurity)
                   FROM pg_class WHERE relnamespace='games'::regnamespace AND relkind='r')
        """)), "Unexpected Games database or Realtime prerequisites.")
        current = head(conn)
        if current == PREVIOUS:
            require(conn.scalar(text("""
                SELECT to_regprocedure(:sender) IS NULL AND to_regprocedure(:receiver) IS NULL
            """), {"sender": SENDER, "receiver": RECEIVER}), "Unexpected existing helper.")
            ctx = MigrationContext.configure(conn, opts={"version_table_schema": "public", "fn": steps})
            with Operations.context(ctx):
                ctx.run_migrations()
        require(head(conn) == REVISION, "Wrong resulting revision.")
        check_access(conn)
    report(("Applied" if current == PREVIOUS else "Already installed") +
           " • a92f6d3b7ce1 • recipient privileges verified.")


def db_time(db):
    return db.scalar(text("SELECT EXTRACT(epoch FROM clock_timestamp())::float8"))


@dataclass(frozen=True)
class Fixture:
    room: str
    host: str
    guest: str
    control: str
    marker: str

    @property
    def people(self):
        return (self.host, self.guest, self.control)

    def validate(self):
        ids = (*self.people, self.room)
        require(len(set(ids)) == 4 and all(str(UUID(uid)) == uid for uid in ids)
                and re.fullmatch(r"qa-[0-9a-f]{24}", self.marker), "Invalid synthetic fixture identity.")

    def seed(self, db):
        self.validate()
        db.add_all(Profile(id=uid, name=self.marker, avatar=0) for uid in self.people)
        db.flush()
        # A locked unlisted room without an actionable invite or discoverable code.
        db.add(Room(id=self.room, code="!" + secrets.token_hex(4)[:7], name=self.marker,
                    owner_id=self.host, game_id="uno", capacity=3, party_zone="garden",
                    party_locked=True, watchable=False, invite_hash=secrets.token_hex(32),
                    invite_ciphertext=secrets.token_hex(32)))
        db.flush()
        db.add_all(Member(room_id=self.room, user_id=uid) for uid in (self.host, self.guest))

    def pulse(self, db, step):
        now = db_time(db)
        repo = Repository(db)
        for index, user in enumerate(self.people):
            result = repo.record_party_position(
                PartyPresence(room_id=self.room, user_id=user, x=float(step if not index else index),
                              z=0.0, seen_at=now),
                now-10, voice_id=None, voice_cutoff=now-2,
            )
            if not index:
                require(result in ("motion", "interaction"), "Sender movement was not recorded.")
        # Deliberately include a blocked and then removed listener. The SQL
        # must recheck both even if an earlier application snapshot was stale.
        if step == 3:
            db.add(LoungeBlock(blocker_id=self.guest, blocked_id=self.host))
        if step == 4:
            db.delete(db.get(LoungeBlock, (self.guest, self.host)))
            db.get(Member, (self.room, self.guest)).active = False
        db.flush()
        repo.notify_party_change(self.room, "garden", self.host, [self.guest, self.control])

    def cleanup(self, db):
        self.validate()
        row = db.get(Room, self.room, with_for_update=True)
        players = db.scalars(query(Profile).where(Profile.id.in_(self.people)).with_for_update()).all()
        if row is None and not players:
            return
        require(row and row.name == self.marker and row.owner_id == self.host and row.party_locked
                and row.listed_at is None and row.match_id is None and row.status == "lobby"
                and len(players) == 3 and all(p.name == self.marker for p in players),
                "Fixture changed. Automatic cleanup stopped for review.")
        members = set(db.scalars(query(Member.user_id).where(Member.room_id == self.room)))
        require({self.host, self.guest} <= members <= set(self.people), "Unexpected membership.")
        db.execute(delete(LoungeBlock).where(LoungeBlock.blocker_id == self.guest,
                                             LoungeBlock.blocked_id == self.host))
        db.execute(delete(PartyPresence).where(PartyPresence.room_id == self.room))
        db.execute(delete(Member).where(Member.room_id == self.room))
        db.execute(delete(Room).where(Room.id == self.room, Room.name == self.marker))
        db.execute(delete(Profile).where(Profile.id.in_(self.people), Profile.name == self.marker))


def cleanup(engine):
    require(RECOVERY.is_file() and not RECOVERY.is_symlink() and RECOVERY.stat().st_mode & 0o077 == 0,
            "Missing private fixture receipt.")
    fixture = Fixture(**json.loads(RECOVERY.read_text()))
    with Session(engine) as db, db.begin():
        fixture.cleanup(db)
    with Session(engine) as db:
        require(db.get(Room, fixture.room) is None and all(db.get(Profile, p) is None for p in fixture.people),
                "Synthetic cleanup readback failed.")
    RECOVERY.unlink()
    report("Removed synthetic Games records and verified cleanup.")


@contextmanager
def listeners(work):
    env = qa.preview.environment(work)
    proc = subprocess.Popen(["node", NODE], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, env=env, cwd=ROOT, start_new_session=True)

    def ask(op, **args):
        proc.stdin.write((json.dumps(dict(op=op, **args)) + "\n").encode())
        proc.stdin.flush()
        require(select.select([proc.stdout], [], [], 50)[0], "Listener response timed out.")
        response = json.loads(proc.stdout.readline(512))
        if response.get("ok") is not True:
            reason = response.get("reason")
            safe = {"anonymous", "protocol", "subscribe_timeout", "subscribe_error", "authorized_rejected",
                    "unexpected_access", "channel_lost", "invalid_payload", "count_mismatch",
                    "unsubscribe", "cleanup", "probe_error"}
            raise Stop("Listener check failed • " + (reason if reason in safe else "unclassified"))
        return response

    try:
        yield ask
    finally:
        try:
            if proc.poll() is None:
                ask("stop")
                proc.wait(timeout=8)
        finally:
            proc.stdin.close()
            proc.stdout.close()
            if proc.poll() is None:
                proc.kill()
                proc.wait()


def delivery(engine, config, work):
    room = str(uuid4())
    with listeners(work) as ask:
        report("Opening two disposable guest sessions in personal Games…")
        users = ask("start", key=config.publishable_key, room=room)
        fixture = Fixture(room, str(uuid4()), users["guest"], users["control"], "qa-" + secrets.token_hex(12))
        fixture.validate()
        with RECOVERY.open("x") as state:
            json.dump(asdict(fixture), state)
            state.flush()
            os.fsync(state.fileno())
        try:
            with Session(engine) as db, db.begin():
                fixture.seed(db)
            report("Checking private access, wrong recipient, wrong lounge and nonmember denial…")
            ask("subscribe")
            with Session(engine) as db, db.begin():
                db.add(Member(room_id=room, user_id=fixture.control))
            ask("control")
            report("Both listeners connected. Testing real movement notifications…")
            for step in range(1, 5):
                started = time.monotonic()
                with Session(engine) as db, db.begin():
                    fixture.pulse(db, step)
                observed = ask("observe", guest=min(step, 2), control=step, quiet=0 if step <= 2 else 1600)
                require((observed.get("guest"), observed.get("control")) == (min(step, 2), step),
                        "Unexpected notification counts.")
                if step <= 2:
                    elapsed = round((time.monotonic() - started) * 1000)
                    report(f"Write through receipt by both guests • {elapsed} ms")
                else:
                    report(("Block" if step == 3 else "Removal") + " withheld the update. Control received it.")
            ask("revoked")
            report("Removed guest denied on reconnect.")
        finally:
            cleanup(engine)


def gates(work):
    from remaining_games import guard

    guard()
    revision()
    for path, digest in (
        (NODE, "c30b9032b5c9ea55782b14cd55bd1a9f631e1d710891065e910ccbfc049803d0"),
        (HERE / "test_probe_party.cjs", "6807f936db4dde1fd35c1529733fa7e2142779653450002ecc5144f3d16dbac3"),
        (ROOT / "backend/tests/test_party_change_rls.py", "699d03516525d2b252181e35460705a1349cfe850f1ec17e9bc0a95b5ca4ad8d"),
    ):
        require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, "Reviewed probe inputs changed.")
    env = qa.preview.environment(work)
    qa.check("Listener protocol tests", ["node", "--test", str(HERE / "test_probe_party.cjs")], env)
    qa.check("Operator tests", [qa.preview.PYTHON, "-I", "-B", HERE / "test_realtime.py"], env)


def local(work):
    env = qa.preview.environment(work)
    factory = qa.fresh_docker_postgres if qa.SOCKET.is_socket() else qa.preview.fresh_postgres
    require(qa.SOCKET.is_socket() or qa.preview.PG, "Open Docker Desktop first.")
    with factory(work, env) as (_, url):
        db = {**env, "APP_ENV": "development", "DEV_AUTH_ENABLED": "true",
              "DATABASE_URL": url, "APP_SECRET": secrets.token_hex(32)}
        qa.check("Local recipient policy under restricted roles",
                 [qa.preview.PYTHON, "-B", "scripts/isolated_backend.py",
                  "tests/test_party_change_rls.py", "-q", "--disable-warnings"], db, 240)


def target():
    require(ROOT == Path("/Users/rudraghav/games/output/house-party-motion")
            and PREVIEW_REF == "pdkkpjpholsgmllehzax", "Not the approved Games checkout.")
    record = json.loads((PROJECT / ".vercel/houseparty15-e9403ca9f578-verified.json").read_text())
    require(record["alias"] == "https://games-seven-black.vercel.app" and
            record["sha"] == "1a75c566335332b4267295d686f80c62d8148520", "Unknown release baseline.")
    config = CloudConfig.read(PROJECT / ".env.cloud.local")
    require(config.publishable_key.startswith("sb_publishable_"), "Expected the Games publishable key.")
    url = config.database_url(migration=True)
    return config, create_engine(url, poolclass=NullPool, connect_args=connection_args(url),
                                 hide_parameters=True)


def main(work, live):
    if live and RECOVERY.exists():
        report("Checking interrupted fixture cleanup first…")
        _, engine = target()
        try:
            cleanup(engine)
        finally:
            engine.dispose()
        raise Stop("Cleanup complete. Reopen the command to start a new test.")
    gates(work)
    if not live:
        report("Offline verification complete. No production access.")
        return
    report("Approved Games production migration and limited Realtime test. No application deployment.")
    config, engine = target()
    try:
        local(work)
        report("Checking Games production and applying only the approved revision…")
        install(engine)
        delivery(engine, config, work)
        with engine.connect() as conn:
            require(head(conn) == REVISION, "Schema changed during the check.")
            check_access(conn)
        report("Verified private Realtime delivery and removal. App deployment unchanged.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    import fcntl

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--approved-production-check", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    signal.signal(signal.SIGHUP, qa.stop)
    signal.signal(signal.SIGTERM, qa.stop)
    try:
        if args.approved_production_check:
            require(RECEIPTS.is_dir() and RECEIPTS.resolve() == RECEIPTS, "Missing private records directory.")
            log = os.open(RECEIPTS / "party-realtime.log", os.O_CREAT | os.O_APPEND | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
            fcntl.flock(log, fcntl.LOCK_EX | fcntl.LOCK_NB)
            qa.progress = os.fdopen(log, "a")
        with tempfile.TemporaryDirectory(dir="/tmp", prefix="games-realtime-") as folder:
            main(Path(folder).resolve(), args.approved_production_check)
    except (Exception, KeyboardInterrupt) as exc:
        state = getattr(getattr(exc, "orig", None), "sqlstate", "")
        cause = str(exc) if isinstance(exc, (Stop, qa.preview.PreviewError)) else type(exc).__name__
        if state and re.fullmatch("[0-9A-Z]{5}", state):
            cause += " • SQLSTATE " + state
        report("Stopped • " + cause)
        if RECOVERY.exists():
            report("Synthetic cleanup pending. Run again for cleanup only.")
        raise SystemExit(1) from None
    finally:
        if qa.progress is not None:
            qa.progress.close()
