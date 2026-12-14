"""Keep private conversation state only on ephemeral party presence.

Revision ID: 7c93f0b21e46
Revises: 68d72a83c610

No new grant, policy, public projection or broadcast. Both fields are null
for all existing guests.
"""

import sqlalchemy as sa

from alembic import op

revision = "7c93f0b21e46"
down_revision = "68d72a83c610"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("party_presence", sa.Column("circle_id", sa.String(36)), schema="games")
    op.add_column(
        "party_presence", sa.Column("circle_state", sa.JSON(none_as_null=True)), schema="games",
    )
    op.create_check_constraint(
        "party_circle_has_id", "party_presence",
        "circle_state IS NULL OR circle_id IS NOT NULL", schema="games",
    )


def downgrade() -> None:
    # A client on the older schema must never renew a circle microphone
    # as a public floor microphone. Drain circles before switching versions.
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM games.party_presence WHERE circle_id IS NOT NULL) THEN
        RAISE EXCEPTION 'End all private circles and clear expired poses before downgrading';
      END IF;
    END $migration$;
    """)
    op.drop_constraint("party_circle_has_id", "party_presence", schema="games", type_="check")
    op.drop_column("party_presence", "circle_state", schema="games")
    op.drop_column("party_presence", "circle_id", schema="games")
