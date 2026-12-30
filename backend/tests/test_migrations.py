import subprocess
import sys
from pathlib import Path
from uuid import uuid4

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
        # The private party adds a single latest-position table (89b6d8abae21), and profile
        # photos keep their pictures in one of their own (3f7c2b9e60da).
        assert len(tables) == 20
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


# The shared record and the doors came later (5b1d8e40c7f3, 8c42a7f1d06e).
RECORD_COLUMNS = {
    "party_record", "party_record_at", "party_record_by", "party_doors", "house_tables", "arcade_runs",
    "party_question", "was_listed",
}
SOCIAL_COLUMNS = {"party_hangout", "party_access", "party_limit", "party_requests"}


def test_private_party_migration_keeps_existing_columns_and_presence_private():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]
    columns = {"party_zone", "party_locked", "parent_party_id", "party_slot"} | SOCIAL_COLUMNS | RECORD_COLUMNS
    previous = _room_columns() - columns
    tables = _games_tables() - {"party_presence", "profile_photos", "friendships", "push_devices"}

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    alembic("downgrade", "63889283cab3")
    try:
        assert _room_columns() == previous
        assert _games_tables() == tables
    finally:
        alembic("upgrade", "head")
    assert _room_columns() == previous | columns
    assert _games_tables() == tables | {
        "party_presence", "profile_photos", "friendships", "push_devices",
    }
    with sessions()() as session:
        assert session.scalar(text("""SELECT relrowsecurity FROM pg_class
            WHERE oid='games.party_presence'::regclass""")) is True
        assert not session.execute(text("""SELECT 1 FROM pg_policies
            WHERE schemaname='games' AND tablename='party_presence'""")).all()
        assert not session.execute(text("""SELECT 1 FROM information_schema.table_privileges
            WHERE table_schema='games' AND table_name='party_presence'
            AND grantee IN ('PUBLIC', 'anon', 'authenticated')""")).all()
        constraints = session.scalars(text("""SELECT conname FROM pg_constraint
            WHERE conrelid='games.rooms'::regclass AND contype='c'"""))
        assert {
            "party_lock_active", "party_not_listed", "party_limit_bounds",
            "party_door_policy", "party_hangout_lobby",
        } <= set(constraints)


def test_circle_dance_and_voice_downgrades_remove_only_their_ephemeral_fields():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    def columns():
        with sessions()() as session:
            return dict(session.execute(text("""SELECT column_name, is_nullable
                FROM information_schema.columns WHERE table_schema='games'
                AND table_name='party_presence'""")).all())

    initial = columns()
    circles = {"circle_id": "YES", "circle_state": "YES"}
    assert circles.items() <= initial.items()
    before_circles = {k: v for k, v in initial.items() if k not in circles}
    assert initial["dance"] == initial["annex"] == "YES"
    before_dance = {k: v for k, v in before_circles.items() if k != "dance"}
    voice = {"voice_id": "YES", "voice_seen_at": "YES"}
    assert voice.items() <= initial.items()
    # Going back past the doors also removes which linked space a guest is in, and past open
    # circles, who a wave was for and where a voice was granted.
    later = {"annex", "cue_to", "voice_circle"}
    alembic("downgrade", "68d72a83c610")
    try:
        assert columns() == {k: v for k, v in before_circles.items() if k not in later}
        alembic("downgrade", "d4bc157f409e")
        assert columns() == {k: v for k, v in before_dance.items() if k not in later}
        alembic("downgrade", "89b6d8abae21")
        assert columns() == {
            k: v for k, v in before_dance.items() if k not in voice and k not in later
        }
    finally:
        alembic("upgrade", "head")
    assert columns() == initial
    with sessions()() as session:
        assert session.scalar(text("""SELECT 1 FROM pg_constraint
            WHERE conrelid='games.party_presence'::regclass AND conname='party_circle_has_id'"""))
        assert not session.execute(text("""SELECT 1 FROM information_schema.column_privileges
            WHERE table_schema='games' AND table_name='party_presence'
            AND column_name IN ('circle_id', 'circle_state')
            AND grantee IN ('PUBLIC', 'anon', 'authenticated')""")).all()
        assert session.scalar(text("""SELECT 1 FROM pg_constraint
            WHERE conrelid='games.party_presence'::regclass AND conname='party_dance_step'"""))
        assert session.scalar(text("""SELECT 1 FROM pg_constraint
            WHERE conrelid='games.party_presence'::regclass AND conname='party_voice_active'"""))
        assert session.scalar(text("""SELECT 1 FROM pg_indexes WHERE schemaname='games'
            AND tablename='party_presence' AND indexname='ix_party_voice_user'"""))


