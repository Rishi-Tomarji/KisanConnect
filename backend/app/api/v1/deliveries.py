import hmac
import secrets
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/deliveries", tags=["deliveries"])


class VehicleCreateRequest(BaseModel):
    vehicleCategory: str = "Mini Truck"
    vehicleType: str = Field(min_length=2)
    registrationNumber: str = Field(min_length=4)
    capacityKg: float = Field(gt=0)
    baseFare: float = Field(default=400, gt=0)
    ratePerKm: float = Field(gt=0)
    baseLocation: str = Field(min_length=2)


class DeliveryCreateRequest(BaseModel):
    bookingMode: Literal["farmer_delivery", "buyer_pickup"] = "farmer_delivery"
    pickupLocation: str = Field(min_length=2)
    destination: str = Field(min_length=2)
    vehicleType: str = "Mini Truck (Tata Ace)"
    distanceKm: float = Field(default=45, gt=0, le=3000)
    loadWeight: float = Field(gt=0)
    loadDescription: str = Field(min_length=2)


class DeliveryStatusRequest(BaseModel):
    status: Literal["requested", "accepted", "picked_up", "in_transit", "delivered", "cancelled"]


class DeliveryConfirmRequest(BaseModel):
    otp: str = Field(min_length=4, max_length=6)
    proofOfDelivery: str = Field(min_length=3, max_length=300)


class DeliveryRateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)


def _compute_fare(vehicle_type: str, distance_km: float, load_weight: float) -> dict:
    matched = next((v for v in store.vehicles if v["vehicleType"] == vehicle_type), None)
    base_fare = float(matched.get("baseFare", 450)) if matched else 450.0
    rate_per_km = float(matched.get("ratePerKm", 24)) if matched else 24.0
    distance_charge = round(distance_km * rate_per_km, 2)
    weight_surcharge = round(max(0.0, load_weight - 1000.0) * 0.5, 2)
    total = round(base_fare + distance_charge + weight_surcharge, 2)
    return {
        "baseFare": base_fare,
        "ratePerKm": rate_per_km,
        "distanceKm": distance_km,
        "distanceCharge": distance_charge,
        "weightSurcharge": weight_surcharge,
        "estimatedTotal": total,
        "note": "Estimated demo fare (not live GPS metered)",
    }


@router.get("/vehicles")
def list_vehicles() -> dict:
    with store.lock:
        return {"data": list(store.vehicles)}


