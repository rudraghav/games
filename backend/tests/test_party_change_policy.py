"""Isolated PostgreSQL checks. Stub Supabase functions only in a rolled-back local transaction."""

import time
from uuid import uuid4

import pytest
from room_helpers import require_isolated
from sqlalchemy import text
from sqlalchemy.orm import Session
from test_lounge_realtime_policy import claims, rolled_back

from app.models import LoungeBlock, Member, PartyPresence, Profile, Room
from app.rooms.repository import Repository


def make_floor(session):
    host, guest, party = (str(uuid4()) for _ in range(3))
    session.add_all([Profile(id=uid, name="Visitor", avatar=0) for uid in (host, guest)])
    session.flush()
    session.add(Room(
        id=party, owner_id=host, code=uuid4().hex[:8], name="Party", game_id="uno",
        capacity=2, party_zone="garden", invite_hash=uuid4().hex, invite_ciphertext="unused",
    ))
    session.flush()
    session.add_all([Member(room_id=party, user_id=uid) for uid in (host, guest)])
    session.flush()
    return host, guest, party


def test_hint_receiver_is_only_the_active_human_on_the_current_destination():
    require_isolated()
    with rolled_back() as connection, Session(connection) as db:
        if connection.scalar(text("SELECT to_regprocedure('auth.uid()') IS NULL")):
            connection.execute(text("CREATE SCHEMA IF NOT EXISTS auth"))
            connection.execute(text("""
                CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
                  SELECT (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid
                $$
            """))
        host, guest, party = make_floor(db)

        def can_receive(topic):
            return connection.scalar(text("SELECT games.party_hint_receiver(:t)"), {"t": topic})

        exact = f"party:{party}:garden:{guest}"
        claims(connection, guest)
        assert can_receive(exact)
        for other in (
            f"party:{party}:garden:{host}", f"party:{party}:reef:{guest}",
            f"party:{uuid4()}:garden:{guest}", exact + ":extra", f"room:{party}",
        ):
            assert not can_receive(other)
        claims(connection, host)
        assert not can_receive(exact)
        claims(connection, guest)
        visitor = db.get(Member, (party, guest))
        visitor.active = False
        db.flush()
        assert not can_receive(exact)
        visitor.active, visitor.is_bot = True, True
        db.flush()
        assert not can_receive(exact)
        visitor.is_bot = False
        db.get(Room, party).party_zone = "reef"
        db.flush()
        assert not can_receive(exact)
        assert can_receive(f"party:{party}:reef:{guest}")
        db.get(Room, party).status = "closed"
        db.flush()
        assert not can_receive(f"party:{party}:reef:{guest}")


def test_private_empty_broadcast_has_no_echo_and_failure_preserves_pose():
    require_isolated()
    with rolled_back() as connection, Session(connection) as db:
        if connection.scalar(text("SELECT to_regprocedure('realtime.send(jsonb,text,text,boolean)')")):
            pytest.skip("Never replace an installed Realtime sender.")
        host, guest, party = make_floor(db)
        repo = Repository(db)
        now = time.time()

        def write(uid, x):
            return repo.record_party_position(
                PartyPresence(room_id=party, user_id=uid, x=x, z=0.0, seen_at=now),
                now - 10, voice_id=None, voice_cutoff=now - 2,
            )

        assert write(host, 1.0) and write(guest, 2.0)
        assert not write(host, 1.0)
        repo.notify_party_change(party, "garden", host, [guest])  # No relay installed.
        connection.execute(text("CREATE SCHEMA IF NOT EXISTS realtime"))
        connection.execute(text("""
            CREATE TEMP TABLE hint_check(payload jsonb, event text, topic text, private boolean)
        """))
        connection.execute(text("""
            CREATE FUNCTION realtime.send(jsonb,text,text,boolean) RETURNS void LANGUAGE sql AS $$
              INSERT INTO pg_temp.hint_check VALUES ($1, $2, $3, $4)
            $$
        """))
        repo.notify_party_change(party, "reef", host, [guest])
        repo.notify_party_change(party, "garden", host, [guest] * 30)
        repo.notify_party_change(party, "garden", host, [host, guest, guest, str(uuid4())])
        db.add(LoungeBlock(blocker_id=guest, blocked_id=host))
        db.flush()
        repo.notify_party_change(party, "garden", host, [guest])
        repo.notify_party_change(party, "garden", guest, [host])
        assert connection.execute(text("SELECT * FROM pg_temp.hint_check")).all() == [
            ({}, "party_changed", f"party:{party}:garden:{guest}", True),
        ]
        db.delete(db.get(LoungeBlock, (guest, host)))
        db.flush()
        connection.execute(text("""
            CREATE OR REPLACE FUNCTION realtime.send(jsonb,text,text,boolean)
            RETURNS void LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'unavailable'; END $$
        """))
        assert write(host, 3.0)
        repo.notify_party_change(party, "garden", host, [guest])
        assert db.get(PartyPresence, (party, host)).x == 3.0


def test_no_public_send_grant_and_select_only_policy_where_installed():
    require_isolated()
    with rolled_back() as connection:
        assert not connection.scalar(text("""
            SELECT EXISTS (
              SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(
                coalesce(p.proacl, acldefault('f', p.proowner))
              ) acl
              WHERE p.oid = 'games.notify_party_change(text,text,text,text[])'::regprocedure
                AND acl.privilege_type = 'EXECUTE'
                AND (acl.grantee = 0 OR acl.grantee IN (
                  SELECT oid FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
                ))
            )
        """))
        if connection.scalar(text("SELECT to_regclass('realtime.messages') IS NOT NULL")):
            result = connection.execute(text("""
                SELECT cmd, roles, qual, with_check FROM pg_policies
                WHERE schemaname = 'realtime' AND tablename = 'messages'
                  AND policyname = 'games_party_receivers'
            """)).one()
            assert result.cmd == "SELECT" and result.roles == ["authenticated"]
            assert "party_hint_receiver" in result.qual and result.with_check is None
