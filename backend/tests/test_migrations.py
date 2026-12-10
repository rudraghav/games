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
        # 16 since house-party B8 added lounge_visits and lounge_guestbook (63889283cab3).
        assert len(tables) == 16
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


LOUNGE_TABLES = {
    "lounge_tickets", "lounge_bans", "lounge_blocks", "lounge_reports", "lounge_messages",
    "lounge_visits", "lounge_guestbook",
}
GUESTBOOK_TABLES = {"lounge_visits", "lounge_guestbook"}


def _games_tables() -> set[str]:
    with sessions()() as session:
        return set(session.execute(
            text("""SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
            WHERE n.nspname='games' AND c.relkind='r'""")
        ).scalars())


def _room_columns() -> set[str]:
    with sessions()() as session:
        return set(session.execute(
            text("""SELECT column_name FROM information_schema.columns
            WHERE table_schema='games' AND table_name='rooms'""")
        ).scalars())


def _functions() -> set[str]:
    with sessions()() as session:
        return set(session.execute(
            text("""SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
            WHERE n.nspname='games'""")
        ).scalars())


def test_lounge_tables_are_private_and_the_ticket_check_is_narrow():
    require_isolated()
    assert LOUNGE_TABLES <= _games_tables() and "listed_at" in _room_columns()
    with sessions()() as session:
        rls = dict(session.execute(text("""SELECT c.relname, c.relrowsecurity FROM pg_class c
            JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='games'""")).all())
        assert all(rls[table] for table in LOUNGE_TABLES)
        # No policy on any lounge table: nothing but the API's own role reads them.
        assert not session.execute(text("""SELECT 1 FROM pg_policies
            WHERE schemaname='games' AND tablename LIKE 'lounge_%'""")).all()
        holder = session.execute(
            text("SELECT pg_get_functiondef('games.lounge_ticket_holder(text)'::regprocedure)")
        ).scalar_one()
        # Answers only for the caller, the exact topic and an unexpired ticket.
        for part in ("SECURITY DEFINER", "search_path TO ''", "auth.uid()", "t.topic = channel",
                     "t.expires_at > extract(epoch FROM now())", "RETURNS boolean"):
            assert part in holder, part
        assert session.scalar(text("""SELECT has_function_privilege('public',
            'games.lounge_ticket_holder(text)', 'EXECUTE')""")) is False
        notify = session.execute(
            text("SELECT pg_get_functiondef('games.notify_lounge(text,text,text)'::regprocedure)")
        ).scalar_one()
        assert "SECURITY DEFINER" not in notify and "'userId', member" in notify
        # Plain local Postgres has no Realtime, so telling a channel is a no-op here.
        session.execute(text("SELECT games.notify_lounge('lounge:salon:1', 'member_removed', 'x')"))


def test_lounge_migration_downgrades_and_upgrades():
    """c2055535c88c adds the four lounge tables, rooms.listed_at and two functions;
    its downgrade removes exactly those."""
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    alembic("downgrade", "5b8e2d0c41f7")
    try:
        assert not LOUNGE_TABLES & _games_tables()
        assert "listed_at" not in _room_columns() and {"code", "owner_id"} <= _room_columns()
        assert not {"lounge_ticket_holder", "notify_lounge"} & _functions()
        assert "notify_room" in _functions()
    finally:
        alembic("upgrade", "head")
    assert LOUNGE_TABLES <= _games_tables() and "listed_at" in _room_columns()
    assert {"lounge_ticket_holder", "notify_lounge"} <= _functions()



def test_guestbook_migration_downgrades_and_upgrades():
    """63889283cab3 adds the guestbook's two private tables; its downgrade removes only those."""
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    alembic("downgrade", "c3f1a9d2e4b6")
    try:
        tables = _games_tables()
        assert not GUESTBOOK_TABLES & tables and (LOUNGE_TABLES - GUESTBOOK_TABLES) <= tables
    finally:
        alembic("upgrade", "head")
    assert GUESTBOOK_TABLES <= _games_tables()
    with sessions()() as session:
        rls = dict(session.execute(text("""SELECT c.relname, c.relrowsecurity FROM pg_class c
            JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='games'""")).all())
        assert all(rls[table] for table in GUESTBOOK_TABLES)
        assert not session.execute(text("""SELECT 1 FROM information_schema.table_privileges
            WHERE table_schema='games' AND table_name IN ('lounge_visits', 'lounge_guestbook')
            AND grantee IN ('PUBLIC', 'anon', 'authenticated')""")).all()

def _ticket_holder() -> str:
    with sessions()() as session:
        return session.execute(
            text("SELECT pg_get_functiondef('games.lounge_ticket_holder(text)'::regprocedure)")
        ).scalar_one()


def test_lounge_chat_migration_downgrades_and_upgrades():
    """d7a41c9e5b20 adds the bounded chat buffer and admits each ticket holder's own
    inbox topic; its downgrade removes the table and restores the exact-topic check."""
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    assert "':to:'" in _ticket_holder() and "lounge_messages" in _games_tables()
    alembic("downgrade", "c2055535c88c")
    try:
        assert "lounge_messages" not in _games_tables()
        # The guestbook's tables come later (63889283cab3), so they are gone here too.
        assert LOUNGE_TABLES - {"lounge_messages"} - GUESTBOOK_TABLES <= _games_tables()
        holder = _ticket_holder()
        assert "':to:'" not in holder and "t.topic = channel" in holder
    finally:
        alembic("upgrade", "head")
    assert "lounge_messages" in _games_tables() and "':to:'" in _ticket_holder()
    with sessions()() as session:
        assert session.scalar(text("""SELECT has_function_privilege('public',
            'games.lounge_ticket_holder(text)', 'EXECUTE')""")) is False
