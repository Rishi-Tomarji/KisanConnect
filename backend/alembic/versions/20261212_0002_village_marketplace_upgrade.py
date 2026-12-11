"""add village marketplace, mandi intelligence, auctions, groups, receipts, and audit logs

Revision ID: 20261212_0002
Revises: 4e5910354eb6
Create Date: 2026-12-12 00:42:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261212_0002"
down_revision: Union[str, Sequence[str], None] = "4e5910354eb6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Apply additive village marketplace schema upgrade without resetting existing tables."""
    op.add_column("profiles", sa.Column("village", sa.String(length=120), nullable=True))
    op.add_column("profiles", sa.Column("district", sa.String(length=120), nullable=True))
    op.add_column("profiles", sa.Column("state", sa.String(length=120), nullable=True))
    op.add_column(
        "profiles",
        sa.Column("preferred_language", sa.String(length=8), nullable=False, server_default="hi"),
    )
    op.add_column(
        "profiles",
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )

    op.create_table(
        "mandi_observations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("commodity", sa.String(length=120), nullable=False),
        sa.Column("variety", sa.String(length=120), nullable=False),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("district", sa.String(length=100), nullable=False),
        sa.Column("mandi", sa.String(length=160), nullable=False),
        sa.Column("min_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("max_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("modal_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("unit", sa.String(length=24), nullable=False),
        sa.Column("observed_date", sa.String(length=32), nullable=False),
        sa.Column("source", sa.String(length=120), nullable=False),
        sa.Column("last_fetched_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_mandi_observations")),
    )

    op.create_table(
        "price_alerts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("commodity", sa.String(length=120), nullable=False),
        sa.Column("mandi", sa.String(length=160), nullable=False),
        sa.Column("direction", sa.String(length=16), nullable=False),
        sa.Column("threshold_per_quintal", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("last_triggered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_price_alerts")),
    )

    op.create_table(
        "crop_auctions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("crop_name", sa.String(length=160), nullable=False),
        sa.Column("variety", sa.String(length=120), nullable=False),
        sa.Column("quality_grade", sa.String(length=64), nullable=False),
        sa.Column("total_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("available_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("unit", sa.String(length=24), nullable=False),
        sa.Column("reserve_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("min_increment", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("bidding_mode", sa.String(length=16), nullable=False),
        sa.Column("allow_negotiation", sa.Boolean(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("available_quantity >= 0", name="auction_qty_nonnegative"),
        sa.CheckConstraint("reserve_price >= 0", name="auction_reserve_nonnegative"),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_crop_auctions")),
    )

    op.create_table(
        "auction_bids",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("auction_id", sa.Integer(), nullable=False),
        sa.Column("buyer_id", sa.Integer(), nullable=False),
        sa.Column("price_per_quintal", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("quantity > 0", name="bid_qty_positive"),
        sa.CheckConstraint("price_per_quintal > 0", name="bid_price_positive"),
        sa.ForeignKeyConstraint(["auction_id"], ["crop_auctions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["buyer_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_auction_bids")),
    )

    op.create_table(
        "group_listings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("crop_name", sa.String(length=120), nullable=False),
        sa.Column("variety", sa.String(length=120), nullable=False),
        sa.Column("village", sa.String(length=160), nullable=False),
        sa.Column("district", sa.String(length=120), nullable=False),
        sa.Column("unit", sa.String(length=24), nullable=False),
        sa.Column("target_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("pooled_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("asking_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_group_listings")),
    )

    op.create_table(
        "group_contributions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("allocated_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("payout_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["group_id"], ["group_listings.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_group_contributions")),
    )

    op.create_table(
        "transaction_receipts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("receipt_number", sa.String(length=48), nullable=False),
        sa.Column("farmer_id", sa.Integer(), nullable=False),
        sa.Column("buyer_id", sa.Integer(), nullable=False),
        sa.Column("crop_name", sa.String(length=160), nullable=False),
        sa.Column("variety", sa.String(length=120), nullable=False),
        sa.Column("agreed_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("weighed_quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("unit", sa.String(length=24), nullable=False),
        sa.Column("rate_per_quintal", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("gross_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("deductions", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("transport_charges", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("final_payable", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("payment_status", sa.String(length=24), nullable=False),
        sa.Column("is_locked", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["buyer_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["farmer_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_transaction_receipts")),
        sa.UniqueConstraint("receipt_number", name=op.f("uq_transaction_receipts_receipt_number")),
    )

    op.create_table(
        "receipt_adjustments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("receipt_id", sa.Integer(), nullable=False),
        sa.Column("actor_id", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("delta_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["receipt_id"], ["transaction_receipts.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_receipt_adjustments")),
    )

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("actor_id", sa.String(length=64), nullable=False),
        sa.Column("action", sa.String(length=120), nullable=False),
        sa.Column("entity_type", sa.String(length=64), nullable=False),
        sa.Column("entity_id", sa.String(length=64), nullable=False),
        sa.Column("details", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_audit_logs")),
    )


def downgrade() -> None:
    op.drop_table("audit_logs")
    op.drop_table("receipt_adjustments")
    op.drop_table("transaction_receipts")
    op.drop_table("group_contributions")
    op.drop_table("group_listings")
    op.drop_table("auction_bids")
    op.drop_table("crop_auctions")
    op.drop_table("price_alerts")
    op.drop_table("mandi_observations")
    op.drop_column("profiles", "is_demo")
    op.drop_column("profiles", "preferred_language")
    op.drop_column("profiles", "state")
    op.drop_column("profiles", "district")
    op.drop_column("profiles", "village")
