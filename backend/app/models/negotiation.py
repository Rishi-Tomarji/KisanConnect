from datetime import datetime
from decimal import Decimal
from enum import Enum as PyEnum

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class NegotiationStatus(str, PyEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    COUNTERED = "countered"
    EXPIRED = "expired"


class Negotiation(Base):
    __tablename__ = "negotiations"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    farmer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    consumer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    initial_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    current_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    status: Mapped[NegotiationStatus] = mapped_column(
        Enum(NegotiationStatus), default=NegotiationStatus.PENDING, index=True
    )
    counter_offer_id: Mapped[int] = mapped_column(
        ForeignKey("price_offers.id", ondelete="SET NULL"), nullable=True
    )
    number_of_offers: Mapped[int] = mapped_column(Integer, default=1)
    highest_offer_from_consumer: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=True
    )
    lowest_offer_from_farmer: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=True
    )
    accepted_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    conversation: Mapped["Conversation"] = relationship(back_populates="negotiation")
    product: Mapped["Product | None"] = relationship(back_populates="negotiation")
    highest_offer: Mapped["PriceOffer | None"] = relationship(
        foreign_keys=[consumer_id], back_populates="consumer_negotiation"
    )
    lowest_offer: Mapped["PriceOffer | None"] = relationship(
        foreign_keys=[farmer_id], back_populates="farmer_negotiation"
    )
    order: Mapped["Order | None"] = relationship(back_populates="negotiation")