@router.post("/vehicles", status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: VehicleCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("transport", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only transport partners can register vehicles",
        )
    vehicle = {
        "id": f"veh-{uuid4().hex[:6]}",
        "providerId": user["id"],
        "providerName": user["name"],
        **payload.model_dump(),
        "isAvailable": True,
        "isDemo": False,
    }
    with store.lock:
        store.vehicles.insert(0, vehicle)
        store.save()
    return vehicle


@router.get("/estimate-fare")
def estimate_fare(
    vehicleType: str = "Mini Truck (Tata Ace)",
    distanceKm: float = 45.0,
    loadWeight: float = 500.0,
) -> dict:
    return _compute_fare(vehicleType, distanceKm, loadWeight)


def _serialize_delivery(delivery: dict, user: dict) -> dict:
    can_see_otp = user.get("role") == "admin" or delivery["requesterId"] == user["id"]
    if can_see_otp:
        return delivery
    return {**delivery, "deliveryOtp": None}


@router.get("")
def list_deliveries(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user.get("role") in ("admin", "transport"):
            items = list(store.deliveries)
        else:
            items = [
                d
                for d in store.deliveries
                if d["requesterId"] == user["id"] or d.get("providerId") == user["id"]
            ]
        return {"data": [_serialize_delivery(d, user) for d in items]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_delivery(
    payload: DeliveryCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    now = _now_iso()
    fare = _compute_fare(payload.vehicleType, payload.distanceKm, payload.loadWeight)
    otp = f"{secrets.randbelow(9000) + 1000}"
    delivery = {
        "id": f"del-{uuid4().hex[:6]}",
        "bookingMode": payload.bookingMode,
        "requesterId": user["id"],
        "requesterName": user["name"],
        "providerId": None,
        "providerName": None,
        "vehicleType": payload.vehicleType,
        "vehicleNumber": None,
        "pickupLocation": payload.pickupLocation,
        "destination": payload.destination,
        "distanceKm": payload.distanceKm,
        "loadWeight": payload.loadWeight,
        "loadDescription": payload.loadDescription,
        "fareBreakdown": fare,
        "estimatedFare": fare["estimatedTotal"],
        "deliveryOtp": otp,
        "otpVerified": False,
        "proofOfDelivery": None,
        "driverRating": None,
        "status": "requested",
        "isDemo": True,
        "createdAt": now,
        "updatedAt": now,
    }
    with store.lock:
        store.deliveries.insert(0, delivery)
        store.log_audit(user["id"], "delivery_requested", "delivery", delivery["id"], {"fare": delivery["estimatedFare"]})
        store.save()
    return delivery


@router.patch("/{delivery_id}/status")
def update_delivery_status(
    delivery_id: str,
    payload: DeliveryStatusRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        delivery = next((d for d in store.deliveries if d["id"] == delivery_id), None)
        if not delivery:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery not found")
        is_admin = user.get("role") == "admin"
        is_requester_cancel = delivery["requesterId"] == user["id"] and payload.status == "cancelled"
        is_assigned_driver = delivery.get("providerId") == user["id"]
        is_driver_claiming = (
            user.get("role") == "transport"
            and not delivery.get("providerId")
            and payload.status == "accepted"
        )
        if not (is_admin or is_requester_cancel or is_assigned_driver or is_driver_claiming):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to update this delivery status",
            )
        delivery["status"] = payload.status
        delivery["updatedAt"] = _now_iso()
        if is_driver_claiming:
            delivery["providerId"] = user["id"]
            delivery["providerName"] = user["name"]
            delivery["vehicleNumber"] = "MH 15 GT 4821"
        store.notify_user(
            delivery["requesterId"],
            "delivery",
            f"Delivery {delivery['id']} is now {payload.status.replace('_', ' ')}",
            f"डिलीवरी {delivery['id']} की स्थिति अब {payload.status} है",
            f"{delivery['pickupLocation']} → {delivery['destination']}",
            f"{delivery['pickupLocation']} → {delivery['destination']}",
        )
        store.save()
        return delivery


@router.post("/{delivery_id}/confirm-delivery")
def confirm_delivery_with_otp(
    delivery_id: str,
    payload: DeliveryConfirmRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        delivery = next((d for d in store.deliveries if d["id"] == delivery_id), None)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        is_allowed = (
            user.get("role") == "admin"
            or delivery["requesterId"] == user["id"]
            or delivery.get("providerId") == user["id"]
            or (user.get("role") == "transport" and not delivery.get("providerId"))
        )
        if not is_allowed:
            raise HTTPException(status_code=403, detail="Not authorized to confirm this delivery")
        attempts = int(delivery.get("otpAttempts", 0))
        if attempts >= 5:
            raise HTTPException(status_code=429, detail="Maximum Delivery OTP verification attempts exceeded")
        if not hmac.compare_digest(payload.otp.strip(), str(delivery.get("deliveryOtp", ""))):
            delivery["otpAttempts"] = attempts + 1
            store.save()
            raise HTTPException(status_code=400, detail="Invalid Delivery OTP")
        delivery["otpVerified"] = True
        delivery["proofOfDelivery"] = payload.proofOfDelivery
        delivery["status"] = "delivered"
        delivery["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "delivery_confirmed_otp", "delivery", delivery_id, {"pod": payload.proofOfDelivery})
        store.save()
        return _serialize_delivery(delivery, user)


@router.post("/{delivery_id}/rate")
def rate_driver(
    delivery_id: str,
    payload: DeliveryRateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        delivery = next((d for d in store.deliveries if d["id"] == delivery_id), None)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        if delivery["requesterId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Only the booking requester can rate the driver")
        delivery["driverRating"] = payload.rating
        store.log_audit(user["id"], "driver_rated", "delivery", delivery_id, {"rating": payload.rating})
        store.save()
        return _serialize_delivery(delivery, user)
