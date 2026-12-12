from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import RLock
from typing import Any
from uuid import uuid4

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_password_hash,
    get_token_expiry_minutes,
    verify_password,
)
from app.services.catalogue_data import find_catalogue_item
from app.services.pg_persistence import (
    load_store_from_postgres,
    persist_revoked_jti_to_postgres,
    persist_store_to_postgres,
)
from app.services.pricing_utils import enrich_product_pricing
from app.services.seed_data import CROP_IMAGES, build_seed_state


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _img(photo_id: str) -> str:
    return f"https://images.unsplash.com/{photo_id}?auto=format&fit=crop&w=800&q=80"


@dataclass
class DemoStore:
    lock: RLock = field(default_factory=RLock)
    state_path: Path = field(init=False)
    users: dict[str, dict[str, Any]] = field(default_factory=dict)
    passwords: dict[str, str] = field(default_factory=dict)
    categories: list[dict[str, Any]] = field(default_factory=list)
    product_catalogue: list[dict[str, Any]] = field(default_factory=list)
    products: list[dict[str, Any]] = field(default_factory=list)
    mandi_observations: list[dict[str, Any]] = field(default_factory=list)
    price_alerts: list[dict[str, Any]] = field(default_factory=list)
    auctions: list[dict[str, Any]] = field(default_factory=list)
    bids: list[dict[str, Any]] = field(default_factory=list)
    buyer_requirements: list[dict[str, Any]] = field(default_factory=list)
    group_listings: list[dict[str, Any]] = field(default_factory=list)
    receipts: list[dict[str, Any]] = field(default_factory=list)
    orders: list[dict[str, Any]] = field(default_factory=list)
    conversations: list[dict[str, Any]] = field(default_factory=list)
    messages: dict[str, list[dict[str, Any]]] = field(default_factory=dict)
    offers: list[dict[str, Any]] = field(default_factory=list)
    vehicles: list[dict[str, Any]] = field(default_factory=list)
    deliveries: list[dict[str, Any]] = field(default_factory=list)
    return_trips: list[dict[str, Any]] = field(default_factory=list)
    services: list[dict[str, Any]] = field(default_factory=list)
    service_bookings: list[dict[str, Any]] = field(default_factory=list)
    complaints: list[dict[str, Any]] = field(default_factory=list)
    payments: list[dict[str, Any]] = field(default_factory=list)
    support_tickets: list[dict[str, Any]] = field(default_factory=list)
    notifications: list[dict[str, Any]] = field(default_factory=list)
    audit_logs: list[dict[str, Any]] = field(default_factory=list)
    favorites: list[dict[str, Any]] = field(default_factory=list)
    saved_searches: list[dict[str, Any]] = field(default_factory=list)
    reviews: list[dict[str, Any]] = field(default_factory=list)
    revoked_jtis: set[str] = field(default_factory=set)
    weather_cache: dict[str, Any] = field(default_factory=dict)
    pg_active: bool = False

    def revoke_token_jti(self, jti: str | None) -> None:
        if not jti:
            return
        with self.lock:
            self.revoked_jtis.add(jti)
            if self.pg_active:
                persist_revoked_jti_to_postgres(jti)

    def is_token_revoked(self, jti: str | None) -> bool:
        if not jti:
            return False
        with self.lock:
            return jti in self.revoked_jtis

    def __post_init__(self) -> None:
        self.state_path = Path(get_settings().state_file_path)
        self._load_and_seed()

    def _load_and_seed(self) -> None:
        with self.lock:
            pg_loaded = load_store_from_postgres()
            if pg_loaded is not None:
                self.pg_active = True
                loaded = pg_loaded
            else:
                self.pg_active = False
                loaded = {}
                if self.state_path.exists():
                    try:
                        loaded = json.loads(self.state_path.read_text(encoding="utf-8"))
                    except (OSError, json.JSONDecodeError):
                        loaded = {}

            seed = build_seed_state()
            self.users = loaded.get("users", {})
            self.passwords = loaded.get("passwords", {})
            self.revoked_jtis = set(loaded.get("revoked_jtis", []))
            # Rename legacy misspelled seed-farmer-fule if present from earlier seed
            self.users.pop("seed-farmer-fule", None)
            self.passwords.pop("fule@farmer.kisanconnect.demo", None)

            # Idempotently insert missing seed users without overwriting existing records
            for uid, udata in seed["users"].items():
                if uid not in self.users:
                    self.users[uid] = udata
            for email, pwhash in seed["passwords"].items():
                if email not in self.passwords:
                    self.passwords[email] = pwhash

            for list_key in [
                "categories",
                "product_catalogue",
                "products",
                "mandi_observations",
                "price_alerts",
                "auctions",
                "bids",
                "buyer_requirements",
                "group_listings",
                "receipts",
                "orders",
                "conversations",
                "offers",
                "vehicles",
                "deliveries",
                "return_trips",
                "services",
                "service_bookings",
                "complaints",
                "payments",
                "support_tickets",
                "notifications",
                "audit_logs",
                "favorites",
                "saved_searches",
                "reviews",
            ]:
                existing = [
                    item
                    for item in loaded.get(list_key, [])
                    if not (isinstance(item, dict) and item.get("id") == "seed-prod-fule")
                ]
                existing_ids = {item.get("id") for item in existing if isinstance(item, dict)}
                merged = list(existing)
                for s_item in seed.get(list_key, []):
                    if s_item.get("id") not in existing_ids:
                        merged.append(s_item)
                setattr(self, list_key, merged)

            self.messages = loaded.get("messages", {})
            for cid, msgs in seed["messages"].items():
                if cid not in self.messages:
                    self.messages[cid] = msgs

            self.weather_cache = loaded.get("weather_cache", {})
            self.save()

    def save(self) -> None:
        with self.lock:
            self.state_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "users": self.users,
                "passwords": self.passwords,
                "categories": self.categories,
                "product_catalogue": self.product_catalogue,
                "products": self.products,
                "mandi_observations": self.mandi_observations,
                "price_alerts": self.price_alerts,
                "auctions": self.auctions,
                "bids": self.bids,
                "buyer_requirements": self.buyer_requirements,
                "group_listings": self.group_listings,
                "receipts": self.receipts,
                "orders": self.orders,
                "conversations": self.conversations,
                "messages": self.messages,
                "offers": self.offers,
                "vehicles": self.vehicles,
                "deliveries": self.deliveries,
                "return_trips": self.return_trips,
                "services": self.services,
                "service_bookings": self.service_bookings,
                "complaints": self.complaints,
                "payments": self.payments,
                "support_tickets": self.support_tickets,
                "notifications": self.notifications,
                "audit_logs": self.audit_logs[-500:],
                "favorites": self.favorites,
                "saved_searches": self.saved_searches,
                "reviews": self.reviews,
                "revoked_jtis": list(self.revoked_jtis)[-2000:],
                "weather_cache": self.weather_cache,
            }
            if self.pg_active and persist_store_to_postgres(payload):
                return
            self.state_path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self.state_path.with_suffix(".tmp")
            tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
            tmp.replace(self.state_path)

    @property
    def mandi_prices(self) -> list[dict[str, Any]]:
        """Compatibility property for legacy mandi summary consumers."""
        return [
            {
                "crop": m["commodity"],
                "market": f"{m['mandi']}, {m['state']}",
                "price": m["modalPrice"],
                "pricePerKg": round(float(m["modalPrice"]) / 100.0, 2),
                "unit": m["unit"],
                "change": "+2.4%" if m.get("trend") == "rising" else ("-1.1%" if m.get("trend") == "falling" else "0.0%"),
                "observedDate": m["observedDate"],
                "source": m["source"],
            }
            for m in self.mandi_observations
        ]

    def log_audit(
        self,
        actor_id: str,
        action: str,
        entity_type: str,
        entity_id: str,
        details: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        entry = {
            "id": f"audit-{uuid4().hex[:8]}",
            "actorId": actor_id,
            "action": action,
            "entityType": entity_type,
            "entityId": entity_id,
            "details": details or {},
            "createdAt": _now_iso(),
        }
        with self.lock:
            self.audit_logs.insert(0, entry)
        return entry

    def notify_user(
        self,
        user_id: str,
        notif_type: str,
        title_en: str,
        title_hi: str,
        message_en: str,
        message_hi: str,
    ) -> dict[str, Any]:
        notif = {
            "id": f"notif-{uuid4().hex[:8]}",
            "userId": user_id,
            "type": notif_type,
            "titleEn": title_en,
            "titleHi": title_hi,
            "messageEn": message_en,
            "messageHi": message_hi,
            "read": False,
            "createdAt": _now_iso(),
        }
        with self.lock:
            self.notifications.insert(0, notif)
        return notif

    def _issue_tokens(self, user: dict[str, Any]) -> dict[str, Any]:
        payload = {"sub": user["id"], "role": user["role"], "email": user["email"]}
        expires_minutes = get_token_expiry_minutes()
        return {
            "accessToken": create_access_token(
                payload, expires_delta=timedelta(minutes=expires_minutes)
            ),
            "refreshToken": create_refresh_token(payload),
            "expiresIn": expires_minutes * 60,
            "tokenType": "Bearer",
        }

    def authenticate(self, email: str, password: str) -> tuple[dict[str, Any], dict[str, Any]] | None:
        with self.lock:
            lower = email.lower()
            user = next(
                (
                    u
                    for u in self.users.values()
                    if u["email"].lower() == lower
                    or any(a.lower() == lower for a in u.get("aliases", []))
                ),
                None,
            )
            if not user or not user.get("isActive", True):
                return None
            pw_hash = self.passwords.get(lower) or self.passwords.get(user["email"], "")
            if not verify_password(password, pw_hash):
                return None
            return user, self._issue_tokens(user)

    def demo_login(
        self, role: str, user_id: str | None = None
    ) -> tuple[dict[str, Any], dict[str, Any]] | None:
        with self.lock:
            if user_id:
                user = self.users.get(user_id)
                if not user or not user.get("isActive", True) or not user.get("isDemo", False):
                    return None
                return user, self._issue_tokens(user)
            user = next(
                (u for u in self.users.values() if u["role"] == role and u.get("isDemo", False) and u.get("isActive", True)),
                None,
            )
            if not user:
                return None
            return user, self._issue_tokens(user)

    def register(
        self,
        name: str,
        email: str,
        password: str,
        role: str,
        phone: str | None = None,
        village: str | None = None,
        district: str | None = None,
        state: str | None = None,
        preferred_language: str = "hi",
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        with self.lock:
            if any(u["email"].lower() == email.lower() for u in self.users.values()):
                raise ValueError("Email already registered")
            user_id = f"u-{uuid4().hex[:8]}"
            now = _now_iso()
            loc_village = village or "Demo Village (Not specified)"
            loc_district = district or "Nashik"
            loc_state = state or "Maharashtra"
            user: dict[str, Any] = {
                "id": user_id,
                "email": email,
                "name": name,
                "role": role,
                "phone": phone,
                "village": loc_village,
                "district": loc_district,
                "state": loc_state,
                "preferredLanguage": preferred_language,
                "isDemo": False,
                "isVerifiedReal": False,
                "isVerified": True,
                "isActive": True,
                "createdAt": now,
            }
            if role == "farmer":
                user["farmerProfile"] = {
                    "id": f"fp-{uuid4().hex[:6]}",
                    "userId": user_id,
                    "farmName": f"{name} Farm",
                    "farmLocation": f"{loc_village}, {loc_district}, {loc_state}",
                    "verificationStatus": "pending",
                    "totalProducts": 0,
                    "totalSales": 0,
                    "rating": 5.0,
                    "reviewCount": 0,
                    "salesHistory": [],
                }
            elif role == "consumer":
                user["consumerProfile"] = {
                    "id": f"cp-{uuid4().hex[:6]}",
                    "userId": user_id,
                    "reliabilityScore": 90,
                    "deliveryAddresses": [],
                    "totalOrders": 0,
                    "totalSpent": 0,
                    "rating": 5.0,
                    "reviewCount": 0,
                    "purchaseHistory": [],
                }
            elif role == "transport":
                user["transportProfile"] = {
                    "id": f"tp-{uuid4().hex[:6]}",
                    "userId": user_id,
                    "companyName": f"{name} Logistics",
                    "licenseNumber": "PENDING",
                    "serviceAreas": [loc_district],
                    "isAvailable": True,
                    "rating": 5.0,
                    "reviewCount": 0,
                    "totalDeliveries": 0,
                    "earnings": 0,
                }
            self.users[user_id] = user
            self.passwords[email.lower()] = get_password_hash(password)
            self.log_audit(user_id, "user_registered", "user", user_id, {"role": role})
            self.save()
            return user, self._issue_tokens(user)

    def get_user(self, user_id: str) -> dict[str, Any] | None:
        return self.users.get(user_id)

    def update_user_profile(self, user_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
        with self.lock:
            user = self.users.get(user_id)
            if not user:
                return None
            for field_name in ("name", "phone", "village", "district", "state", "preferredLanguage"):
                if field_name in updates and updates[field_name] is not None:
                    user[field_name] = updates[field_name]
            if user.get("role") == "farmer" and "farmerProfile" in user:
                user["farmerProfile"]["farmLocation"] = (
                    f"{user.get('village', '')}, {user.get('district', '')}, {user.get('state', '')}"
                ).strip(", ")
            self.log_audit(user_id, "profile_updated", "user", user_id, {"fields": list(updates.keys())})
            self.save()
            return user

    def change_user_password(self, user_id: str, current_password: str, new_password: str) -> bool:
        with self.lock:
            user = self.users.get(user_id)
            if not user:
                return False
            email_lower = str(user["email"]).lower()
            pw_hash = self.passwords.get(email_lower) or self.passwords.get(user["email"], "")
            if not verify_password(current_password, pw_hash):
                return False
            self.passwords[email_lower] = get_password_hash(new_password)
            self.log_audit(user_id, "password_changed", "user", user_id, {})
            self.save()
            return True

    def list_catalogue(self, search: str | None = None, category_id: str | None = None) -> list[dict[str, Any]]:
        with self.lock:
            items = list(self.product_catalogue)
        if category_id:
            items = [i for i in items if i["categoryId"] == category_id]
        if search:
            q = search.strip().lower()
            items = [
                i
                for i in items
                if q in i["name"].lower()
                or q in i["nameHi"].lower()
                or q in i["categoryName"].lower()
                or q in i["categoryNameHi"].lower()
            ]
        return items

    def list_products(
        self,
        search: str | None = None,
        category_id: str | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
        is_organic: bool | None = None,
        verified_only: bool | None = None,
        in_stock: bool | None = None,
        farmer_id: str | None = None,
        buyer_district: str | None = None,
        sort_by: str = "newest",
    ) -> list[dict[str, Any]]:
        with self.lock:
            raw_items = list(self.products)
            cat = list(self.product_catalogue)
            obs = list(self.mandi_observations)

        items = [enrich_product_pricing(p, cat, obs, buyer_district=buyer_district) for p in raw_items]

        if search:
            q = search.strip().lower()
            items = [
                p
                for p in items
                if q in p["name"].lower()
                or q in (p.get("nameHi") or "").lower()
                or q in p["farmLocation"].lower()
                or q in p["categoryName"].lower()
                or q in p["description"].lower()
                or q in p["farmerName"].lower()
            ]
        if category_id:
            items = [
                p
                for p in items
                if p["categoryId"] == category_id or p["categoryName"].lower() == category_id.lower()
            ]
        if min_price is not None:
            items = [p for p in items if p["price"] >= min_price]
        if max_price is not None:
            items = [p for p in items if p["price"] <= max_price]
        if is_organic:
            items = [p for p in items if p["isOrganic"]]
        if verified_only:
            items = [p for p in items if p["farmerVerified"]]
        if in_stock:
            items = [p for p in items if p["availableQuantity"] > 0]
        if farmer_id:
            items = [p for p in items if p["farmerId"] == farmer_id]

        if sort_by == "price_asc":
            items.sort(key=lambda p: p["farmerSellingPrice"]["pricePerKg"] or p["price"])
        elif sort_by == "price_desc":
            items.sort(key=lambda p: p["farmerSellingPrice"]["pricePerKg"] or p["price"], reverse=True)
        elif sort_by == "distance_asc":
            items.sort(key=lambda p: p["distanceKm"] if p["distanceKm"] is not None else 99999.0)
        else:
            items.sort(key=lambda p: p.get("createdAt", ""), reverse=True)
        return items

    def get_product(self, product_id: str, buyer_district: str | None = None) -> dict[str, Any] | None:
        with self.lock:
            p = next((item for item in self.products if item["id"] == product_id), None)
            if not p:
                return None
            return enrich_product_pricing(p, self.product_catalogue, self.mandi_observations, buyer_district=buyer_district)

    def create_product(self, user: dict[str, Any], data: dict[str, Any]) -> dict[str, Any]:
        with self.lock:
            now = _now_iso()
            cat = next((c for c in self.categories if c["id"] == data.get("categoryId")), None)
            cat_match = find_catalogue_item(data.get("catalogueId") or data["name"], self.product_catalogue)
            qty = float(data.get("quantity", 1))
            village = data.get("village") or user.get("village") or "Demo Village"
            district = data.get("farmDistrict") or data.get("district") or user.get("district") or "Nashik"
            state = data.get("farmState") or data.get("state") or user.get("state") or "Maharashtra"
            farm_loc = data.get("farmLocation") or f"{village}, {district}, {state}"
            default_img = cat_match["image"] if cat_match else CROP_IMAGES.get("onion", _img("photo-1542838132-92c53300491e"))

            product = {
                "id": f"prod-{uuid4().hex[:6]}",
                "catalogueId": cat_match["id"] if cat_match else data.get("catalogueId"),
                "farmerId": user["id"],
                "farmerName": user["name"],
                "farmerVerified": user.get("isVerified", True),
                "farmerRating": 4.8,
                "farmerReviewCount": 1,
                "village": village,
                "farmLocation": farm_loc,
                "farmState": state,
                "farmDistrict": district,
                "farmPincode": data.get("farmPincode", "422001"),
                "categoryId": data.get("categoryId") or (cat_match["categoryId"] if cat_match else "cat-veg"),
                "categoryName": cat["name"] if cat else (cat_match["categoryName"] if cat_match else "Vegetables"),
                "name": data["name"],
                "nameHi": data.get("nameHi") or (cat_match["nameHi"] if cat_match else data["name"]),
                "grade": data.get("grade", "Good"),
                "description": data.get("description") or f"Fresh {data['name']} from {village}, {district}.",
                "images": data.get("images") or [default_img],
                "price": float(data["price"]),
                "minAcceptablePrice": float(data["minAcceptablePrice"]) if data.get("minAcceptablePrice") else None,
                "manualPriceUnverified": bool(data.get("manualPriceUnverified", False)),
                "unit": data.get("unit", "kg"),
                "quantity": qty,
                "minOrderQuantity": float(data.get("minOrderQuantity", 1)),
                "availableQuantity": qty,
                "reservedQuantity": 0.0,
                "soldQuantity": 0.0,
                "isScheduledHarvest": bool(data.get("isScheduledHarvest", False)),
                "expectedHarvestDate": data.get("expectedHarvestDate"),
                "moisturePercent": data.get("moisturePercent"),
                "packaging": data.get("packaging") or "Standard Sack / Crate",
                "harvestDate": data.get("harvestDate") or now[:10],
                "deliveryOption": data.get("deliveryOption", "both"),
                "isOrganic": bool(data.get("isOrganic", False)),
                "organicCertified": bool(data.get("organicCertified", False)),
                "status": "active",
                "isDemo": bool(user.get("isDemo", False)),
                "views": 0,
                "inquiries": 0,
                "orders": 0,
                "rating": 5.0,
                "reviewCount": 0,
                "createdAt": now,
                "updatedAt": now,
            }
            self.products.insert(0, product)
            self.log_audit(user["id"], "product_created", "product", product["id"], {"name": product["name"], "price": product["price"]})
            self.save()
            return enrich_product_pricing(product, self.product_catalogue, self.mandi_observations)

    def create_order(self, user: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any]:
        with self.lock:
            now = _now_iso()
            items_out: list[dict[str, Any]] = []
            total = 0.0
            farmer_id = "seed-farmer-sunil"
            farmer_name = "Sunil"
            for entry in payload.get("items", []):
                prod = next((p for p in self.products if p["id"] == entry["productId"]), None)
                if not prod:
                    raise ValueError(f"Product {entry['productId']} not found")
                qty = float(entry["quantity"])
                if qty <= 0:
                    raise ValueError("Order quantity must be positive")
                if qty > float(prod["availableQuantity"]):
                    raise ValueError(
                        f"Requested {qty} {prod['unit']} exceeds available stock ({prod['availableQuantity']})"
                    )
                min_qty = float(prod.get("minOrderQuantity", 1))
                if qty < min_qty and float(prod["availableQuantity"]) >= min_qty:
                    raise ValueError(
                        f"Minimum order quantity for {prod['name']} is {min_qty} {prod['unit']}"
                    )
                subtotal = qty * float(prod["price"])
                total += subtotal
                farmer_id = prod["farmerId"]
                farmer_name = prod["farmerName"]
                prod["availableQuantity"] = round(float(prod["availableQuantity"]) - qty, 3)
                prod["soldQuantity"] = round(float(prod.get("soldQuantity", 0.0)) + qty, 3)
                prod["orders"] += 1
                items_out.append(
                    {
                        "productId": prod["id"],
                        "productName": prod["name"],
                        "quantity": qty,
                        "unit": prod["unit"],
                        "unitPrice": prod["price"],
                        "subtotal": subtotal,
                    }
                )
            if not items_out:
                raise ValueError("Order must include at least one item")

            order_id = f"ord-{uuid4().hex[:6]}"
            receipt = self.create_receipt_internal(
                order_id=order_id,
                farmer_id=farmer_id,
                farmer_name=farmer_name,
                buyer_id=user["id"],
                buyer_name=user["name"],
                crop_name=items_out[0]["productName"],
                variety="Standard",
                agreed_quantity=items_out[0]["quantity"],
                weighed_quantity=items_out[0]["quantity"],
                unit=items_out[0]["unit"],
                rate_per_quintal=float(items_out[0]["unitPrice"]),
                transport_charges=450.0,
                deductions=0.0,
                payment_status="awaiting_verification" if payload.get("paymentMethod") != "cod" else "cod_pending",
            )
            order = {
                "id": order_id,
                "orderNumber": f"KC-2026-{1002 + len(self.orders)}",
                "buyerId": user["id"],
                "buyerName": user["name"],
                "farmerId": farmer_id,
                "farmerName": farmer_name,
                "items": items_out,
                "totalAmount": round(total, 2),
                "deliveryAddress": payload.get("deliveryAddress", "Pune, Maharashtra"),
                "paymentMethod": payload.get("paymentMethod", "razorpay_upi"),
                "paymentStatus": "awaiting_verification" if payload.get("paymentMethod") != "cod" else "cod_pending",
                "status": "confirmed",
                "receiptId": receipt["id"],
                "createdAt": now,
                "updatedAt": now,
            }
            self.orders.insert(0, order)
            self.notify_user(
                farmer_id,
                "order",
                f"New order {order['orderNumber']} from {user['name']}",
                f"{user['name']} से नया ऑर्डर {order['orderNumber']} आया",
                f"Total: ₹{order['totalAmount']}. Receipt {receipt['receiptNumber']} created.",
                f"कुल राशि: ₹{order['totalAmount']}। रसीद {receipt['receiptNumber']} बन गई है।",
            )
            self.log_audit(user["id"], "order_created", "order", order_id, {"total": order["totalAmount"]})
            self.save()
            return order

    def create_receipt_internal(
        self,
        order_id: str | None,
        farmer_id: str,
        farmer_name: str,
        buyer_id: str,
        buyer_name: str,
        crop_name: str,
        variety: str,
        agreed_quantity: float,
        weighed_quantity: float,
        unit: str,
        rate_per_quintal: float,
        transport_charges: float = 0.0,
        deductions: float = 0.0,
        deduction_note: str = "Quality & moisture check",
        payment_status: str = "pending",
    ) -> dict[str, Any]:
        gross = round(weighed_quantity * rate_per_quintal, 2)
        final_payable = round(max(0.0, gross - deductions - transport_charges), 2)
        farmer_obj = self.users.get(farmer_id, {})
        receipt = {
            "id": f"rcpt-{uuid4().hex[:6]}",
            "receiptNumber": f"KC-RCPT-{datetime.now(timezone.utc).strftime('%Y')}-{1002 + len(self.receipts)}",
            "orderId": order_id,
            "farmerId": farmer_id,
            "farmerName": farmer_name,
            "farmerVillage": f"{farmer_obj.get('village', 'Demo Village')}, {farmer_obj.get('district', 'Nashik')}",
            "buyerId": buyer_id,
            "buyerName": buyer_name,
            "cropName": crop_name,
            "variety": variety,
            "agreedQuantity": agreed_quantity,
            "weighedQuantity": weighed_quantity,
            "unit": unit,
            "ratePerQuintal": rate_per_quintal,
            "ratePerKg": round(rate_per_quintal / 100.0, 2),
            "grossAmount": gross,
            "deductions": deductions,
            "deductionNote": deduction_note,
            "transportCharges": transport_charges,
            "finalPayable": final_payable,
            "paymentStatus": payment_status,
            "isLocked": True,
            "adjustments": [],
            "createdAt": _now_iso(),
        }
        self.receipts.insert(0, receipt)
        return receipt


store = DemoStore()
