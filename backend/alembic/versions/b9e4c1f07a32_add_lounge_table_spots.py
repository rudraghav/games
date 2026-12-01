"""Lounge tables: the table a listed room holds, and whether others may watch it.

Revision ID: b9e4c1f07a32
Revises: d7a41c9e5b20

`rooms.lounge_spot` is the id of the lounge table a room was started at (for
example `t3` in the salon); NULL means the room takes whichever table is free.
`rooms.watchable` is the host's "Allow watching" switch, on by default: while
on, people in the room's lounge zone may read the table's public view (the same
projection as the big screen, never a hand). Both are plain columns; no data
changes and no Realtime policy changes.
"""

import sqlalchemy as sa

from alembic import op

revision = "b9e4c1f07a32"
down_revision = "d7a41c9e5b20"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "rooms", sa.Column("lounge_spot", sa.String(length=8), nullable=True), schema="games"
    )
    op.add_column(
        "rooms",
        sa.Column("watchable", sa.Boolean(), nullable=False, server_default=sa.true()),
        schema="games",
    )


def downgrade() -> None:
    op.drop_column("rooms", "watchable", schema="games")
    op.drop_column("rooms", "lounge_spot", schema="games")
