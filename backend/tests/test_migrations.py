import subprocess
import sys
from pathlib import Path

from room_helpers import require_isolated
from sqlalchemy import text

from app.db import sessions


def test_all_private_tables_have_rls_and_no_public_grants():
    require_isolated()
    with sessions()() as session:
        tables = session.execute(
            text("""SELECT c.relname, c.relrowsecurity
            FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
            WHERE n.nspname='games' AND c.relkind='r'""")
        ).all()
        assert len(tables) == 13
        assert all(rls for _, rls in tables)
        assert not session.execute(
            text("""SELECT 1 FROM information_schema.table_privileges
            WHERE table_schema='games' AND grantee='PUBLIC'""")
        ).all()
        definition = session.execute(
            text("SELECT pg_get_functiondef('games.notify_room()'::regprocedure)")
        ).scalar_one()
        assert "'roomId'" in definition and "'version'" in definition
        assert "NEW.state" not in definition and "SECURITY DEFINER" not in definition


def _member_columns() -> set[str]:
    with sessions()() as session:
        return set(session.execute(
            text("""SELECT column_name FROM information_schema.columns
            WHERE table_schema='games' AND table_name='room_members'""")
        ).scalars())


def test_member_adult_confirmation_downgrades_and_upgrades():
    """5b8e2d0c41f7 adds one nullable column and its downgrade removes only that."""
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    assert "adult_confirmed_at" in _member_columns()
    alembic("downgrade", "3002383be1bd")
    try:
        columns = _member_columns()
        assert "adult_confirmed_at" not in columns and {"is_bot", "seen_at"} <= columns
    finally:
        alembic("upgrade", "head")
    assert "adult_confirmed_at" in _member_columns()
    with sessions()() as session:
        nullable = session.execute(
            text("""SELECT is_nullable FROM information_schema.columns WHERE table_schema='games'
            AND table_name='room_members' AND column_name='adult_confirmed_at'""")
        ).scalar_one()
    assert nullable == "YES"


def test_payment_tables_refuse_a_downgrade_once_they_hold_records():
    """9d3f61b2c8a4 drops its tables only while empty; payment records are never discarded."""
    require_isolated()
    backend = Path(__file__).resolve().parents[1]
    with sessions()() as session, session.begin():
        session.execute(text(
            "INSERT INTO games.payment_events (event_id, type, body_sha256, received_at) "
            "VALUES ('evt_MigrationCheck', 'order.paid', :digest, 0)"
        ), {"digest": "0" * 64})
    try:
        refused = subprocess.run([sys.executable, "-m", "alembic", "downgrade", "5b8e2d0c41f7"],
                                 cwd=backend, capture_output=True, text=True)
        assert refused.returncode != 0 and "refusing to drop payment data" in refused.stderr
        with sessions()() as session:
            assert session.execute(text("SELECT count(*) FROM games.payment_events")).scalar_one() == 1
    finally:
        with sessions()() as session, session.begin():
            session.execute(text("DELETE FROM games.payment_events WHERE event_id = 'evt_MigrationCheck'"))
