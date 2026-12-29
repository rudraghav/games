"""Friends at a party playing one Last Local run together.

Revision ID: 7b3e9d15c0a4
Revises: 6d0e4b7a92c5

One column on the party's room says who is in each run. It is empty for every current room. The
game itself is never stored. The table keeps its RLS and has no new grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "7b3e9d15c0a4"
down_revision = "6d0e4b7a92c5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "rooms", sa.Column("arcade_runs", sa.JSON(), nullable=False, server_default="[]"),
        schema="games",
    )


def downgrade() -> None:
    op.drop_column("rooms", "arcade_runs", schema="games")
