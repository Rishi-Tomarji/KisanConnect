import logging

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import (  # noqa: F401
    AppAccount,
    CropCategory,
    CropListing,
    MarketplaceDocument,
    Profile,
    RevokedToken,
    User,
)

logger = logging.getLogger(__name__)


def init_db() -> None:
    """Initialize core tables and default crop categories when PostgreSQL is reachable."""
    try:
        Base.metadata.create_all(bind=engine)
        seed_categories()
    except SQLAlchemyError as exc:
        logger.warning(
            "PostgreSQL unavailable during startup (%s); running with in-memory demo store.",
            exc.__class__.__name__,
        )


def seed_categories() -> None:
    """Seed default crop categories if none exist."""
    with SessionLocal() as session:
        existing = session.execute(select(CropCategory).limit(1)).scalar_one_or_none()
        if existing is not None:
            return

        categories = [
            CropCategory(name="Vegetables", slug="vegetables", description="Fresh vegetables"),
            CropCategory(name="Fruits", slug="fruits", description="Fresh fruits"),
            CropCategory(name="Grains & Cereals", slug="grains-cereals", description="Grains, cereals, and pulses"),
            CropCategory(name="Spices", slug="spices", description="Spices and condiments"),
            CropCategory(name="Dairy", slug="dairy", description="Milk and dairy products"),
            CropCategory(name="Organic", slug="organic", description="Certified organic produce"),
        ]
        session.add_all(categories)
        session.commit()
