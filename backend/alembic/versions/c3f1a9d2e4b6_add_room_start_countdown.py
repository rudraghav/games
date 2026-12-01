"""Rooms: when the host's shared 3-2-1 countdown ends.

Revision ID: c3f1a9d2e4b6
Revises: b9e4c1f07a32

`rooms.starting_at` is the server time (seconds) at which a host's start countdown ends,
or NULL when no countdown is running. Everyone in the room sees the same countdown; the
host's page then starts the match through the normal start, which checks everything again.
A plain nullable column: no data changes and no Realtime policy changes.
"""

import sqlalchemy as sa

from alembic import op

revision = "c3f1a9d2e4b6"
down_revision = "b9e4c1f07a32"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("rooms", sa.Column("starting_at", sa.Float(), nullable=True), schema="games")


def downgrade() -> None:
    op.drop_column("rooms", "starting_at", schema="games")
