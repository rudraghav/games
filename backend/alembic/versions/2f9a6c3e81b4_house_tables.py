"""Games between friends at the Frat House tables.

Revision ID: 2f9a6c3e81b4
Revises: 8c42a7f1d06e

One column on the party's room says who is at each table and how their game stands. It is empty for
every current room. The table keeps its RLS and has no new grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "2f9a6c3e81b4"
down_revision = "8c42a7f1d06e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "rooms", sa.Column("house_tables", sa.JSON(), nullable=False, server_default="{}"),
        schema="games",
    )


def downgrade() -> None:
    op.drop_column("rooms", "house_tables", schema="games")
