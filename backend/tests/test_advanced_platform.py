from __future__ import annotations

import hashlib
import hmac
import json

from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app


def _login_demo(client: TestClient, role: str, user_id: str | None = None) -> dict[str, str]:
    payload = {"role": role}
    if user_id:
        payload["userId"] = user_id
    res = client.post("/api/v1/auth/demo-login", json=payload)
    assert res.status_code == 200
    token = res.json()["tokens"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


def test_marketplace_multi_photo_scheduled_harvest_favorites_saved_search_and_reviews() -> None:
    with TestClient(app) as client:
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        buyer_headers = _login_demo(client, "consumer", "seed-buyer-amit")
        other_buyer_headers = _login_demo(client, "consumer", "seed-buyer-pooja")

        tiny_img = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

        # >5 photos rejected cleanly
        too_many = client.post(
            "/api/v1/products",
            headers=farmer_headers,
            json={
                "name": "Nashik Potato Harvest",
                "nameHi": "नासिक आलू",
                "categoryId": "cat-veg",
                "price": 32,
                "minAcceptablePrice": 28,
                "unit": "kg",
                "quantity": 100,
                "images": [tiny_img] * 6,
                "isScheduledHarvest": True,
                "expectedHarvestDate": "2026-12-25",
            },
        )
        assert too_many.status_code == 422

        # Valid scheduled harvest with multiple compressed photos, moisture & packaging
        created = client.post(
            "/api/v1/products",
            headers=farmer_headers,
            json={
                "name": "Fresh Harvest Tomato",
                "nameHi": "ताज़ा टमाटर",
                "categoryId": "cat-veg",
                "price": 38,
                "minAcceptablePrice": 32,
                "unit": "kg",
                "quantity": 50,
                "images": [tiny_img, tiny_img],
                "moisturePercent": 11.5,
                "packaging": "Ventilated Plastic Crates",
                "isScheduledHarvest": True,
                "expectedHarvestDate": "2026-12-24",
            },
        )
        assert created.status_code == 201
        prod = created.json()
        assert prod["isScheduledHarvest"] is True
        assert prod["moisturePercent"] == 11.5
        assert len(prod["images"]) == 2

        # Confirm harvest -> becomes live confirmed stock
        confirmed = client.post(
            f"/api/v1/products/{prod['id']}/confirm-harvest",
            headers=farmer_headers,
            params={"availableQuantity": 45},
        )
        assert confirmed.status_code == 200
        assert confirmed.json()["isScheduledHarvest"] is False
        assert confirmed.json()["quantity"] == 45

        # Partial order allocation decrements available stock cleanly & blocks overselling
        order1 = client.post(
            "/api/v1/orders",
            headers=buyer_headers,
            json={
                "items": [{"productId": prod["id"], "quantity": 30}],
                "deliveryAddress": "Dadar APMC, Mumbai",
                "paymentMethod": "upi",
            },
        )
        assert order1.status_code == 201
        order_data = order1.json()
        # Server never trusts frontend payment method to auto-mark paid
        assert order_data["paymentStatus"] == "awaiting_verification"

        # Exceeding remaining stock (15 left) fails
        over_order = client.post(
            "/api/v1/orders",
            headers=other_buyer_headers,
            json={
                "items": [{"productId": prod["id"], "quantity": 20}],
                "deliveryAddress": "Pune Camp",
                "paymentMethod": "cod",
            },
        )
        assert over_order.status_code == 400

        # Favorites & Saved Searches
        fav = client.post(
            "/api/v1/marketplace/favorites",
            headers=buyer_headers,
            json={"targetType": "product", "targetId": prod["id"], "label": prod["name"]},
        )
        assert fav.status_code == 201
        fav_id = fav.json()["id"]
        assert any(f["id"] == fav_id for f in client.get("/api/v1/marketplace/favorites", headers=buyer_headers).json()["data"])

        saved_search = client.post(
            "/api/v1/marketplace/saved-searches",
            headers=buyer_headers,
            json={"query": "Tomato", "maxPrice": 50, "priceAlertEnabled": True},
        )
        assert saved_search.status_code == 201
        assert len(client.get("/api/v1/marketplace/saved-searches", headers=buyer_headers).json()["data"]) >= 1

        recs = client.get("/api/v1/marketplace/recommendations", headers=buyer_headers)
        assert recs.status_code == 200
        assert "data" in recs.json()

        # Verified purchase review works for buyer who ordered, duplicate review blocked
        rev = client.post(
            "/api/v1/marketplace/reviews",
            headers=buyer_headers,
            json={
                "farmerId": "seed-farmer-sunil",
                "productId": prod["id"],
                "orderId": order_data["id"],
                "rating": 5,
                "qualityRating": 5,
                "deliveryRating": 5,
                "comment": "Good crate packaging and clean produce.",
            },
        )
        assert rev.status_code == 201
        assert rev.json()["verifiedPurchase"] is True

        dup_rev = client.post(
            "/api/v1/marketplace/reviews",
            headers=buyer_headers,
            json={
                "farmerId": "seed-farmer-sunil",
                "productId": prod["id"],
                "orderId": order_data["id"],
                "rating": 4,
                "comment": "Duplicate attempt",
            },
        )
        assert dup_rev.status_code == 409

        del_fav = client.delete(f"/api/v1/marketplace/favorites/{fav_id}", headers=buyer_headers)
        assert del_fav.status_code == 200


def test_gaadiconnect_matching_pickup_delivery_otp_return_trips_and_share_links() -> None:
    with TestClient(app) as client:
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        driver_headers = _login_demo(client, "transport")

        # Smart vehicle matcher + itemized fare breakdown
        matched = client.get(
            "/api/v1/deliveries/match",
            params={"pickupLocation": "Lasalgaon", "destination": "Nashik APMC", "loadWeight": 2000, "distanceKm": 42},
        )
        assert matched.status_code == 200
        assert len(matched.json()["data"]) >= 1
        first_match = matched.json()["data"][0]
        assert "matchReasonEn" in first_match
        assert "loadingCharges" in first_match["fareEstimate"]
        assert "unloadingCharges" in first_match["fareEstimate"]

        # Create delivery -> Pickup OTP + Delivery OTP generated
        created = client.post(
            "/api/v1/deliveries",
            headers=farmer_headers,
            json={
                "vehicleType": "Tractor & Hydraulic Trolley",
                "pickupLocation": "Lasalgaon",
                "destination": "Nashik APMC",
                "distanceKm": 40,
                "loadWeight": 1800,
                "loadDescription": "50 Bags Red Onion",
            },
        )
        assert created.status_code == 201
        delivery = created.json()
        assert delivery["pickupOtp"]
        assert delivery["deliveryOtp"]
        delivery_id = delivery["id"]

        # Wrong Pickup OTP increments attempts, valid Pickup OTP moves to in_transit with POD photo
        bad_pickup = client.post(
            f"/api/v1/deliveries/{delivery_id}/confirm-pickup",
            headers=driver_headers,
            json={"otp": "000000"},
        )
        assert bad_pickup.status_code == 400

        tiny_img = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        good_pickup = client.post(
            f"/api/v1/deliveries/{delivery_id}/confirm-pickup",
            headers=driver_headers,
            json={"otp": delivery["pickupOtp"], "pickupPhoto": tiny_img, "notes": "Loaded safely"},
        )
        assert good_pickup.status_code == 200
        assert good_pickup.json()["status"] == "in_transit"
        assert good_pickup.json()["pickupVerified"] is True

        # Shareable tracking link works without revealing phone/live GPS, and can be revoked
        share = client.post(f"/api/v1/deliveries/{delivery_id}/share-link", headers=farmer_headers)
        assert share.status_code == 200
        token = share.json()["trackingToken"]

        pub = client.get(f"/api/v1/deliveries/track/{token}")
        assert pub.status_code == 200
        assert pub.json()["bookingRef"] == delivery_id
        assert "driverPhone" not in pub.json()

        revoked = client.delete(f"/api/v1/deliveries/{delivery_id}/share-link", headers=farmer_headers)
        assert revoked.status_code == 200
        assert client.get(f"/api/v1/deliveries/track/{token}").status_code == 404

        # Confirm delivery OTP + POD photo + authorized evidence check
        good_delivery = client.post(
            f"/api/v1/deliveries/{delivery_id}/confirm-delivery",
            headers=driver_headers,
            json={"otp": delivery["deliveryOtp"], "proofOfDelivery": "Delivered to gate", "deliveryPhoto": tiny_img},
        )
        assert good_delivery.status_code == 200
        assert good_delivery.json()["status"] == "delivered"

        evidence = client.get(f"/api/v1/deliveries/{delivery_id}/evidence", headers=farmer_headers)
        assert evidence.status_code == 200
        assert evidence.json()["pickupPhoto"] == tiny_img
        assert evidence.json()["deliveryPhoto"] == tiny_img

        # Return trip creation & load pooling capacity enforcement
        rt = client.post(
            "/api/v1/deliveries/return-trips",
            headers=driver_headers,
            json={
                "origin": "Mumbai APMC",
                "destination": "Nashik",
                "vehicleType": "Mini Truck (Tata Ace)",
                "availableCapacityKg": 600,
                "ratePerKm": 22,
                "discountPercent": 30,
                "departureDate": "2026-12-20",
            },
        )
        assert rt.status_code == 201
        rt_id = rt.json()["id"]

        over_pool = client.post(
            f"/api/v1/deliveries/return-trips/{rt_id}/book",
            headers=farmer_headers,
            json={"loadWeightKg": 900, "loadDescription": "Crates", "pickupPoint": "Vashi"},
        )
        assert over_pool.status_code == 400

        ok_pool = client.post(
            f"/api/v1/deliveries/return-trips/{rt_id}/book",
            headers=farmer_headers,
            json={"loadWeightKg": 400, "loadDescription": "Empty crates", "pickupPoint": "Vashi"},
        )
        assert ok_pool.status_code == 200
        assert ok_pool.json()["trip"]["availableCapacityKg"] == 200.0


def test_razorpay_signature_and_webhook_verification_plus_disputes_and_risk_indicators(monkeypatch) -> None:
    with TestClient(app) as client:
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        buyer_headers = _login_demo(client, "consumer", "seed-buyer-amit")
        admin_headers = _login_demo(client, "admin")

        prod_res = client.post(
            "/api/v1/products",
            headers=farmer_headers,
            json={
                "name": "Nashik Payment Test Onion",
                "nameHi": "प्याज",
                "categoryId": "cat-veg",
                "price": 45,
                "unit": "kg",
                "quantity": 25,
            },
        )
        assert prod_res.status_code == 201
        prod_id = prod_res.json()["id"]

        order_res = client.post(
            "/api/v1/orders",
            headers=buyer_headers,
            json={
                "items": [{"productId": prod_id, "quantity": 2}],
                "deliveryAddress": "Pune Market Yard",
                "paymentMethod": "razorpay",
            },
        )
        assert order_res.status_code == 201
        order_id = order_res.json()["id"]

        monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_demo123")
        monkeypatch.setenv("RAZORPAY_KEY_SECRET", "supersecret_key_for_tests")
        monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "webhook_secret_for_tests")
        get_settings.cache_clear()

        try:
            # Invalid HMAC rejected
            bad_sig = client.post(
                "/api/v1/payments/verify-signature",
                headers=buyer_headers,
                json={
                    "orderId": order_id,
                    "razorpayOrderId": "order_test_001",
                    "razorpayPaymentId": "pay_test_001",
                    "razorpaySignature": "invalid_hex_sig",
                },
            )
            assert bad_sig.status_code == 400

            # Valid HMAC verifies order -> paid
            valid_sig = hmac.new(
                b"supersecret_key_for_tests",
                b"order_test_001|pay_test_001",
                hashlib.sha256,
            ).hexdigest()
            ok_sig = client.post(
                "/api/v1/payments/verify-signature",
                headers=buyer_headers,
                json={
                    "orderId": order_id,
                    "razorpayOrderId": "order_test_001",
                    "razorpayPaymentId": "pay_test_001",
                    "razorpaySignature": valid_sig,
                },
            )
            assert ok_sig.status_code == 200
            assert ok_sig.json()["paymentStatus"] == "paid"

            # Webhook HMAC verification + idempotency
            wh_body = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": {"id": "pay_test_001", "notes": {"orderId": order_id}}}}}).encode("utf-8")
            wh_sig = hmac.new(b"webhook_secret_for_tests", wh_body, hashlib.sha256).hexdigest()
            wh1 = client.post(
                "/api/v1/payments/webhook/razorpay",
                content=wh_body,
                headers={"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": "evt_unique_1", "Content-Type": "application/json"},
            )
            assert wh1.status_code == 200
            assert wh1.json()["status"] == "processed"

            wh2 = client.post(
                "/api/v1/payments/webhook/razorpay",
                content=wh_body,
                headers={"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": "evt_unique_1", "Content-Type": "application/json"},
            )
            assert wh2.status_code == 200
            assert wh2.json()["status"] == "duplicate_ignored"
        finally:
            get_settings.cache_clear()

        # Dispute / Complaint lifecycle + Appeal + Admin Risk Indicators
        cmp = client.post(
            "/api/v1/complaints",
            headers=buyer_headers,
            json={
                "category": "quality_mismatch",
                "orderId": order_id,
                "subject": "Crushed lower crate tomatoes",
                "description": "Bottom crate suffered transit bruising.",
            },
        )
        assert cmp.status_code == 201
        cmp_id = cmp.json()["id"]

        reviewed = client.patch(
            f"/api/v1/complaints/{cmp_id}/review",
            headers=admin_headers,
            json={"status": "resolved", "resolutionNotes": "Partial credit issued after photo check."},
        )
        assert reviewed.status_code == 200
        assert reviewed.json()["status"] == "resolved"

        appealed = client.post(
            f"/api/v1/complaints/{cmp_id}/appeal",
            headers=buyer_headers,
            json={"appealNote": "Requesting second look at transport handling evidence."},
        )
        assert appealed.status_code == 200
        assert appealed.json()["appealed"] is True

        risk = client.get("/api/v1/admin/risk-indicators", headers=admin_headers)
        assert risk.status_code == 200
        assert "data" in risk.json()
        assert "disclaimer" in risk.json()


