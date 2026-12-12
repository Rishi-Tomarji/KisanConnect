"""add production postgresql persistence tables

Revision ID: 20261212_0004
Revises: 20261212_0003
Create Date: 2026-12-12 11:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261212_0004"
down_revision: Union[str, Sequence[str], None] = "20261212_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "app_accounts",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.String(length=256), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False, server_default="farmer"),
        sa.Column("phone", sa.String(length=32), nullable=True),
        sa.Column("village", sa.String(length=160), nullable=True),
        sa.Column("district", sa.String(length=120), nullable=True),
        sa.Column("state", sa.String(length=120), nullable=True),
        sa.Column("preferred_language", sa.String(length=8), nullable=False, server_default="hi"),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_verified_real", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("extra_data", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_app_accounts_email", "app_accounts", ["email"], unique=True)
    op.create_index("ix_app_accounts_role", "app_accounts", ["role"], unique=False)
    op.create_index("ix_app_accounts_is_demo", "app_accounts", ["is_demo"], unique=False)

    op.create_table(
        "revoked_tokens",
        sa.Column("jti", sa.String(length=64), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("jti"),
    )

    op.create_table(
        "marketplace_documents",
        sa.Column("collection", sa.String(length=64), nullable=False),
        sa.Column("doc_id", sa.String(length=128), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("collection", "doc_id"),
    )


def downgrade() -> None:
    op.drop_table("marketplace_documents")
    op.drop_table("revoked_tokens")
    op.drop_index("ix_app_accounts_is_demo", table_name="app_accounts")
    op.drop_index("ix_app_accounts_role", table_name="app_accounts")
    op.drop_index("ix_app_accounts_email", table_name="app_accounts")
    op.drop_table("app_accounts")
