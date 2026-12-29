"""One shared record for a private party.

Revision ID: 5b1d8e40c7f3
Revises: 3f7c2b9e60da

Which record is on, since when, and who chose it. An empty value means the space's opening
record, so every current party keeps working with no data change. The table keeps its RLS and has
no new grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "5b1d8e40c7f3"
down_revision = "3f7c2b9e60da"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("rooms", sa.Column("party_record", sa.String(24)), schema="games")
    op.add_column("rooms", sa.Column("party_record_at", sa.Float()), schema="games")
    op.add_column("rooms", sa.Column("party_record_by", sa.String(36)), schema="games")


def downgrade() -> None:
    op.drop_column("rooms", "party_record_by", schema="games")
    op.drop_column("rooms", "party_record_at", schema="games")
    op.drop_column("rooms", "party_record", schema="games")
