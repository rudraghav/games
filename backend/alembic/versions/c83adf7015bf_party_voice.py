"""Opaque, expiring voice opt-in on an existing private presence.

Revision ID: c83adf7015bf
Revises: 89b6d8abae21

Existing people stay silent. No media, provider token, user-facing identity or
age is stored here. The table retains its RLS, no policies and no API grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "c83adf7015bf"
down_revision = "89b6d8abae21"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("party_presence", sa.Column("voice_id", sa.String(36)), schema="games")
    op.add_column("party_presence", sa.Column("voice_seen_at", sa.Float()), schema="games")
    op.create_check_constraint(
        "party_voice_active", "party_presence",
        "(voice_id IS NULL) = (voice_seen_at IS NULL)", schema="games",
    )
    op.create_index(
        "ix_party_voice_user", "party_presence", ["user_id"],
        schema="games", postgresql_where=sa.text("voice_id IS NOT NULL"),
    )


def downgrade() -> None:
    # Disable the feature and let every client's six-second lease expire first.
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM games.party_presence
                 WHERE voice_seen_at > EXTRACT(EPOCH FROM clock_timestamp()) - 6) THEN
        RAISE EXCEPTION 'End active voice sessions before downgrading';
      END IF;
    END $migration$;
    """)
    op.drop_index("ix_party_voice_user", table_name="party_presence", schema="games")
    op.drop_constraint("party_voice_active", "party_presence", schema="games", type_="check")
    op.drop_column("party_presence", "voice_seen_at", schema="games")
    op.drop_column("party_presence", "voice_id", schema="games")
