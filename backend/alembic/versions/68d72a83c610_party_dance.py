"""Optional dance step on the existing private floor presence.

Revision ID: 68d72a83c610
Revises: d4bc157f409e

Existing poses are stationary. No defaults, joins, grants or policies change.
"""

import sqlalchemy as sa

from alembic import op

revision = "68d72a83c610"
down_revision = "d4bc157f409e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("party_presence", sa.Column("dance", sa.String(6)), schema="games")
    op.create_check_constraint(
        "party_dance_step", "party_presence",
        "dance IS NULL OR dance IN ('sway', 'bounce', 'spin')", schema="games",
    )


def downgrade() -> None:
    op.drop_constraint("party_dance_step", "party_presence", schema="games", type_="check")
    op.drop_column("party_presence", "dance", schema="games")
