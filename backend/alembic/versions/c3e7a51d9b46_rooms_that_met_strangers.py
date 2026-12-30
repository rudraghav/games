"""Remember that a room was once listed in a public lounge.

Revision ID: c3e7a51d9b46
Revises: a4c81f0e6d27

A private photo is hidden from strangers while a room is listed. Ending the listing does not ask
them to leave, so the room has to remember. Nobody recorded that until now, so every room that
exists today counts as one strangers may have joined. New rooms start private.
The table keeps its RLS and has no new grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "c3e7a51d9b46"
down_revision = "a4c81f0e6d27"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Filled from the default while the column is added, so no row is rewritten.
    op.add_column(
        "rooms", sa.Column("was_listed", sa.Boolean(), nullable=False, server_default=sa.true()),
        schema="games",
    )
    op.alter_column("rooms", "was_listed", server_default=sa.false(), schema="games")


def downgrade() -> None:
    op.drop_column("rooms", "was_listed", schema="games")
