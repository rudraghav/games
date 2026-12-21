"""Recipient-only private party change hints, without pose or game data.

Revision ID: a92f6d3b7ce1
Revises: 7c93f0b21e46
"""

from alembic import op

revision = "a92f6d3b7ce1"
down_revision = "7c93f0b21e46"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Only the caller's current membership. A browser can subscribe before
    # its first pulse, but only fresh visitors are included in a delivery.
    op.execute("""
    CREATE FUNCTION games.party_hint_receiver(channel text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $body$
    BEGIN
      RETURN EXISTS (
        SELECT 1 FROM games.room_members m JOIN games.rooms r ON r.id = m.room_id
        WHERE m.user_id = (SELECT auth.uid())::text AND m.active AND NOT m.is_bot
          AND m.room_id = split_part(channel, ':', 2)
          AND r.status <> 'closed' AND r.party_zone IS NOT NULL
          AND channel = 'party:' || r.id || ':' || r.party_zone || ':' || m.user_id
      );
    END $body$;
    REVOKE ALL ON FUNCTION games.party_hint_receiver(text) FROM PUBLIC;
    """)

    # Service supplies only the authorized projection. Recheck membership,
    # zone and both directions of a block at send time. Never accept arbitrary
    # event names, topics or payloads. A Realtime error rolls back just the
    # optional hints, leaving the pose and consent transaction intact.
    op.execute("""
    CREATE FUNCTION games.notify_party_change(
      party text, zone text, sender text, recipients text[]
    ) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $body$
    BEGIN
      IF cardinality(recipients) NOT BETWEEN 1 AND 29
         OR to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NULL THEN
        RETURN;
      END IF;
      PERFORM realtime.send('{}'::jsonb, 'party_changed',
                            'party:' || party || ':' || zone || ':' || m.user_id, true)
      FROM games.rooms r
      JOIN games.room_members s ON s.room_id = r.id AND s.user_id = sender
      JOIN games.room_members m ON m.room_id = r.id AND m.user_id = ANY(recipients)
      JOIN games.party_presence p ON p.room_id = m.room_id AND p.user_id = m.user_id
      WHERE r.id = party AND r.party_zone = zone AND r.status <> 'closed'
        AND s.active AND NOT s.is_bot AND m.active AND NOT m.is_bot AND m.user_id <> sender
        AND p.seen_at > extract(epoch FROM statement_timestamp()) - 10
        AND NOT EXISTS (
          SELECT 1 FROM games.lounge_blocks b
          WHERE b.blocker_id IN (sender, r.owner_id, m.user_id)
            AND b.blocked_id IN (sender, r.owner_id, m.user_id)
        )
        AND NOT EXISTS (
          SELECT 1 FROM games.lounge_bans b
          WHERE b.user_id IN (sender, r.owner_id, m.user_id)
            AND ((b.scope = 'room' AND b.scope_id = party)
              OR (b.scope = 'zone' AND b.scope_id = zone))
            AND (b.expires_at IS NULL OR b.expires_at > extract(epoch FROM statement_timestamp()))
        );
    EXCEPTION WHEN OTHERS THEN
      RETURN;
    END $body$;
    REVOKE ALL ON FUNCTION games.notify_party_change(text, text, text, text[]) FROM PUBLIC;
    """)

    # No change to the existing room or public-lounge policies. Do not grant
    # the client a send function, INSERT policy, or read access to party rows.
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON FUNCTION games.party_hint_receiver(text) FROM anon;
        REVOKE ALL ON FUNCTION games.notify_party_change(text, text, text, text[]) FROM anon;
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON FUNCTION games.notify_party_change(text, text, text, text[]) FROM authenticated;
        IF to_regprocedure('auth.uid()') IS NOT NULL
           AND to_regclass('realtime.messages') IS NOT NULL
           AND to_regprocedure('realtime.topic()') IS NOT NULL THEN
          GRANT EXECUTE ON FUNCTION games.party_hint_receiver(text) TO authenticated;
          CREATE POLICY games_party_receivers ON realtime.messages FOR SELECT TO authenticated
            USING (extension = 'broadcast' AND realtime.topic() LIKE 'party:%'
                   AND (SELECT games.party_hint_receiver(realtime.topic())));
        END IF;
      END IF;
    END $migration$;
    """)


def downgrade() -> None:
    op.execute("""
    DO $migration$ BEGIN
      IF to_regclass('realtime.messages') IS NOT NULL THEN
        DROP POLICY IF EXISTS games_party_receivers ON realtime.messages;
      END IF;
    END $migration$;
    DROP FUNCTION games.party_hint_receiver(text);
    DROP FUNCTION games.notify_party_change(text, text, text, text[]);
    """)
