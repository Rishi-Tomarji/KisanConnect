"""add product catalogue and three-tier pricing fields

Revision ID: 20261212_0003
Revises: 20261212_0002
Create Date: 2026-12-12 01:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261212_0003"
down_revision: Union[str, Sequence[str], None] = "20261212_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add product_catalogue table and pricing metadata on crop_listings."""
    op.create_table(
        "product_catalogue",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("name_en", sa.String(length=140), nullable=False),
        sa.Column("name_hi", sa.String(length=140), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=True),
        sa.Column("default_unit", sa.String(length=24), nullable=False),
        sa.Column("reference_min", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("reference_max", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("reference_per_quintal", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("reference_per_kg", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("source", sa.String(length=160), nullable=False),
        sa.Column("is_live_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["crop_categories.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_product_catalogue")),
        sa.UniqueConstraint("slug", name=op.f("uq_product_catalogue_slug")),
    )
    op.add_column("crop_listings", sa.Column("name_hi", sa.String(length=140), nullable=True))
    op.add_column("crop_listings", sa.Column("grade", sa.String(length=32), nullable=False, server_default="Good"))
    op.add_column("crop_listings", sa.Column("harvest_date", sa.String(length=32), nullable=True))
    op.add_column("crop_listings", sa.Column("delivery_option", sa.String(length=32), nullable=False, server_default="both"))
    op.add_column("crop_listings", sa.Column("mandi_reference_price", sa.Numeric(precision=12, scale=2), nullable=True))
    op.add_column("crop_listings", sa.Column("suggested_min_price", sa.Numeric(precision=12, scale=2), nullable=True))
    op.add_column("crop_listings", sa.Column("suggested_max_price", sa.Numeric(precision=12, scale=2), nullable=True))


def downgrade() -> None:
    op.drop_column("crop_listings", "suggested_max_price")
    op.drop_column("crop_listings", "suggested_min_price")
    op.drop_column("crop_listings", "mandi_reference_price")
    op.drop_column("crop_listings", "delivery_option")
    op.drop_column("crop_listings", "harvest_date")
    op.drop_column("crop_listings", "grade")
    op.drop_column("crop_listings", "name_hi")
    op.drop_table("product_catalogue")
