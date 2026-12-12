from __future__ import annotations

import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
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
    availableRoutes: str = ""
    isRefrigerated: bool = False


class DeliveryCreateRequest(BaseModel):
    bookingMode: Literal["farmer_delivery", "buyer_pickup"] = "farmer_delivery"
    orderId: str | None = None
    pickupLocation: str = Field(min_length=2)
    destination: str = Field(min_length=2)
    vehicleType: str = "Mini Truck (Tata Ace)"
    distanceKm: float = Field(default=45, gt=0, le=3000)
    loadWeight: float = Field(gt=0)
    loadDescription: str = Field(min_length=2)
    scheduledPickupAt: str | None = None
    scheduledDeliveryAt: str | None = None


class DeliveryStatusRequest(BaseModel):
    status: Literal["requested", "accepted", "picked_up", "in_transit", "delivered", "cancelled"]


class PickupConfirmRequest(BaseModel):
    otp: str = Field(min_length=4, max_length=6)
    pickupPhoto: str | None = Field(default=None, max_length=2_500_000)
    notes: str = Field(default="Loaded at farm gate", max_length=300)


class DeliveryConfirmRequest(BaseModel):
    otp: str = Field(min_length=4, max_length=6)
    proofOfDelivery: str = Field(min_length=3, max_length=300)
    deliveryPhoto: str | None = Field(default=None, max_length=2_500_000)
    recipientSignature: str | None = Field(default=None, max_length=200)


class DeliveryRateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)


class ReturnTripCreateRequest(BaseModel):
    vehicleType: str = Field(min_length=2)
    origin: str = Field(min_length=2)
    destination: str = Field(min_length=2)
    availableCapacityKg: float = Field(gt=0)
    ratePerKm: float = Field(gt=0)
    discountPercent: int = Field(default=25, ge=5, le=70)
    departureDate: str = Field(min_length=4)


class ReturnTripBookRequest(BaseModel):
    loadWeightKg: float = Field(gt=0)
    loadDescription: str = Field(min_length=2, max_length=200)
    pickupPoint: str = Field(min_length=2, max_length=200)


def _compute_fare(vehicle_type: str, distance_km: float, load_weight: float) -> dict[str, Any]:
    matched = next((v for v in store.vehicles if v["vehicleType"] == vehicle_type), None)
    base_fare = float(matched.get("baseFare", 450)) if matched else 450.0
    rate_per_km = float(matched.get("ratePerKm", 24)) if matched else 24.0
    distance_charge = round(distance_km * rate_per_km, 2)
    weight_surcharge = round(max(0.0, load_weight - 1000.0) * 0.5, 2)
    loading_charges = round(150.0 + min(300.0, load_weight * 0.1), 2)
    unloading_charges = round(150.0 + min(300.0, load_weight * 0.1), 2)
    waiting_charges = 0.0
    total = round(
        base_fare + distance_charge + weight_surcharge + loading_charges + unloading_charges + waiting_charges,
        2,
    )
    return {
        "baseFare": base_fare,
        "ratePerKm": rate_per_km,
        "distanceKm": distance_km,
        "distanceCharge": distance_charge,
        "weightSurcharge": weight_surcharge,
        "loadingCharges": loading_charges,
        "unloadingCharges": unloading_charges,
        "waitingCharges": waiting_charges,
        "estimatedTotal": total,
        "isEstimateOnly": True,
        "note": "Estimated demo fare (loading/unloading included; confirm final quotation with transporter)",
    }


def _serialize_delivery(delivery: dict[str, Any], user: dict[str, Any]) -> dict[str, Any]:
    can_see_otp = user.get("role") == "admin" or delivery["requesterId"] == user["id"]
    if can_see_otp:
        return delivery
    return {
        **delivery,
        "deliveryOtp": None,
        "pickupOtp": None,
        "pickupPhoto": None,
        "deliveryPhoto": None,
    }


@router.get("/vehicles")
def list_vehicles() -> dict:
    with store.lock:
        return {"data": list(store.vehicles)}


