"""Replay the actual party policy with local Postgres roles, not a hosted Realtime service.

Only for a fresh Games QA cluster and a dedicated run of scripts/isolated_backend.py.
The enclosing transaction rolls back role creation, fixtures and migration replay.
"""

import re
from pathlib import Path
from uuid import uuid4

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from room_helpers import require_isolated
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session
from test_lounge_realtime_policy import claims, rolled_back
from test_party_change_policy import make_floor

from app.settings import settings

REVISION = "a92f6d3b7ce1"


def isolated_target():
    require_isolated()
    config = settings()
    url = make_url(config.database_url)
    if not (
        config.app_env == "development" and not config.migration_database_url
        and url.drivername == "postgresql+psycopg" and url.host == "127.0.0.1" and url.port
        and not url.query and re.fullmatch(r"games_verify_[0-9a-f]{12}", url.database or "")
        and re.fullmatch(r"party_[0-9a-f]{12}", url.username or "")
    ):
        raise RuntimeError("Use the disposable local Games QA database.")
    return url.database, url.username


def require_empty_cluster(conn, target):
    database, role, cluster, data = conn.execute(text("""
        SELECT current_database(), current_user, current_setting('cluster_name'),
               current_setting('data_directory')
    """)).one()
    if (database, role) != target or not (
        re.fullmatch(r"games-motion-[0-9a-f]{20}", cluster)
        or re.fullmatch(r"/(?:private/)?tmp/games-[a-z0-9_-]+/(?:stack/)?postgres", data)
    ):
        raise RuntimeError("The connected server is not the ephemeral Games cluster.")
    scripts = ScriptDirectory(str(Path(__file__).resolve().parents[1] / "alembic"))
    if not conn.scalar(text("""
        SELECT to_regnamespace('auth') IS NULL AND to_regnamespace('realtime') IS NULL
          AND NOT EXISTS (SELECT FROM pg_roles WHERE rolname IN ('authenticated', 'anon'))
          AND NOT EXISTS (SELECT FROM games.profiles)
          AND (SELECT version_num FROM public.alembic_version) = :revision
    """), {"revision": scripts.get_current_head()}):
        raise RuntimeError("This test requires a fresh vanilla PostgreSQL database.")


def install_policy(conn):
    # Initial Games migrations on vanilla Postgres omit the Supabase-specific branches.
    # Recreate only their prerequisites, then run the real revision to create the policy.
    scripts = ScriptDirectory(str(Path(__file__).resolve().parents[1] / "alembic"))
    revision = scripts.get_revision(REVISION)
    assert revision and revision.revision == REVISION
    with Operations.context(MigrationContext.configure(conn)):
        revision.module.downgrade()
        conn.execute(text("""
            CREATE ROLE authenticated NOLOGIN NOBYPASSRLS;
            CREATE ROLE anon NOLOGIN NOBYPASSRLS;
            CREATE SCHEMA auth;
            CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
                SELECT (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid
            $$;
            CREATE SCHEMA realtime;
            CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS $$
                SELECT current_setting('realtime.topic', true)
            $$;
            CREATE TABLE realtime.messages (topic text NOT NULL, extension text NOT NULL);
            ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
            GRANT USAGE ON SCHEMA games TO authenticated;
            GRANT USAGE ON SCHEMA realtime TO authenticated, anon;
            GRANT SELECT, INSERT ON realtime.messages TO authenticated, anon;
        """))
        revision.module.upgrade()


def check_client(conn, user, topic, expected):
    claims(conn, user)
    conn.execute(text("SELECT set_config('realtime.topic', :topic, true)"), {"topic": topic})
    # The Realtime service checks a particular channel. Each requested topic has
    # both kinds of authorization row, including those that must be invisible.
    assert conn.scalar(text("SELECT row_security_active('realtime.messages')"))
    visible = conn.scalars(text("""
        SELECT extension FROM realtime.messages WHERE topic = realtime.topic()
    """)).all()
    assert visible == expected
    assert conn.scalar(text("SELECT has_table_privilege('realtime.messages', 'INSERT')"))
    with pytest.raises(DBAPIError) as denied, conn.begin_nested():
        conn.execute(text("""
            INSERT INTO realtime.messages VALUES (realtime.topic(), 'broadcast')
        """))
    assert denied.value.orig.sqlstate == "42501"  # Insufficient privilege, not a fixture error.


def test_party_broadcast_recipient_policy_under_actual_client_roles():
    target = isolated_target()
    with rolled_back() as conn:
        require_empty_cluster(conn, target)
        install_policy(conn)
        with Session(conn) as db:
            host, guest, party = make_floor(db)
        outsider = str(uuid4())
        exact = f"party:{party}:garden:{guest}"
        wrong_zone = f"party:{party}:reef:{guest}"
        host_topic = f"party:{party}:garden:{host}"
        outsider_topic = f"party:{party}:garden:{outsider}"
        for topic in (exact, wrong_zone, host_topic, outsider_topic):
            conn.execute(text("""
                INSERT INTO realtime.messages VALUES (:t, 'broadcast'), (:t, 'presence')
            """), {"t": topic})
        for role in ("authenticated", "anon"):
            # Realtime recipients cannot read the private approval queue directly.
            assert not conn.scalar(text("""
                SELECT has_column_privilege(:role, 'games.rooms', 'party_requests', 'SELECT')
            """), {"role": role})
            assert not conn.scalar(text("""
                SELECT has_function_privilege(:role,
                    'games.notify_party_change(text,text,text,text[])', 'EXECUTE')
            """), {"role": role})

        conn.execute(text("SET LOCAL ROLE authenticated"))
        check_client(conn, guest, exact, ["broadcast"])
        check_client(conn, guest, wrong_zone, [])
        check_client(conn, guest, host_topic, [])
        check_client(conn, host, host_topic, ["broadcast"])
        check_client(conn, host, exact, [])
        check_client(conn, outsider, outsider_topic, [])

        # Even with the correct guest claim the anonymous role must be refused.
        conn.execute(text("SET LOCAL ROLE anon"))
        check_client(conn, guest, exact, [])

        conn.execute(text("SET LOCAL ROLE NONE"))
        conn.execute(text("""
            UPDATE games.room_members SET active = false WHERE room_id = :room AND user_id = :guest
        """), {"room": party, "guest": guest})
        conn.execute(text("SET LOCAL ROLE authenticated"))
        check_client(conn, guest, exact, [])
        check_client(conn, host, host_topic, ["broadcast"])

    with rolled_back() as conn:
        require_empty_cluster(conn, target)
