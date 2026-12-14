"""The lounge's Realtime authorization: a channel only for an unexpired ticket's topic.

Two layers. `games.lounge_ticket_holder(topic)` is the whole decision, and it runs
everywhere: in this disposable database a stand-in `auth.uid()` reads the same
JWT claim Supabase's does, inside a transaction that is rolled back. The policies
on `realtime.messages` only exist where Supabase's Realtime schema does; plain
local Postgres has none, so that test skips and the hosted check in
docs/LOUNGE_ARCHITECTURE.md ("Hosted checks") covers it at release.
"""

import json
import time
from contextlib import contextmanager
from uuid import uuid4

import pytest
from room_helpers import require_isolated
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.db import sessions

TOPIC = "lounge:salon:1"


@contextmanager
def rolled_back():
    with sessions()() as session:
        connection = session.connection()
        try:
            yield connection
        finally:
            session.rollback()


def people(connection, live: str, lapsed: str, outsider: str) -> None:
    now = time.time()
    for person in (live, lapsed, outsider):
        connection.execute(text(
            "INSERT INTO games.profiles (id, name, avatar, created_at, cosmetics) "
            "VALUES (:id, 'P', 0, :now, '{}')"), {"id": person, "now": now})
    for person, expires in ((live, now + 300), (lapsed, now - 1)):
        connection.execute(text(
            "INSERT INTO games.lounge_tickets (user_id, zone, instance, topic, expires_at, created_at) "
            "VALUES (:id, 'salon', 1, :topic, :expires, :now)"),
            {"id": person, "topic": TOPIC, "expires": expires, "now": now})


def claims(connection, user_id: str) -> None:
    connection.execute(text("SELECT set_config('request.jwt.claims', :claims, true)"),
                       {"claims": json.dumps({"sub": user_id, "role": "authenticated"})})


def test_ticket_holder_answers_only_for_the_caller_and_the_exact_topic():
    require_isolated()
    live, lapsed, outsider = (str(uuid4()) for _ in range(3))
    with rolled_back() as connection:
        if connection.scalar(text("SELECT to_regprocedure('auth.uid()') IS NULL")):
            # Supabase's auth.uid(): the caller's JWT `sub`. Rolled back with the test.
            connection.execute(text("CREATE SCHEMA auth"))
            connection.execute(text(
                "CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT "
                "(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$"))
        people(connection, live, lapsed, outsider)

        def holds(user_id: str, topic: str) -> bool:
            claims(connection, user_id)
            return bool(connection.scalar(text("SELECT games.lounge_ticket_holder(:t)"), {"t": topic}))

        assert holds(live, TOPIC)
        assert not holds(live, "lounge:salon:2")  # Another instance of the same zone.
        assert not holds(live, "lounge:salon:1 ")
        assert not holds(live, "room:" + str(uuid4()))
        assert not holds(lapsed, TOPIC)  # Expired: the channel closes without a delete.
        assert not holds(outsider, TOPIC)
        # Each ticket holder's own inbox (chat bubbles), and nobody else's.
        assert holds(live, f"{TOPIC}:to:{live}")
        assert not holds(live, f"{TOPIC}:to:{outsider}")
        assert not holds(outsider, f"{TOPIC}:to:{live}")
        assert not holds(outsider, f"{TOPIC}:to:{outsider}")
        assert not holds(lapsed, f"{TOPIC}:to:{lapsed}")
        assert not holds(live, f"lounge:salon:2:to:{live}")
        # Switching destinations replaces both permissions, including a personal inbox.
        new_topic = "lounge:garden:1"
        assert not holds(live, new_topic)
        connection.execute(text(
            "UPDATE games.lounge_tickets SET zone='garden', topic=:topic WHERE user_id=:id"
        ), {"topic": new_topic, "id": live})
        assert not holds(live, TOPIC)
        assert not holds(live, f"{TOPIC}:to:{live}")
        assert holds(live, new_topic)
        assert holds(live, f"{new_topic}:to:{live}")
        connection.execute(text("DELETE FROM games.lounge_tickets WHERE user_id = :id"), {"id": live})
        assert not holds(live, new_topic)  # A kick or ban deletes the ticket.
        assert not holds(live, f"{new_topic}:to:{live}")


def test_realtime_policy_admits_only_live_ticket_holders():
    require_isolated()
    with rolled_back() as connection:
        if connection.scalar(text("SELECT to_regclass('realtime.messages') IS NULL")):
            pytest.skip(
                "Local Postgres has no Supabase Realtime schema (realtime.messages), so the "
                "lounge channel policies are not installed here; the release runs the hosted "
                "check in docs/LOUNGE_ARCHITECTURE.md instead."
            )
        live, lapsed, outsider = (str(uuid4()) for _ in range(3))
        people(connection, live, lapsed, outsider)
        connection.execute(text("SET LOCAL ROLE authenticated"))

        def sends(user_id: str, topic: str, extension: str = "broadcast") -> bool:
            claims(connection, user_id)
            connection.execute(text("SELECT set_config('realtime.topic', :t, true)"), {"t": topic})
            savepoint = connection.begin_nested()
            try:
                connection.execute(text(
                    "INSERT INTO realtime.messages (topic, extension, event, payload, private) "
                    "VALUES (:t, :e, 'check', '{}'::jsonb, true)"), {"t": topic, "e": extension})
                savepoint.rollback()
                return True
            except DBAPIError:
                savepoint.rollback()
                return False

        def receives(user_id: str, topic: str) -> bool:
            claims(connection, user_id)
            connection.execute(text("SELECT set_config('realtime.topic', :t, true)"), {"t": topic})
            policy = connection.scalar(text("""SELECT count(*) FROM pg_policies
                WHERE schemaname='realtime' AND tablename='messages'
                AND policyname='games_lounge_receivers'"""))
            assert policy == 1
            return bool(connection.scalar(text("SELECT games.lounge_ticket_holder(realtime.topic())")))

        assert sends(live, TOPIC) and sends(live, TOPIC, "presence") and receives(live, TOPIC)
        assert not sends(live, "lounge:salon:2") and not receives(live, "lounge:salon:2")
        assert not sends(lapsed, TOPIC) and not receives(lapsed, TOPIC)
        assert not sends(outsider, TOPIC) and not receives(outsider, TOPIC)
        assert receives(live, f"{TOPIC}:to:{live}") and not receives(outsider, f"{TOPIC}:to:{live}")
