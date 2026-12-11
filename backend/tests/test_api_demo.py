from fastapi.testclient import TestClient

from app.main import app


def test_root_and_basic_health() -> None:
    with TestClient(app) as client:
        root_res = client.get("/")
        health_res = client.get("/health")

    assert root_res.status_code == 200
    assert root_res.json()["docs"] == "/docs"
    assert health_res.status_code == 200
    assert health_res.json() == {"status": "ok"}


def test_products_and_mandi_endpoints() -> None:
    with TestClient(app) as client:
        cats = client.get("/api/v1/products/categories")
        prods = client.get("/api/v1/products")
        mandi = client.get("/api/v1/mandi/prices")

    assert cats.status_code == 200
    assert len(cats.json()["data"]) >= 4
    assert prods.status_code == 200
    assert len(prods.json()["data"]) >= 4
    assert mandi.status_code == 200
    assert len(mandi.json()["data"]) >= 4


def test_demo_login_order_and_negotiation_flow() -> None:
    with TestClient(app) as client:
        login_res = client.post("/api/v1/auth/demo-login", json={"role": "consumer"})
        assert login_res.status_code == 200
        token = login_res.json()["tokens"]["accessToken"]
        headers = {"Authorization": f"Bearer {token}"}

        me_res = client.get("/api/v1/auth/me", headers=headers)
        assert me_res.status_code == 200
        assert me_res.json()["user"]["role"] == "consumer"

        order_res = client.post(
            "/api/v1/orders",
            headers=headers,
            json={
                "items": [{"productId": "seed-prod-sunil", "quantity": 2}],
                "deliveryAddress": "Pune Market Yard, Maharashtra",
                "paymentMethod": "razorpay_upi",
            },
        )
        assert order_res.status_code == 201
        assert order_res.json()["totalAmount"] == 3300.0

        offer_res = client.post(
            "/api/v1/negotiations/offers",
            headers=headers,
            json={
                "conversationId": "conv-1",
                "productId": "seed-prod-sunil",
                "amount": 1600,
                "quantity": 5,
                "unit": "quintal",
                "message": "Bulk pickup",
            },
        )
        assert offer_res.status_code == 201
        assert offer_res.json()["status"] == "pending"


def test_admin_stats_requires_admin_role() -> None:
    with TestClient(app) as client:
        farmer_login = client.post("/api/v1/auth/demo-login", json={"role": "farmer"})
        farmer_token = farmer_login.json()["tokens"]["accessToken"]
        forbidden = client.get(
            "/api/v1/admin/stats",
            headers={"Authorization": f"Bearer {farmer_token}"},
        )
        assert forbidden.status_code == 403

        admin_login = client.post("/api/v1/auth/demo-login", json={"role": "admin"})
        admin_token = admin_login.json()["tokens"]["accessToken"]
        stats = client.get(
            "/api/v1/admin/stats",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert stats.status_code == 200
        assert stats.json()["totalUsers"] >= 4
