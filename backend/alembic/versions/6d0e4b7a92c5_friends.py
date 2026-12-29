"""Friends who agreed to be friends, and the browsers that get their invitations.

Revision ID: 6d0e4b7a92c5
Revises: 2f9a6c3e81b4

`friendships` has one row for two people, with the lower id first. `push_devices` keeps the address
and keys a browser's push service issued when its owner turned alerts on. Both start empty.
Private like every other Games table: RLS on, no policy, no Data API grant.
"""

import sqlalchemy as sa

from alembic import op

revision = "6d0e4b7a92c5"
down_revision = "2f9a6c3e81b4"
branch_labels = None
depends_on = None

TABLES = ("friendships", "push_devices")


def upgrade() -> None:
    op.create_table(
        "friendships",
        sa.Column("low_id", sa.String(36), sa.ForeignKey("games.profiles.id"), primary_key=True),
        sa.Column("high_id", sa.String(36), sa.ForeignKey("games.profiles.id"), primary_key=True),
        sa.Column(
            "asked_by", sa.String(36), sa.ForeignKey("games.profiles.id"), nullable=False,
        ),
        sa.Column("created_at", sa.Float(), nullable=False),
        sa.Column("accepted_at", sa.Float(), nullable=True),
        sa.CheckConstraint("low_id < high_id", name="friendship_order"),
        sa.CheckConstraint("asked_by IN (low_id, high_id)", name="friendship_asker"),
        schema="games",
    )
    op.create_index("ix_games_friendships_high_id", "friendships", ["high_id"], schema="games")
    op.create_table(
        "push_devices",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("games.profiles.id"), nullable=False),
        sa.Column("endpoint", sa.String(1024), nullable=False, unique=True),
        sa.Column("p256dh", sa.String(87), nullable=False),
        sa.Column("auth", sa.String(22), nullable=False),
        sa.Column("created_at", sa.Float(), nullable=False),
        schema="games",
    )
    op.create_index("ix_games_push_devices_user_id", "push_devices", ["user_id"], schema="games")
    for table in TABLES:
        op.execute(f"ALTER TABLE games.{table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"REVOKE ALL ON games.{table} FROM PUBLIC")
        op.execute(f"""
        DO $migration$ BEGIN
          IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            EXECUTE 'REVOKE ALL ON games.{table} FROM anon';
          END IF;
          IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            EXECUTE 'REVOKE ALL ON games.{table} FROM authenticated';
          END IF;
        END $migration$;
        """)


def downgrade() -> None:
    # Ends every friendship and turns every alert off.
    for table in TABLES:
        op.drop_table(table, schema="games")
