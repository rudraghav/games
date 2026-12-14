"""Private game rooms attached to the party's original table.

Revision ID: d4bc157f409e
Revises: c83adf7015bf

Existing rooms have no parent. A closed table keeps its identity and frees
its slot. No table, public grant, policy, trigger or broadcast is added.
"""

import sqlalchemy as sa

from alembic import op

revision = "d4bc157f409e"
down_revision = "c83adf7015bf"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("rooms", sa.Column("parent_party_id", sa.String(36)), schema="games")
    op.add_column("rooms", sa.Column("party_slot", sa.Integer()), schema="games")
    op.create_foreign_key(
        "fk_rooms_parent_party", "rooms", "rooms", ["parent_party_id"], ["id"],
        source_schema="games", referent_schema="games",
    )
    op.create_check_constraint(
        "party_table_private", "rooms",
        "(parent_party_id IS NULL AND party_slot IS NULL) OR "
        "(parent_party_id IS NOT NULL AND parent_party_id <> id AND party_slot IS NOT NULL "
        "AND party_slot BETWEEN 1 AND 3 AND party_zone IS NULL "
        "AND listed_at IS NULL AND lounge_spot IS NULL)",
        schema="games",
    )
    op.create_index(
        "uq_open_party_slot", "rooms", ["parent_party_id", "party_slot"],
        schema="games", unique=True,
        postgresql_where=sa.text("parent_party_id IS NOT NULL AND status <> 'closed'"),
    )


def downgrade() -> None:
    # Old clients might otherwise let a child room accept its own invitation.
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM games.rooms
                 WHERE parent_party_id IS NOT NULL AND status <> 'closed') THEN
        RAISE EXCEPTION 'Close extra party tables before downgrading';
      END IF;
    END $migration$;
    """)
    op.drop_index("uq_open_party_slot", table_name="rooms", schema="games")
    op.drop_constraint("party_table_private", "rooms", schema="games", type_="check")
    op.drop_constraint("fk_rooms_parent_party", "rooms", schema="games", type_="foreignkey")
    op.drop_column("rooms", "party_slot", schema="games")
    op.drop_column("rooms", "parent_party_id", schema="games")