def test_extra_party_table_migration_preserves_existing_rooms_and_indexes_open_slots():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]
    columns = {"parent_party_id", "party_slot"}
    initial = _room_columns()
    assert columns <= initial

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    alembic("downgrade", "c83adf7015bf")
    try:
        assert _room_columns() == initial - columns - SOCIAL_COLUMNS - RECORD_COLUMNS
    finally:
        alembic("upgrade", "head")
    assert _room_columns() == initial
    with sessions()() as session:
        assert columns <= set(session.scalars(text("""SELECT column_name
            FROM information_schema.columns WHERE table_schema='games' AND table_name='rooms'
            AND is_nullable='YES'""")))
        constraints = dict(session.execute(text("""SELECT conname, contype FROM pg_constraint
            WHERE conrelid='games.rooms'::regclass""")).all())
        assert constraints["party_table_private"] == "c"
        assert constraints["fk_rooms_parent_party"] == "f"
        index = session.execute(text("""SELECT indexdef FROM pg_indexes
            WHERE schemaname='games' AND tablename='rooms'
            AND indexname='uq_open_party_slot'""")).scalar_one()
        assert "UNIQUE INDEX" in index and "(parent_party_id, party_slot)" in index
        assert "WHERE" in index and "closed" in index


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


def test_profile_photos_migration_is_private_and_can_be_undone():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def profile_columns() -> set[str]:
        with sessions()() as session:
            return set(session.scalars(text("""SELECT column_name FROM information_schema.columns
                WHERE table_schema='games' AND table_name='profiles'""")))

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    before, added = profile_columns(), {"photo", "photo_public"}
    assert added <= before
    alembic("downgrade", "b6f841cd209e")
    try:
        assert profile_columns() == before - added
        assert "profile_photos" not in _games_tables()
    finally:
        alembic("upgrade", "head")
    assert profile_columns() == before
    with sessions()() as session:
        assert session.scalar(text("""SELECT relrowsecurity FROM pg_class
            WHERE oid='games.profile_photos'::regclass"""))
        assert not session.execute(text("""SELECT 1 FROM information_schema.table_privileges
            WHERE table_schema='games' AND table_name='profile_photos'
            AND grantee IN ('PUBLIC', 'anon', 'authenticated')""")).all()


def test_friends_migration_is_private_and_can_be_undone():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]
    added = {"friendships", "push_devices"}

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    assert added <= _games_tables()
    alembic("downgrade", "2f9a6c3e81b4")
    try:
        assert not added & _games_tables()
    finally:
        alembic("upgrade", "head")
    assert added <= _games_tables()
    with sessions()() as session:
        for table in added:
            assert session.scalar(
                text("SELECT relrowsecurity FROM pg_class WHERE oid=CAST(:name AS regclass)"),
                {"name": f"games.{table}"},
            )
        assert not session.execute(text("""SELECT 1 FROM information_schema.table_privileges
            WHERE table_schema='games' AND table_name IN ('friendships', 'push_devices')
            AND grantee IN ('PUBLIC', 'anon', 'authenticated')""")).all()
        assert not session.execute(text("""SELECT 1 FROM pg_policies WHERE schemaname='games'
            AND tablename IN ('friendships', 'push_devices')""")).all()


def test_party_runs_start_empty_and_can_be_undone():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    def column():
        with sessions()() as session:
            return session.execute(text("""SELECT column_default, is_nullable
                FROM information_schema.columns WHERE table_schema='games'
                AND table_name='rooms' AND column_name='arcade_runs'""")).one_or_none()

    default, nullable = column()
    assert default.startswith("'[]'") and nullable == "NO"
    alembic("downgrade", "6d0e4b7a92c5")
    try:
        assert column() is None
    finally:
        alembic("upgrade", "head")
    assert column() is not None


