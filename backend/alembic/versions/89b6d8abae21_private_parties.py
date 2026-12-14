"""A private party belongs to one room, with one latest position per active guest.

Revision ID: 89b6d8abae21
Revises: 63889283cab3

Existing rooms stay unchanged, with no party and the door unlocked. Positions are
accessible only through authorized API calls, with no Realtime or Data API grant.
"""

import sqlalchemy as sa

from alembic import op

revision = "89b6d8abae21"
down_revision = "63889283cab3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("rooms", sa.Column("party_zone", sa.String(32)), schema="games")
    op.add_column("rooms", sa.Column(
        "party_locked", sa.Boolean(), nullable=False, server_default=sa.false()
    ), schema="games")
    op.create_check_constraint(
        "party_not_listed", "rooms", "party_zone IS NULL OR listed_at IS NULL", schema="games"
    )
    op.create_check_constraint(
        "party_lock_active", "rooms", "party_zone IS NOT NULL OR NOT party_locked", schema="games"
    )
    op.create_table(
        "party_presence",
        sa.Column("room_id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), primary_key=True),
        sa.Column("x", sa.Float(), nullable=False),
        sa.Column("z", sa.Float(), nullable=False),
        sa.Column("held", sa.String(12)),
        sa.Column("seen_at", sa.Float(), nullable=False),
        sa.Column("cue", sa.String(12)),
        sa.Column("cue_id", sa.String(36)),
        sa.Column("cue_at", sa.Float()),
        sa.ForeignKeyConstraint(
            ["room_id", "user_id"], ["games.room_members.room_id", "games.room_members.user_id"],
            ondelete="CASCADE",
        ),
        schema="games",
    )
    op.execute("ALTER TABLE games.party_presence ENABLE ROW LEVEL SECURITY")
    op.execute("REVOKE ALL ON games.party_presence FROM PUBLIC")
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'REVOKE ALL ON games.party_presence FROM anon';
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON games.party_presence FROM authenticated';
      END IF;
    END $migration$;
    """)


def downgrade() -> None:
    # Never silently reopen a locked party or retire an active group's space.
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM games.rooms WHERE party_zone IS NOT NULL) THEN
        RAISE EXCEPTION 'End private parties before downgrading';
      END IF;
    END $migration$;
    """)
    op.drop_table("party_presence", schema="games")
    op.drop_constraint("party_lock_active", "rooms", schema="games", type_="check")
    op.drop_constraint("party_not_listed", "rooms", schema="games", type_="check")
    op.drop_column("rooms", "party_locked", schema="games")
    op.drop_column("rooms", "party_zone", schema="games")
