"""Linked rooms in one private party.

Revision ID: 8c42a7f1d06e
Revises: 5b1d8e40c7f3

A host can open doors from the party's main space to two more. Each guest's position says which
linked space they are in; an empty value means the main one, so current parties need no data
change. Both tables keep their RLS and have no new grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "8c42a7f1d06e"
down_revision = "5b1d8e40c7f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "rooms", sa.Column("party_doors", sa.JSON(), nullable=False, server_default="[]"),
        schema="games",
    )
    op.add_column("party_presence", sa.Column("annex", sa.String(32)), schema="games")


def downgrade() -> None:
    op.drop_column("party_presence", "annex", schema="games")
    op.drop_column("rooms", "party_doors", schema="games")