@router.get("/match")
def match_vehicles(
    pickupLocation: str = Query(default=""),
    destination: str = Query(default=""),
    distanceKm: float = Query(default=60.0, gt=0, le=3000),
    loadWeight: float = Query(default=500.0, gt=0),
    requireRefrigerated: bool = False,
) -> dict:
    """Smart vehicle matcher ranking fleet options by capacity fit, location match, and estimated cost."""
    with store.lock:
        fleet = list(store.vehicles)

    pickup_tokens = {w.strip().lower() for w in pickupLocation.replace(",", " ").split() if len(w.strip()) >= 3}
    matches = []
    for veh in fleet:
        if not veh.get("isAvailable", True):
            continue
        cap = float(veh.get("capacityKg", 0))
        if cap < loadWeight:
            continue
        is_fridge = bool(veh.get("isRefrigerated") or "refrigerated" in veh.get("vehicleCategory", "").lower())
        if requireRefrigerated and not is_fridge:
            continue

        fare = _compute_fare(veh["vehicleType"], distanceKm, loadWeight)
        base_loc = str(veh.get("baseLocation", "")).lower()
        loc_match = any(tok in base_loc for tok in pickup_tokens)
        headroom_ratio = round(loadWeight / cap, 2) if cap > 0 else 1.0
        score = 60.0 + (20.0 if loc_match else 0.0) + (headroom_ratio * 15.0) - (fare["estimatedTotal"] / 1000.0)

        reason_en = f"Fits {loadWeight:g} kg inside {cap:g} kg capacity"
        reason_hi = f"{cap:g} किलो क्षमता में {loadWeight:g} किलो लोड के लिए उपयुक्त"
        if loc_match:
            reason_en += f" · Near {veh.get('baseLocation')}"
            reason_hi += f" · {veh.get('baseLocation')} के पास उपलब्ध"

        matches.append(
            {
                **veh,
                "score": round(score, 1),
                "fareEstimate": fare,
                "matchReasonEn": reason_en,
                "matchReasonHi": reason_hi,
                "routeNote": f"{pickupLocation or 'Origin'} → {destination or 'Destination'}",
            }
        )

    matches.sort(key=lambda x: x["score"], reverse=True)
    return {"count": len(matches), "data": matches}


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


@router.get("/return-trips")
def list_return_trips() -> dict:
    with store.lock:
        items = [rt for rt in store.return_trips if rt.get("status") == "open" and float(rt.get("availableCapacityKg", 0)) > 0]
    return {"data": items}