def test_kisan_ai_services_fpo_groups_and_support_tickets() -> None:
    with TestClient(app) as client:
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        admin_headers = _login_demo(client, "admin")

        ask = client.post(
            "/api/v1/assistant/ask",
            json={"question": "टमाटर का मंडी भाव क्या है?", "language": "hi", "crop": "Tomato"},
        )
        assert ask.status_code == 200
        assert "answer" in ask.json()
        assert "disclaimer" in ask.json()

        tiny_img = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        leaf = client.post(
            "/api/v1/assistant/analyze-crop-image",
            json={"imageData": tiny_img, "cropName": "Tomato", "notes": "Yellow spots on lower leaves", "language": "en"},
        )
        assert leaf.status_code == 200
        assert leaf.json()["isConfirmedDiagnosis"] is False
        assert "possibleSymptoms" in leaf.json()

        # FPO / Cooperative Group Selling flag
        grp = client.post(
            "/api/v1/groups",
            headers=farmer_headers,
            json={
                "title": "Sahyadri Onion FPO Bulk Pool",
                "cropName": "Onion",
                "targetQuantity": 120,
                "askingPrice": 2100,
                "initialContribution": 40,
                "isFpoCooperative": True,
                "fpoName": "Sahyadri Farmers Co-op",
            },
        )
        assert grp.status_code == 201
        assert grp.json()["isFpoCooperative"] is True
        assert grp.json()["fpoName"] == "Sahyadri Farmers Co-op"

        # Agri Services + Booking + Support Tickets
        srvs = client.get("/api/v1/services")
        assert srvs.status_code == 200
        srv_id = srvs.json()["data"][0]["id"]

        booked = client.post(
            f"/api/v1/services/{srv_id}/book",
            headers=farmer_headers,
            json={"bookingDate": "2026-12-22", "durationUnits": 2, "notes": "Store 40 crates"},
        )
        assert booked.status_code == 201

        faqs = client.get("/api/v1/services/support/faqs")
        assert faqs.status_code == 200
        assert len(faqs.json()["data"]) >= 3

        ticket = client.post(
            "/api/v1/services/support/tickets",
            headers=farmer_headers,
            json={"category": "transport", "subject": "Driver pickup delay", "message": "Need help contacting driver"},
        )
        assert ticket.status_code == 201
        tkt_id = ticket.json()["id"]

        reply = client.post(
            f"/api/v1/services/support/tickets/{tkt_id}/reply",
            headers=admin_headers,
            json={"reply": "We have notified the local transport coordinator.", "status": "in_progress"},
        )
        assert reply.status_code == 200
        assert reply.json()["status"] == "in_progress"
