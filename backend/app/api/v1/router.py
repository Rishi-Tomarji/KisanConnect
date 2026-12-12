from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.auctions import router as auctions_router
from app.api.v1.auth import router as auth_router
from app.api.v1.deliveries import router as deliveries_router
from app.api.v1.geo import router as geo_router
from app.api.v1.groups import router as groups_router
from app.api.v1.health import router as health_router
from app.api.v1.mandi import router as mandi_router
from app.api.v1.negotiations import router as negotiations_router
from app.api.v1.orders import router as orders_router
from app.api.v1.products import router as products_router
from app.api.v1.receipts import router as receipts_router
from app.api.v1.translate import router as translate_router
from app.api.v1.weather import router as weather_router

api_router = APIRouter()
api_router.include_router(health_router, tags=["health"])
api_router.include_router(auth_router)
api_router.include_router(products_router)
api_router.include_router(auctions_router)
api_router.include_router(groups_router)
api_router.include_router(orders_router)
api_router.include_router(negotiations_router)
api_router.include_router(deliveries_router)
api_router.include_router(geo_router)
api_router.include_router(mandi_router)
api_router.include_router(receipts_router)
api_router.include_router(weather_router)
api_router.include_router(translate_router)
api_router.include_router(admin_router)
