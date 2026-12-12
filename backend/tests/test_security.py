import base64
import json

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.core.config import Settings
from app.core.security import TokenError, create_refresh_token, verify_token
from app.main import app


def _login_demo(client: TestClient, role: str, user_id: str | None = None) -> dict[str, str]:
    payload: dict[str, str] = {"role": role}
    if user_id:
        payload["userId"] = user_id
    res = client.post("/api/v1/auth/demo-login", json=payload)
    assert res.status_code == 200
    token = res.json()["tokens"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


def test_registration_blocks_admin_and_production_settings_hardening(monkeypatch: pytest.MonkeyPatch) -> None:
    prod_settings = Settings(app_env="production")
    assert prod_settings.demo_login_enabled is False

    with TestClient(app) as client:
        res = client.post(
            "/api/v1/auth/register",
            json={
                "name": "Malicious User",
                "email": "sec-admin-attempt@example.com",
                "password": "StrongPassword123",
                "role": "admin",
            },
        )
        assert res.status_code == 422

        monkeypatch.setattr("app.api.v1.auth.get_settings", lambda: prod_settings)
        demo_blocked = client.post("/api/v1/auth/demo-login", json={"role": "admin"})
        assert demo_blocked.status_code == 403


def test_jwt_alg_none_type_confusion_and_logout_revocation() -> None:
    # Reject unsigned alg=none forged token
    header = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).rstrip(b"=").decode()
    body = base64.urlsafe_b64encode(json.dumps({"sub": "seed-admin-ananya", "exp": 9999999999}).encode()).rstrip(b"=").decode()
    with pytest.raises(TokenError):
        verify_token(f"{header}.{body}.")

    # Reject refresh token presented as access token
    refresh = create_refresh_token({"sub": "seed-farmer-sunil", "role": "farmer"})
    with pytest.raises(TokenError):
        verify_token(refresh, token_type="access")

    # Logout immediately revokes the access token
    with TestClient(app) as client:
        headers = _login_demo(client, "consumer", "seed-buyer-amit")
        me_ok = client.get("/api/v1/auth/me", headers=headers)
        assert me_ok.status_code == 200
        assert me_ok.headers.get("x-content-type-options") == "nosniff"
        assert me_ok.headers.get("x-frame-options") == "DENY"
        assert me_ok.headers.get("cache-control") == "no-store"

        out = client.post("/api/v1/auth/logout", headers=headers)
        assert out.status_code == 200

        me_revoked = client.get("/api/v1/auth/me", headers=headers)
        assert me_revoked.status_code == 401


def test_deactivated_user_blocked_and_sync_requires_auth() -> None:
    with TestClient(app) as client:
        anon_sync = client.post("/api/v1/mandi/sync")
        assert anon_sync.status_code == 401

        admin_headers = _login_demo(client, "admin", "seed-admin-ananya")
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "name": "Temp Security Farmer",
                "email": "sec-temp-farmer@example.com",
                "password": "Password123!",
                "role": "farmer",
            },
        )
        assert reg.status_code == 201
        temp_id = reg.json()["user"]["id"]
        temp_headers = {"Authorization": f"Bearer {reg.json()['tokens']['accessToken']}"}

        # Deactivate temp user
        toggled = client.patch(f"/api/v1/admin/users/{temp_id}/toggle", headers=admin_headers)
        assert toggled.status_code == 200
        assert toggled.json()["isActive"] is False

        blocked = client.get("/api/v1/auth/me", headers=temp_headers)
        assert blocked.status_code == 403

        # Ensure /demo-directory never leaks real registered users
        directory = client.get("/api/v1/auth/demo-directory").json()
        all_dir_ids = {u["id"] for u in directory["farmers"] + directory["buyers"] + directory["others"]}
        assert temp_id not in all_dir_ids


