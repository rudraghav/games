"""Lounge foundations: zone tickets, bans, blocks, reports and listed rooms.

Revision ID: c2055535c88c
Revises: 5b8e2d0c41f7
"""

import sqlalchemy as sa

from alembic import op

revision = "c2055535c88c"
down_revision = "5b8e2d0c41f7"
branch_labels = None
depends_on = None

TABLES = ("lounge_tickets", "lounge_bans", "lounge_blocks", "lounge_reports")
PROFILE = "games.profiles.id"


def upgrade() -> None:
    # A nullable column on the existing private rooms table: existing rooms stay
    # unlisted (private), which is also the default for every new room.
    op.add_column("rooms", sa.Column("listed_at", sa.Float(), nullable=True), schema="games")

    op.create_table(
        "lounge_tickets",
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey(PROFILE), primary_key=True),
        sa.Column("zone", sa.String(length=32), nullable=False),
        sa.Column("instance", sa.Integer(), nullable=False),
        sa.Column("topic", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.Float(), nullable=False),
        sa.Column("created_at", sa.Float(), nullable=False),
        schema="games",
    )
    op.create_index(
        "ix_games_lounge_tickets_zone_instance", "lounge_tickets",
        ["zone", "instance", "expires_at"], schema="games",
    )
    op.create_table(
        "lounge_bans",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("scope", sa.String(length=8), nullable=False),
        sa.Column("scope_id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey(PROFILE), nullable=False),
        sa.Column("by_user_id", sa.String(length=36), sa.ForeignKey(PROFILE), nullable=False),
        sa.Column("reason", sa.String(length=200), nullable=True),
        sa.Column("created_at", sa.Float(), nullable=False),
        sa.Column("expires_at", sa.Float(), nullable=True),
        sa.CheckConstraint("scope IN ('zone', 'room')", name="lounge_bans_scope"),
        schema="games",
    )
    op.create_index(
        "ix_games_lounge_bans_scope", "lounge_bans", ["scope", "scope_id", "user_id"],
        unique=True, schema="games",
    )
    op.create_index("ix_games_lounge_bans_user_id", "lounge_bans", ["user_id"], schema="games")
    op.create_table(
        "lounge_blocks",
        sa.Column("blocker_id", sa.String(length=36), sa.ForeignKey(PROFILE), primary_key=True),
        sa.Column("blocked_id", sa.String(length=36), sa.ForeignKey(PROFILE), primary_key=True),
        sa.Column("created_at", sa.Float(), nullable=False),
        schema="games",
    )
    op.create_table(
        "lounge_reports",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("reporter_id", sa.String(length=36), sa.ForeignKey(PROFILE), nullable=False),
        sa.Column("target_id", sa.String(length=36), sa.ForeignKey(PROFILE), nullable=False),
        sa.Column("zone", sa.String(length=32), nullable=True),
        sa.Column("room_id", sa.String(length=36), nullable=True),
        sa.Column("reason", sa.String(length=16), nullable=False),
        sa.Column("note", sa.String(length=500), nullable=False),
        sa.Column("context", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.Float(), nullable=False),
        sa.CheckConstraint(
            "reason IN ('harassment', 'hate', 'sexual', 'spam', 'cheating', 'other')",
            name="lounge_reports_reason",
        ),
        sa.CheckConstraint("char_length(note) <= 500", name="lounge_reports_note"),
        sa.CheckConstraint("(zone IS NULL) <> (room_id IS NULL)", name="lounge_reports_place"),
        schema="games",
    )
    for column in ("reporter_id", "target_id", "created_at"):
        op.create_index(
            f"ix_games_lounge_reports_{column}", "lounge_reports", [column], schema="games"
        )

    # Private like every other Games table: RLS on, no policy, and no grant to the
    # Data API roles. Only the API's own role reads or writes these rows; the
    # Realtime policy below reads tickets through one narrow definer function.
    for table in TABLES:
        op.execute(f"ALTER TABLE games.{table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"REVOKE ALL ON games.{table} FROM PUBLIC")
    op.execute(f"""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        {' '.join(f"EXECUTE 'REVOKE ALL ON games.{t} FROM anon';" for t in TABLES)}
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        {' '.join(f"EXECUTE 'REVOKE ALL ON games.{t} FROM authenticated';" for t in TABLES)}
      END IF;
    END $migration$;
    """)

    # Whether the signed-in Realtime caller holds an unexpired ticket for exactly
    # this channel. SECURITY DEFINER so `authenticated` needs no grant on the
    # table itself; it answers only about the caller (auth.uid()), never about
    # anyone else, and only true or false. An empty search path keeps every name
    # qualified.
    op.execute("""
    CREATE FUNCTION games.lounge_ticket_holder(channel text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $body$
    BEGIN
      RETURN EXISTS (
        SELECT 1 FROM games.lounge_tickets t
        WHERE t.user_id = (SELECT auth.uid())::text
          AND t.topic = channel
          AND t.expires_at > extract(epoch FROM now())
      );
    END $body$;
    REVOKE ALL ON FUNCTION games.lounge_ticket_holder(text) FROM PUBLIC;
    """)
    # Tells a zone instance that someone was removed, so every honest receiver
    # drops them at once; the policy refuses the removed client at its next check.
    # The payload is the removed user's id only. Plain local Postgres has no
    # Realtime, so the call is skipped there, exactly as games.notify_room does.
    op.execute("""
    CREATE FUNCTION games.notify_lounge(channel text, kind text, member text) RETURNS void
    LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $body$
    BEGIN
      IF to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NOT NULL THEN
        PERFORM realtime.send(jsonb_build_object('userId', member), kind, channel, true);
      END IF;
    END $body$;
    REVOKE ALL ON FUNCTION games.notify_lounge(text, text, text) FROM PUBLIC;
    """)
    # Supabase owns auth and Realtime. The room policies (games_room_receivers,
    # games_room_presence) are left exactly as they are; these two only ever
    # match `lounge:` topics. Receiving needs a live ticket for that topic;
    # sending broadcast or presence needs the same.
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION games.lounge_ticket_holder(text) TO authenticated';
      END IF;
      IF to_regprocedure('auth.uid()') IS NOT NULL
         AND to_regclass('realtime.messages') IS NOT NULL
         AND to_regprocedure('realtime.topic()') IS NOT NULL THEN
        EXECUTE 'CREATE POLICY games_lounge_receivers ON realtime.messages FOR SELECT TO authenticated USING (realtime.topic() LIKE ''lounge:%'' AND (SELECT games.lounge_ticket_holder(realtime.topic())))';
        EXECUTE 'CREATE POLICY games_lounge_senders ON realtime.messages FOR INSERT TO authenticated WITH CHECK (extension IN (''broadcast'', ''presence'') AND realtime.topic() LIKE ''lounge:%'' AND (SELECT games.lounge_ticket_holder(realtime.topic())))';
      END IF;
    END $migration$;
    """)


def downgrade() -> None:
    # Loses lounge tickets (minutes long by design), bans, blocks, reports and
    # which rooms were listed. The previous code reads none of them; every room
    # simply becomes private again. The room channel policies are untouched.
    op.execute("""
    DO $migration$ BEGIN
      IF to_regclass('realtime.messages') IS NOT NULL THEN
        EXECUTE 'DROP POLICY IF EXISTS games_lounge_senders ON realtime.messages';
        EXECUTE 'DROP POLICY IF EXISTS games_lounge_receivers ON realtime.messages';
      END IF;
    END $migration$;
    """)
    op.execute("DROP FUNCTION games.notify_lounge(text, text, text)")
    op.execute("DROP FUNCTION games.lounge_ticket_holder(text)")
    for column in ("created_at", "target_id", "reporter_id"):
        op.drop_index(f"ix_games_lounge_reports_{column}", "lounge_reports", schema="games")
    op.drop_table("lounge_reports", schema="games")
    op.drop_table("lounge_blocks", schema="games")
    op.drop_index("ix_games_lounge_bans_user_id", "lounge_bans", schema="games")
    op.drop_index("ix_games_lounge_bans_scope", "lounge_bans", schema="games")
    op.drop_table("lounge_bans", schema="games")
    op.drop_index("ix_games_lounge_tickets_zone_instance", "lounge_tickets", schema="games")
    op.drop_table("lounge_tickets", schema="games")
    op.drop_column("rooms", "listed_at", schema="games")