def test_party_people_columns_start_empty_carry_a_live_voice_over_and_can_be_undone():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]
    added = {
        ("rooms", "party_question"): "NO", ("room_members", "party_answers"): "NO",
        ("party_presence", "cue_to"): "YES", ("party_presence", "voice_circle"): "YES",
    }

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    def present():
        with sessions()() as session:
            return {(table, column): nullable for table, column, nullable in session.execute(text(
                """SELECT table_name, column_name, is_nullable FROM information_schema.columns
                WHERE table_schema='games'"""
            )) if (table, column) in added}

    person, room = str(uuid4()), str(uuid4())
    circle, voice = str(uuid4()), str(uuid4())
    assert present() == added
    alembic("downgrade", "7b3e9d15c0a4")
    try:
        assert present() == {}
        with sessions().begin() as session:
            session.execute(text("""INSERT INTO games.profiles (id, name, avatar,
                created_at) VALUES (:p, 'Guest', 0, 0)"""), {"p": person})
            session.execute(text("""INSERT INTO games.rooms (id, code, name, owner_id, game_id,
                settings, capacity, status, revision, round_number, invite_hash, invite_ciphertext,
                created_at) VALUES (:r, :c, 'Party', :p, 'uno', '{}', 2, 'lobby', 1, 0, :r, 'x', 0)
                """), {"r": room, "c": room[:8], "p": person})
            session.execute(text("""INSERT INTO games.room_members (room_id, user_id, ready, seated,
                active, joined_at, seen_at) VALUES (:r, :p, false, true, true, 0, 0)"""),
                {"r": room, "p": person})
            session.execute(text("""INSERT INTO games.party_presence (room_id, user_id, x, z, seen_at,
                voice_id, voice_seen_at, circle_id) VALUES (:r, :p, 0, 0, 0, :v, 0, :c)"""),
                {"r": room, "p": person, "v": voice, "c": circle})
    finally:
        alembic("upgrade", "head")
    try:
        assert present() == added
        with sessions()() as session:
            assert session.scalar(text("""SELECT voice_circle FROM games.party_presence
                WHERE room_id=:r"""), {"r": room}) == circle
            assert session.scalar(text("""SELECT party_question::text FROM games.rooms
                WHERE id=:r"""), {"r": room}) == "{}"
            for table in ("rooms", "room_members", "party_presence"):
                assert session.scalar(text("""SELECT relrowsecurity FROM pg_class
                    WHERE oid=CAST(:t AS regclass)"""), {"t": "games." + table}) is True
            assert not session.execute(text("""SELECT 1 FROM information_schema.column_privileges
                WHERE table_schema='games' AND column_name IN ('party_question', 'party_answers',
                'cue_to', 'voice_circle')
                AND grantee IN ('PUBLIC', 'anon', 'authenticated')""")).all()
    finally:
        with sessions().begin() as session:
            session.execute(text("DELETE FROM games.rooms WHERE id=:r"), {"r": room})
            session.execute(text("DELETE FROM games.profiles WHERE id=:p"), {"p": person})


def test_every_room_from_before_the_listing_memory_counts_as_once_listed():
    require_isolated()
    backend = Path(__file__).resolve().parents[1]

    def alembic(*args: str) -> None:
        subprocess.run([sys.executable, "-m", "alembic", *args], cwd=backend, check=True)

    def add_room(session, person: str) -> str:
        room = str(uuid4())
        session.execute(text("""INSERT INTO games.rooms (id, code, name, owner_id, game_id,
            settings, capacity, status, revision, round_number, invite_hash, invite_ciphertext,
            created_at) VALUES (:r, :c, 'Room', :p, 'uno', '{}', 2, 'lobby', 1, 0, :r, 'x', 0)
            """), {"r": room, "c": room[:8], "p": person})
        return room

    person = str(uuid4())
    alembic("downgrade", "a4c81f0e6d27")
    try:
        with sessions().begin() as session:
            session.execute(text("""INSERT INTO games.profiles (id, name, avatar,
                created_at) VALUES (:p, 'Host', 0, 0)"""), {"p": person})
            old = add_room(session, person)
    finally:
        alembic("upgrade", "head")
    with sessions().begin() as session:
        # Written the way the version before this one writes a room.
        new = add_room(session, person)
    with sessions().begin() as session:
        flags = dict(session.execute(text(
            "SELECT id, was_listed FROM games.rooms WHERE owner_id = :p"
        ), {"p": person}).all())
        assert flags == {old: True, new: False}
        session.execute(text("DELETE FROM games.rooms WHERE owner_id = :p"), {"p": person})
        session.execute(text("DELETE FROM games.profiles WHERE id = :p"), {"p": person})
