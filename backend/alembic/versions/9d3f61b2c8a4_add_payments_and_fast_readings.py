"""Payments, entitlements and fast Tarot reading slots.

Revision ID: 9d3f61b2c8a4
Revises: 5b8e2d0c41f7
"""

import sqlalchemy as sa

from alembic import op

revision = "9d3f61b2c8a4"
down_revision = "5b8e2d0c41f7"
branch_labels = None
depends_on = None

TABLES = ("payments", "payment_events", "entitlements", "tarot_fast_readings")


def upgrade() -> None:
    op.create_table(
        "payments",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("profile_id", sa.String(length=36), nullable=False),
        sa.Column("product", sa.String(length=32), nullable=False),
        sa.Column("provider", sa.String(length=16), nullable=False),
        sa.Column("mode", sa.String(length=8), nullable=False),
        sa.Column("order_id", sa.String(length=64), nullable=False),
        sa.Column("provider_payment_id", sa.String(length=64), nullable=True),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("created_at", sa.Float(), nullable=False),
        sa.Column("paid_at", sa.Float(), nullable=True),
        sa.Column("refunded_at", sa.Float(), nullable=True),
        sa.ForeignKeyConstraint(["profile_id"], ["games.profiles.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_id"),
        sa.UniqueConstraint("provider_payment_id"),
        schema="games",
    )
    op.create_index("ix_games_payments_profile_id", "payments", ["profile_id"], schema="games")
    op.create_table(
        "payment_events",
        sa.Column("event_id", sa.String(length=64), nullable=False),
        sa.Column("type", sa.String(length=48), nullable=False),
        sa.Column("body_sha256", sa.String(length=64), nullable=False),
        sa.Column("received_at", sa.Float(), nullable=False),
        sa.PrimaryKeyConstraint("event_id"),
        schema="games",
    )
    op.create_table(
        "entitlements",
        sa.Column("profile_id", sa.String(length=36), nullable=False),
        sa.Column("product", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("payment_id", sa.String(length=36), nullable=False),
        sa.Column("granted_at", sa.Float(), nullable=False),
        sa.Column("revoked_at", sa.Float(), nullable=True),
        sa.ForeignKeyConstraint(["profile_id"], ["games.profiles.id"]),
        sa.ForeignKeyConstraint(["payment_id"], ["games.payments.id"]),
        sa.PrimaryKeyConstraint("profile_id", "product"),
        schema="games",
    )
    op.create_table(
        "tarot_fast_readings",
        sa.Column("match_id", sa.String(length=36), nullable=False),
        sa.Column("profile_id", sa.String(length=36), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("reserved_at", sa.Float(), nullable=False),
        sa.Column("used_at", sa.Float(), nullable=True),
        sa.Column("model", sa.String(length=48), nullable=True),
        sa.ForeignKeyConstraint(["match_id"], ["games.matches.id"]),
        sa.ForeignKeyConstraint(["profile_id"], ["games.profiles.id"]),
        sa.PrimaryKeyConstraint("match_id"),
        schema="games",
    )
    op.create_index(
        "ix_games_tarot_fast_readings_profile_id", "tarot_fast_readings", ["profile_id"],
        schema="games",
    )
    # Private like every Games table: the API reaches them; Supabase's anon and
    # authenticated roles never do.
    for table in TABLES:
        op.execute(f"ALTER TABLE games.{table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"REVOKE ALL ON games.{table} FROM PUBLIC")


def downgrade() -> None:
    # Only an unused schema can be removed. Once any payment, entitlement or slot
    # exists, those records must survive: use a reviewed corrective revision instead.
    connection = op.get_bind()
    for table in TABLES:
        if connection.execute(sa.text(f"SELECT 1 FROM games.{table} LIMIT 1")).first():
            raise RuntimeError(f"games.{table} holds records; refusing to drop payment data.")
    for table in reversed(("payments", "payment_events", "entitlements", "tarot_fast_readings")):
        op.drop_table(table, schema="games")