@router.post("/return-trips", status_code=status.HTTP_201_CREATED)
def create_return_trip(
    payload: ReturnTripCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("transport", "admin"):
        raise HTTPException(status_code=403, detail="Only transport drivers can publish return trips")
    trip = {
        "id": f"rt-{uuid4().hex[:6]}",
        "providerId": user["id"],
        "providerName": user["name"],
        "vehicleType": payload.vehicleType,
        "origin": payload.origin,
        "destination": payload.destination,
        "availableCapacityKg": float(payload.availableCapacityKg),
        "ratePerKm": float(payload.ratePerKm),
        "discountPercent": payload.discountPercent,
        "departureDate": payload.departureDate,
        "status": "open",
        "bookings": [],
        "isDemo": False,
        "createdAt": _now_iso(),
    }
    with store.lock:
        store.return_trips.insert(0, trip)
        store.log_audit(user["id"], "return_trip_published", "return_trip", trip["id"], {"origin": payload.origin})
        store.save()
    return trip


@router.post("/return-trips/{trip_id}/book")
def book_return_trip_pool(
    trip_id: str,
    payload: ReturnTripBookRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        trip = next((rt for rt in store.return_trips if rt["id"] == trip_id), None)
        if not trip:
            raise HTTPException(status_code=404, detail="Return trip not found")
        if trip.get("status") != "open":
            raise HTTPException(status_code=400, detail="Return trip is closed")
        avail = float(trip.get("availableCapacityKg", 0))
        if payload.loadWeightKg > avail:
            raise HTTPException(status_code=400, detail=f"Requested {payload.loadWeightKg} kg exceeds spare capacity ({avail} kg)")
        trip["availableCapacityKg"] = round(avail - float(payload.loadWeightKg), 2)
        booking = {
            "id": f"pool-{uuid4().hex[:6]}",
            "shipperId": user["id"],
            "shipperName": user["name"],
            "loadWeightKg": float(payload.loadWeightKg),
            "loadDescription": payload.loadDescription,
            "pickupPoint": payload.pickupPoint,
            "createdAt": _now_iso(),
        }
        trip.setdefault("bookings", []).append(booking)
        if trip["availableCapacityKg"] <= 0:
            trip["status"] = "full"
        store.notify_user(
            trip["providerId"],
            "return_trip_booked",
            f"Return load pooled ({payload.loadWeightKg} kg)",
            f"वापसी ट्रिप में {payload.loadWeightKg} किलो लोड बुक हुआ",
            f"{payload.loadDescription} from {payload.pickupPoint}",
            f"{payload.pickupPoint} से {payload.loadDescription}",
        )
        store.save()
        return {"trip": trip, "booking": booking}


@router.get("/track/{tracking_token}")
def get_public_tracking_status(tracking_token: str) -> dict:
    """Safe shareable tracking view (no driver phone or live coordinates exposed)."""
    with store.lock:
        delivery = next(
            (d for d in store.deliveries if d.get("trackingToken") == tracking_token),
            None,
        )
    if not delivery:
        raise HTTPException(status_code=404, detail="Tracking link is invalid or revoked")
    exp = delivery.get("trackingTokenExpiresAt")
    if exp:
        try:
            if datetime.now(timezone.utc) > datetime.fromisoformat(str(exp).replace("Z", "+00:00")):
                raise HTTPException(status_code=410, detail="Tracking link has expired")
        except ValueError:
            pass
    return {
        "bookingRef": delivery["id"],
        "status": delivery["status"],
        "pickupLocation": delivery["pickupLocation"],
        "destination": delivery["destination"],
        "vehicleType": delivery["vehicleType"],
        "pickupVerified": bool(delivery.get("pickupVerified", False)),
        "otpVerified": bool(delivery.get("otpVerified", False)),
        "estimatedArrival": delivery.get("scheduledDeliveryAt") or "Estimated within 24h of pickup",
        "updatedAt": delivery["updatedAt"],
    }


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
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    fare = _compute_fare(payload.vehicleType, payload.distanceKm, payload.loadWeight)
    pickup_otp = f"{secrets.randbelow(9000) + 1000}"
    delivery_otp = f"{secrets.randbelow(9000) + 1000}"
    delivery = {
        "id": f"del-{uuid4().hex[:6]}",
        "orderId": payload.orderId,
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
        "scheduledPickupAt": payload.scheduledPickupAt,
        "scheduledDeliveryAt": payload.scheduledDeliveryAt,
        "fareBreakdown": fare,
        "estimatedFare": fare["estimatedTotal"],
        "pickupOtp": pickup_otp,
        "pickupVerified": False,
        "pickupPhoto": None,
        "deliveryOtp": delivery_otp,
        "otpVerified": False,
        "otpExpiresAt": (now + timedelta(hours=72)).isoformat(),
        "proofOfDelivery": None,
        "deliveryPhoto": None,
        "recipientSignature": None,
        "trackingToken": None,
        "trackingTokenExpiresAt": None,
        "driverRating": None,
        "status": "requested",
        "isDemo": bool(user.get("isDemo", False)),
        "createdAt": now_iso,
        "updatedAt": now_iso,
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
            and payload.status in ("accepted", "picked_up", "in_transit")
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
        return _serialize_delivery(delivery, user)


@router.post("/{delivery_id}/confirm-pickup")
def confirm_pickup_with_otp(
    delivery_id: str,
    payload: PickupConfirmRequest,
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
            raise HTTPException(status_code=403, detail="Not authorized to confirm pickup")
        attempts = int(delivery.get("pickupOtpAttempts", 0))
        if attempts >= 5:
            raise HTTPException(status_code=429, detail="Maximum Pickup OTP attempts exceeded")
        if not hmac.compare_digest(payload.otp.strip(), str(delivery.get("pickupOtp", ""))):
            delivery["pickupOtpAttempts"] = attempts + 1
            store.save()
            raise HTTPException(status_code=400, detail="Invalid Pickup OTP")
        if user.get("role") == "transport" and not delivery.get("providerId"):
            delivery["providerId"] = user["id"]
            delivery["providerName"] = user["name"]
        delivery["pickupVerified"] = True
        if payload.pickupPhoto and payload.pickupPhoto.startswith("data:image/"):
            delivery["pickupPhoto"] = payload.pickupPhoto
        delivery["status"] = "in_transit"
        delivery["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "pickup_confirmed_otp", "delivery", delivery_id, {"notes": payload.notes})
        store.save()
        return _serialize_delivery(delivery, user)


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
        if payload.deliveryPhoto and payload.deliveryPhoto.startswith("data:image/"):
            delivery["deliveryPhoto"] = payload.deliveryPhoto
        if payload.recipientSignature:
            delivery["recipientSignature"] = payload.recipientSignature
        delivery["status"] = "delivered"
        delivery["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "delivery_confirmed_otp", "delivery", delivery_id, {"pod": payload.proofOfDelivery})
        store.save()
        return _serialize_delivery(delivery, user)


@router.get("/{delivery_id}/evidence")
def get_delivery_evidence(delivery_id: str, user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        delivery = next((d for d in store.deliveries if d["id"] == delivery_id), None)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        if (
            user.get("role") != "admin"
            and delivery["requesterId"] != user["id"]
            and delivery.get("providerId") != user["id"]
        ):
            raise HTTPException(status_code=403, detail="Not authorized to access delivery evidence")
        return {
            "deliveryId": delivery["id"],
            "pickupVerified": bool(delivery.get("pickupVerified")),
            "otpVerified": bool(delivery.get("otpVerified")),
            "proofOfDelivery": delivery.get("proofOfDelivery"),
            "pickupPhoto": delivery.get("pickupPhoto"),
            "deliveryPhoto": delivery.get("deliveryPhoto"),
            "recipientSignature": delivery.get("recipientSignature"),
            "updatedAt": delivery["updatedAt"],
        }


@router.post("/{delivery_id}/share-link")
def create_shareable_tracking_link(
    delivery_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        delivery = next((d for d in store.deliveries if d["id"] == delivery_id), None)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        if (
            user.get("role") != "admin"
            and delivery["requesterId"] != user["id"]
            and delivery.get("providerId") != user["id"]
        ):
            raise HTTPException(status_code=403, detail="Not authorized to create tracking link")
        token = secrets.token_urlsafe(16)
        expires = (datetime.now(timezone.utc) + timedelta(hours=72)).isoformat()
        delivery["trackingToken"] = token
        delivery["trackingTokenExpiresAt"] = expires
        store.log_audit(user["id"], "tracking_link_created", "delivery", delivery_id, {})
        store.save()
        return {"trackingToken": token, "expiresAt": expires, "path": f"/track/{token}"}


@router.delete("/{delivery_id}/share-link")
def revoke_tracking_link(delivery_id: str, user: dict = Depends(get_current_user)) -> dict[str, str]:
    with store.lock:
        delivery = next((d for d in store.deliveries if d["id"] == delivery_id), None)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        if user.get("role") != "admin" and delivery["requesterId"] != user["id"]:
            raise HTTPException(status_code=403, detail="Not authorized to revoke tracking link")
        delivery["trackingToken"] = None
        delivery["trackingTokenExpiresAt"] = None
        store.save()
    return {"status": "revoked"}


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
