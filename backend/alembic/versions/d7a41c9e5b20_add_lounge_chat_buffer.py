"""Lounge chat: a bounded report buffer and a private inbox per ticket holder.

Revision ID: d7a41c9e5b20
Revises: c2055535c88c

Chat bubbles go through the API (`POST /v1/lounge/zones/{zone}/say`), which
delivers each one only to people who share no block with the speaker. A shared
zone channel cannot leave anyone out, so each ticket holder also gets a private
inbox topic, `<their zone topic>:to:<their user id>`, which only they may join
while their ticket lives. The Realtime policies are unchanged: they already
call `games.lounge_ticket_holder(topic)`, which now also answers true for the
caller's own inbox. `lounge_messages` keeps the newest 20 bubbles per zone
instance (and nothing older than an hour) as report context only.
"""

import sqlalchemy as sa

from alembic import op

revision = "d7a41c9e5b20"
down_revision = "c2055535c88c"
branch_labels = None
depends_on = None

TICKET_HOLDER = """
CREATE OR REPLACE FUNCTION games.lounge_ticket_holder(channel text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $body$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM games.lounge_tickets t
    WHERE t.user_id = (SELECT auth.uid())::text
      AND {match}
      AND t.expires_at > extract(epoch FROM now())
  );
END $body$;
"""
# Exactly the zone instance's channel, or the caller's own inbox on it.
WITH_INBOX = "(t.topic = channel OR channel = t.topic || ':to:' || t.user_id)"
# The function as c2055535c88c created it.
WITHOUT_INBOX = "t.topic = channel"


def upgrade() -> None:
    op.create_table(
        "lounge_messages",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("topic", sa.String(length=64), nullable=False),
        sa.Column(
            "user_id", sa.String(length=36), sa.ForeignKey("games.profiles.id"), nullable=False
        ),
        sa.Column("body", sa.String(length=140), nullable=False),
        sa.Column("sent_at", sa.Float(), nullable=False),
        sa.CheckConstraint("char_length(body) <= 140", name="lounge_messages_body"),
        schema="games",
    )
    op.create_index(
        "ix_games_lounge_messages_topic_sent", "lounge_messages", ["topic", "sent_at"],
        schema="games",
    )
    op.create_index(
        "ix_games_lounge_messages_user_id", "lounge_messages", ["user_id"], schema="games"
    )
    op.create_index(
        "ix_games_lounge_messages_sent_at", "lounge_messages", ["sent_at"], schema="games"
    )
    # Private like every other Games table: RLS on, no policy, no Data API grant.
    op.execute("ALTER TABLE games.lounge_messages ENABLE ROW LEVEL SECURITY")
    op.execute("REVOKE ALL ON games.lounge_messages FROM PUBLIC")
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'REVOKE ALL ON games.lounge_messages FROM anon';
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON games.lounge_messages FROM authenticated';
      END IF;
    END $migration$;
    """)
    # CREATE OR REPLACE keeps the function's grants and the policies that call it.
    op.execute(TICKET_HOLDER.format(match=WITH_INBOX))


def downgrade() -> None:
    # Loses at most an hour of bubbles kept for report context; reports already
    # made keep their own copy. Inbox topics stop being admitted.
    op.execute(TICKET_HOLDER.format(match=WITHOUT_INBOX))
    op.drop_index("ix_games_lounge_messages_sent_at", "lounge_messages", schema="games")
    op.drop_index("ix_games_lounge_messages_user_id", "lounge_messages", schema="games")
    op.drop_index("ix_games_lounge_messages_topic_sent", "lounge_messages", schema="games")
    op.drop_table("lounge_messages", schema="games")
