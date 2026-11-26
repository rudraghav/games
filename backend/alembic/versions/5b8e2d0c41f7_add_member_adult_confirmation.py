"""Record each member's own 18+ confirmation for a room's adult edition.

Revision ID: 5b8e2d0c41f7
Revises: 3002383be1bd
"""

import sqlalchemy as sa

from alembic import op

revision = "5b8e2d0c41f7"
down_revision = "3002383be1bd"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # One nullable column on the existing private, RLS-protected room_members
    # table: no new grant or policy. Existing members start unconfirmed, so a
    # room already using an adult edition asks each of them once, on the server.
    op.add_column(
        "room_members",
        sa.Column("adult_confirmed_at", sa.Float(), nullable=True),
        schema="games",
    )


def downgrade() -> None:
    # Dropping the column loses only these confirmations; the previous code
    # never reads them and members would simply be asked again after upgrade.
    op.drop_column("room_members", "adult_confirmed_at", schema="games")
