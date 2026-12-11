from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MandiObservation(Base):
    __tablename__ = "mandi_observations"

    id: Mapped[int] = mapped_column(primary_key=True)
    commodity: Mapped[str] = mapped_column(String(120), index=True)
    variety: Mapped[str] = mapped_column(String(120), default="FAQ")
    state: Mapped[str] = mapped_column(String(100), index=True)
    district: Mapped[str] = mapped_column(String(100), index=True)
    mandi: Mapped[str] = mapped_column(String(160), index=True)
    min_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    max_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    modal_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    unit: Mapped[str] = mapped_column(String(24), default="quintal")
    observed_date: Mapped[str] = mapped_column(String(32), index=True)
    source: Mapped[str] = mapped_column(String(120))
    last_fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class PriceAlert(Base):
    __tablename__ = "price_alerts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    commodity: Mapped[str] = mapped_column(String(120), index=True)
    mandi: Mapped[str] = mapped_column(String(160))
    direction: Mapped[str] = mapped_column(String(16), default="above")
    threshold_per_quintal: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_triggered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CropAuction(Base):
    __tablename__ = "crop_auctions"
    __table_args__ = (
        CheckConstraint("available_quantity >= 0", name="auction_qty_nonnegative"),
        CheckConstraint("reserve_price >= 0", name="auction_reserve_nonnegative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    crop_name: Mapped[str] = mapped_column(String(160), index=True)
    variety: Mapped[str] = mapped_column(String(120), default="Standard")
    quality_grade: Mapped[str] = mapped_column(String(64), default="Grade A")
    total_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    available_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    unit: Mapped[str] = mapped_column(String(24), default="quintal")
    reserve_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    min_increment: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=25)
    bidding_mode: Mapped[str] = mapped_column(String(16), default="open")
    allow_negotiation: Mapped[bool] = mapped_column(Boolean, default=True)
    status: Mapped[str] = mapped_column(String(24), default="active", index=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AuctionBid(Base):
    __tablename__ = "auction_bids"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="bid_qty_positive"),
        CheckConstraint("price_per_quintal > 0", name="bid_price_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    auction_id: Mapped[int] = mapped_column(ForeignKey("crop_auctions.id", ondelete="CASCADE"), index=True)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    price_per_quintal: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    status: Mapped[str] = mapped_column(String(24), default="active", index=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class GroupListing(Base):
    __tablename__ = "group_listings"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    crop_name: Mapped[str] = mapped_column(String(120), index=True)
    variety: Mapped[str] = mapped_column(String(120), default="Standard")
    village: Mapped[str] = mapped_column(String(160))
    district: Mapped[str] = mapped_column(String(120))
    unit: Mapped[str] = mapped_column(String(24), default="quintal")
    target_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    pooled_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3), default=0)
    asking_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(24), default="open", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class GroupContribution(Base):
    __tablename__ = "group_contributions"

    id: Mapped[int] = mapped_column(primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("group_listings.id", ondelete="CASCADE"), index=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    allocated_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3), default=0)
    payout_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class TransactionReceipt(Base):
    __tablename__ = "transaction_receipts"

    id: Mapped[int] = mapped_column(primary_key=True)
    receipt_number: Mapped[str] = mapped_column(String(48), unique=True, index=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    crop_name: Mapped[str] = mapped_column(String(160))
    variety: Mapped[str] = mapped_column(String(120))
    agreed_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    weighed_quantity: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    unit: Mapped[str] = mapped_column(String(24), default="quintal")
    rate_per_quintal: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    gross_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    deductions: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    transport_charges: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    final_payable: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    payment_status: Mapped[str] = mapped_column(String(24), default="pending")
    is_locked: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReceiptAdjustment(Base):
    __tablename__ = "receipt_adjustments"

    id: Mapped[int] = mapped_column(primary_key=True)
    receipt_id: Mapped[int] = mapped_column(ForeignKey("transaction_receipts.id", ondelete="CASCADE"), index=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    reason: Mapped[str] = mapped_column(Text)
    delta_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ProductCatalogueItem(Base):
    __tablename__ = "product_catalogue"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    name_en: Mapped[str] = mapped_column(String(140), index=True)
    name_hi: Mapped[str] = mapped_column(String(140), index=True)
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("crop_categories.id", ondelete="SET NULL"), nullable=True
    )
    default_unit: Mapped[str] = mapped_column(String(24), default="kg")
    reference_min: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    reference_max: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    reference_per_quintal: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    reference_per_kg: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    source: Mapped[str] = mapped_column(String(160))
    is_live_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[str] = mapped_column(String(64), index=True)
    action: Mapped[str] = mapped_column(String(120), index=True)
    entity_type: Mapped[str] = mapped_column(String(64), index=True)
    entity_id: Mapped[str] = mapped_column(String(64))
    details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
