"""Open circles, waves with a name on them, and Walk your answer.

Revision ID: a4c81f0e6d27
Revises: 7b3e9d15c0a4

Four small columns for a party while it is on. All are empty for every current room. A voice lease
granted before this release belongs to the circle its guest is in, so it is carried over once.
The tables keep their RLS and have no new grants.
"""

import sqlalchemy as sa

from alembic import op

revision = "a4c81f0e6d27"
down_revision = "7b3e9d15c0a4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "rooms", sa.Column("party_question", sa.JSON(), nullable=False, server_default="{}"),
        schema="games",
    )
    op.add_column(
        "room_members", sa.Column("party_answers", sa.JSON(), nullable=False, server_default="{}"),
        schema="games",
    )
    op.add_column(
        "party_presence", sa.Column("cue_to", sa.String(36), nullable=True), schema="games",
    )
    op.add_column(
        "party_presence", sa.Column("voice_circle", sa.String(36), nullable=True), schema="games",
    )
    op.execute(
        "UPDATE games.party_presence SET voice_circle = circle_id "
        "WHERE voice_id IS NOT NULL AND circle_id IS NOT NULL"
    )


def downgrade() -> None:
    op.drop_column("party_presence", "voice_circle", schema="games")
    op.drop_column("party_presence", "cue_to", schema="games")
    op.drop_column("room_members", "party_answers", schema="games")
    op.drop_column("rooms", "party_question", schema="games")
