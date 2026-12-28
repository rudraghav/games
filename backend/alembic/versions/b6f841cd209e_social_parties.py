"""Separate the door and the first table in an unlisted house party.

Revision ID: b6f841cd209e
Revises: a92f6d3b7ce1

Existing rooms retain their current game, membership and entry rules. No new
tables, client privileges, policies, publication or changes to invitation data.
"""

import sqlalchemy as sa

from alembic import op

revision = "b6f841cd209e"
down_revision = "a92f6d3b7ce1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for column in (
        sa.Column("party_limit", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("party_access", sa.String(8), nullable=False, server_default="link"),
        sa.Column("party_hangout", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("party_requests", sa.JSON(), nullable=False, server_default="{}"),
    ):
        op.add_column("rooms", column, schema="games")
    for name, rule in (
        ("party_limit_bounds", "party_limit BETWEEN 2 AND 30"),
        ("party_door_policy", "party_access IN ('link', 'named', 'approval')"),
        ("party_hangout_lobby",
         "NOT party_hangout OR (party_zone IS NOT NULL AND status = 'lobby' AND match_id IS NULL)"),
    ):
        op.create_check_constraint(name, "rooms", rule, schema="games")


def downgrade() -> None:
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM games.rooms WHERE party_zone IS NOT NULL AND
                  (party_hangout OR party_limit <> 30 OR party_access <> 'link')) THEN
        RAISE EXCEPTION 'Close parties using attendance or access controls before downgrading';
      END IF;
    END $migration$;
    """)
    for name in ("party_limit_bounds", "party_door_policy", "party_hangout_lobby"):
        op.drop_constraint(name, "rooms", type_="check", schema="games")
    for column in ("party_requests", "party_hangout", "party_access", "party_limit"):
        op.drop_column("rooms", column, schema="games")