def test_idor_protections_orders_offers_chat_websocket_deliveries_receipts() -> None:
    with TestClient(app) as client:
        sunil_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        rajesh_headers = _login_demo(client, "farmer", "seed-farmer-rajesh")
        amit_headers = _login_demo(client, "consumer", "seed-buyer-amit")
        pooja_headers = _login_demo(client, "consumer", "seed-buyer-pooja")
        suresh_headers = _login_demo(client, "transport", "seed-transport-suresh")

        # 1. Orders: unrelated buyer cannot update order status; buyer cannot mark delivered
        order = client.post(
            "/api/v1/orders",
            headers=amit_headers,
            json={
                "items": [{"productId": "seed-prod-sunil", "quantity": 1}],
                "deliveryAddress": "Pune Market Yard Gate 1",
                "paymentMethod": "razorpay_upi",
            },
        ).json()
        order_id = order["id"]
        assert client.patch(
            f"/api/v1/orders/{order_id}/status",
            headers=pooja_headers,
            json={"status": "delivered"},
        ).status_code == 403
        assert client.patch(
            f"/api/v1/orders/{order_id}/status",
            headers=amit_headers,
            json={"status": "delivered"},
        ).status_code == 403

        # 2. Offers & conversations: non-participants cannot inspect or accept
        conv_id = "conv-sec-private-1"
        offer_res = client.post(
            "/api/v1/negotiations/offers",
            headers=amit_headers,
            json={
                "conversationId": conv_id,
                "productId": "seed-prod-sunil",
                "amount": 1620,
                "quantity": 2,
                "unit": "quintal",
                "message": "Private quote",
            },
        )
        assert offer_res.status_code == 201
        offer_id = offer_res.json()["id"]

        # Ensure conversation record exists with Amit & Sunil only (creating first message in conv_id)
        assert client.post(
            f"/api/v1/negotiations/conversations/{conv_id}/messages",
            headers=amit_headers,
            json={"content": "Hello Sunil"},
        ).status_code == 201

        assert client.post(
            f"/api/v1/negotiations/offers/{offer_id}/respond",
            headers=pooja_headers,
            json={"action": "accept"},
        ).status_code == 403
        assert client.post(
            f"/api/v1/negotiations/offers/{offer_id}/respond",
            headers=amit_headers,
            json={"action": "accept"},
        ).status_code == 403
        assert client.get(
            f"/api/v1/negotiations/conversations/{conv_id}/messages",
            headers=pooja_headers,
        ).status_code == 403

        # WebSocket rejects unauthenticated connections
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(f"/api/v1/negotiations/ws/{conv_id}"):
                pass

        # 3. Receipts: unrelated farmer cannot create or adjust someone else's receipt
        assert client.post(
            "/api/v1/receipts",
            headers=amit_headers,
            json={
                "farmerId": "seed-farmer-sunil",
                "buyerId": "seed-buyer-amit",
                "cropName": "Onion",
                "agreedQuantity": 5,
                "weighedQuantity": 5,
                "ratePerQuintal": 1600,
            },
        ).status_code == 403

        rcpt = client.post(
            "/api/v1/receipts",
            headers=sunil_headers,
            json={
                "farmerId": "seed-farmer-sunil",
                "buyerId": "seed-buyer-amit",
                "cropName": "Onion",
                "agreedQuantity": 5,
                "weighedQuantity": 5,
                "ratePerQuintal": 1600,
            },
        )
        assert rcpt.status_code == 201
        rcpt_id = rcpt.json()["id"]
        assert client.post(
            f"/api/v1/receipts/{rcpt_id}/adjustments",
            headers=rajesh_headers,
            json={"reason": "Unauthorized tamper", "deltaAmount": -500},
        ).status_code == 403

        # 4. Deliveries: OTP hidden from driver listing, non-transport cannot register vehicle, OTP rate limited
        assert client.post(
            "/api/v1/deliveries/vehicles",
            headers=amit_headers,
            json={
                "vehicleType": "Mini Truck",
                "registrationNumber": "MH12AB1234",
                "capacityKg": 1500,
                "ratePerKm": 22,
                "baseLocation": "Pune",
            },
        ).status_code == 403

        deliv = client.post(
            "/api/v1/deliveries",
            headers=sunil_headers,
            json={
                "bookingMode": "farmer_delivery",
                "pickupLocation": "Nashik",
                "destination": "Pune",
                "loadWeight": 400,
                "loadDescription": "4 quintals onion",
            },
        ).json()
        did = deliv["id"]
        driver_list = client.get("/api/v1/deliveries", headers=suresh_headers).json()["data"]
        matched_for_driver = next(d for d in driver_list if d["id"] == did)
        assert matched_for_driver["deliveryOtp"] is None

        # Wrong OTP lockout after 5 attempts
        for _ in range(5):
            r = client.post(
                f"/api/v1/deliveries/{did}/confirm-delivery",
                headers=suresh_headers,
                json={"otp": "9999", "proofOfDelivery": "Attempt"},
            )
            assert r.status_code == 400
        locked = client.post(
            f"/api/v1/deliveries/{did}/confirm-delivery",
            headers=suresh_headers,
            json={"otp": deliv["deliveryOtp"], "proofOfDelivery": "Too late"},
        )
        assert locked.status_code == 429
