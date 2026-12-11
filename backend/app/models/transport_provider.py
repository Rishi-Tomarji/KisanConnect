from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class VehicleType(str, PyEnum):
    TRACTOR_TROLLEY = "tractor_trolley"
    PICKUP_TRUCK = "pickup_truck"
    MINI_TRUCK = "mini_truck"
    HEAVY_TRUCK = "heavy_truck"
    OTHER = "other"


class TransportProvider(Base):
    __tablename__ = "transport_providers"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True
    )
    company_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    license_number: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    service_areas: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    rating: Mapped[float] = mapped_column(default=0.0)
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    total_deliveries: Mapped[int] = mapped_column(Integer, default=0)
    earnings: Mapped[int] = mapped_column(Integer, default=0)
    verification_status: Mapped[str] = mapped_column(String(24), default="pending", index=True)
    verification_documents: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="transport_provider")
    vehicles: Mapped[list["Vehicle"]] = relationship(
        back_populates="provider", cascade="all, delete-orphan"
    )


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(primary_key=True)
    provider_id: Mapped[int] = mapped_column(
        ForeignKey("transport_providers.id", ondelete="CASCADE"), index=True
    )
    vehicle_type: Mapped[VehicleType] = mapped_column(
        Enum(VehicleType), index=True
    )
    registration_number: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    capacity_kg: Mapped[int] = mapped_column(Integer)
    capacity_tonnes: Mapped[float | None] = mapped_column(nullable=True)
    make: Mapped[str | None] = mapped_column(String(100), nullable=True)
    model: Mapped[str | None] = mapped_column(String(100), nullable=True)
    year: Mapped[int | None] = mapped_column(nullable=True)
    insurance_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    insurance_expiry: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fitness_certificate_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    fitness_expiry: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    current_latitude: Mapped[float | None] = mapped_column(nullable=True)
    current_longitude: Mapped[float | None] = mapped_column(nullable=True)
    last_location_update: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    provider: Mapped["TransportProvider"] = relationship(back_populates="vehicles")