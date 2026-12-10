"""Lounge guestbook: visits per day and one signed line per person per day (house-party B8).

Revision ID: 63889283cab3
Revises: c3f1a9d2e4b6

`lounge_visits` records that someone came to a zone on a day: their own calendar day, as
their device said when they entered (the server accepts only a date within a day of its
own). One row per person, zone and day, kept eight days and read only as counts ("14
people came Friday"). `lounge_guestbook` keeps the line someone signed: one per person,
zone and day (signing again that day replaces it), at most 80 characters of plain text,
kept 30 days. The API reads both; both are private like every other Games table (RLS on,
no policy, no Data API grant). No Realtime change.
"""

import sqlalchemy as sa

from alembic import op

revision = "63889283cab3"
down_revision = "c3f1a9d2e4b6"
branch_labels = None
depends_on = None

TABLES = ("lounge_visits", "lounge_guestbook")


def upgrade() -> None:
    op.create_table(
        "lounge_visits",
        sa.Column("zone", sa.String(length=32), primary_key=True),
        sa.Column("day", sa.Date(), primary_key=True),
        sa.Column(
            "user_id", sa.String(length=36), sa.ForeignKey("games.profiles.id"),
            primary_key=True,
        ),
        schema="games",
    )
    op.create_index("ix_games_lounge_visits_day", "lounge_visits", ["day"], schema="games")
    op.create_index(
        "ix_games_lounge_visits_user_id", "lounge_visits", ["user_id"], schema="games"
    )
    op.create_table(
        "lounge_guestbook",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("zone", sa.String(length=32), nullable=False),
        sa.Column(
            "user_id", sa.String(length=36), sa.ForeignKey("games.profiles.id"), nullable=False
        ),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("body", sa.String(length=80), nullable=False),
        sa.Column("signed_at", sa.Float(), nullable=False),
        sa.UniqueConstraint("zone", "user_id", "day", name="lounge_guestbook_one_a_day"),
        sa.CheckConstraint("char_length(body) BETWEEN 1 AND 80", name="lounge_guestbook_body"),
        schema="games",
    )
    op.create_index(
        "ix_games_lounge_guestbook_zone_signed", "lounge_guestbook", ["zone", "signed_at"],
        schema="games",
    )
    op.create_index(
        "ix_games_lounge_guestbook_user_id", "lounge_guestbook", ["user_id"], schema="games"
    )
    op.create_index(
        "ix_games_lounge_guestbook_signed_at", "lounge_guestbook", ["signed_at"], schema="games"
    )
    for table in TABLES:
        # Private like every other Games table: RLS on, no policy, no Data API grant.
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
    # Loses at most eight days of visit counts and 30 days of guestbook lines.
    op.drop_index("ix_games_lounge_guestbook_signed_at", "lounge_guestbook", schema="games")
    op.drop_index("ix_games_lounge_guestbook_user_id", "lounge_guestbook", schema="games")
    op.drop_index("ix_games_lounge_guestbook_zone_signed", "lounge_guestbook", schema="games")
    op.drop_table("lounge_guestbook", schema="games")
    op.drop_index("ix_games_lounge_visits_user_id", "lounge_visits", schema="games")
    op.drop_index("ix_games_lounge_visits_day", "lounge_visits", schema="games")
    op.drop_table("lounge_visits", schema="games")
