"""Profile photos: one small square picture a player chose for themselves.

Revision ID: 3f7c2b9e60da
Revises: b6f841cd209e

`profiles.photo` is the current picture's id and `photo_public` whether strangers in public
lounges may see it (off unless its owner asks). `profile_photos` keeps the picture itself, one
per player, so ordinary profile reads never carry it. Existing players start with no photo.
Private like every other Games table: RLS on, no policy, no Data API grant.
"""

import sqlalchemy as sa

from alembic import op

revision = "3f7c2b9e60da"
down_revision = "b6f841cd209e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("photo", sa.String(36), nullable=True), schema="games")
    op.add_column(
        "profiles",
        sa.Column("photo_public", sa.Boolean(), nullable=False, server_default="false"),
        schema="games",
    )
    op.create_table(
        "profile_photos",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "user_id", sa.String(36), sa.ForeignKey("games.profiles.id"), nullable=False,
            unique=True,
        ),
        sa.Column("image", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.Float(), nullable=False),
        sa.CheckConstraint("octet_length(image) <= 49152", name="profile_photo_size"),
        schema="games",
    )
    op.execute("ALTER TABLE games.profile_photos ENABLE ROW LEVEL SECURITY")
    op.execute("REVOKE ALL ON games.profile_photos FROM PUBLIC")
    op.execute("""
    DO $migration$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'REVOKE ALL ON games.profile_photos FROM anon';
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON games.profile_photos FROM authenticated';
      END IF;
    END $migration$;
    """)


def downgrade() -> None:
    # Deletes every photo. Players keep their names, colours and frames.
    op.drop_table("profile_photos", schema="games")
    op.drop_column("profiles", "photo_public", schema="games")
    op.drop_column("profiles", "photo", schema="games")
