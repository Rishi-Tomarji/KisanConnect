from fastapi.testclient import TestClient

from app.main import app
from app.services.catalogue_data import GRAINS_PULSES_CATALOGUE_RAW, VEGETABLE_CATALOGUE_RAW
from app.services.pricing_utils import (
    compute_district_distance_km,
    convert_between_units,
    convert_price_units,
)


def _login_demo(client: TestClient, role: str, user_id: str | None = None) -> dict[str, str]:
    payload: dict[str, str] = {"role": role}
    if user_id:
        payload["userId"] = user_id
    res = client.post("/api/v1/auth/demo-login", json=payload)
    assert res.status_code == 200
    token = res.json()["tokens"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


def test_catalogue_contains_all_25_vegetables_and_9_grains_pulses() -> None:
    assert len(VEGETABLE_CATALOGUE_RAW) == 25
    assert len(GRAINS_PULSES_CATALOGUE_RAW) == 9

    with TestClient(app) as client:
        all_res = client.get("/api/v1/products/catalogue")
        veg_res = client.get("/api/v1/products/catalogue", params={"categoryId": "cat-veg"})
        grain_res = client.get("/api/v1/products/catalogue", params={"categoryId": "cat-grain"})
        hindi_search = client.get("/api/v1/products/catalogue", params={"search": "अरहर"})
        english_search = client.get("/api/v1/products/catalogue", params={"search": "Coriander"})

    assert all_res.status_code == 200
    body = all_res.json()
    assert body["count"] == 34
    assert "indicative" in body["notice"].lower()

    assert veg_res.status_code == 200
    assert veg_res.json()["count"] == 25
    veg_by_name = {item["name"]: item for item in veg_res.json()["data"]}
    assert veg_by_name["Potato"]["nameHi"] == "आलू"
    assert veg_by_name["Potato"]["referenceMin"] == 25
    assert veg_by_name["Potato"]["referenceMax"] == 50
    assert veg_by_name["Mint"]["nameHi"] == "पुदीना"
    assert veg_by_name["Mint"]["defaultUnit"] == "bunch"
    assert veg_by_name["Mint"]["referenceModalPerUnit"] == 10
    assert all(item["isLiveVerified"] is False for item in veg_res.json()["data"])

    assert grain_res.status_code == 200
    assert grain_res.json()["count"] == 9
    grain_by_name = {item["name"]: item for item in grain_res.json()["data"]}
    assert grain_by_name["Wheat"]["nameHi"] == "गेहूं"
    assert grain_by_name["Wheat"]["referencePerQuintal"] == 2951.08
    assert grain_by_name["Wheat"]["referencePerKg"] == 29.51
    assert grain_by_name["Tur/Arhar Dal"]["nameHi"] == "अरहर दाल"
    assert grain_by_name["Tur/Arhar Dal"]["referencePerQuintal"] == 12794.76
    assert grain_by_name["Tur/Arhar Dal"]["referencePerKg"] == 127.95
    assert grain_by_name["Broken Rice"]["nameHi"] == "टूटा चावल"
    assert grain_by_name["Broken Rice"]["referencePerQuintal"] == 3058.72

    assert hindi_search.status_code == 200
    assert any(item["name"] == "Tur/Arhar Dal" for item in hindi_search.json()["data"])
    assert english_search.status_code == 200
    assert any(
        item["name"] == "Coriander Leaves" and item["nameHi"] == "धनिया"
        for item in english_search.json()["data"]
    )


def test_unit_conversions_and_distance_calculation() -> None:
    per_kg, per_qtl = convert_price_units(2951.08, "quintal")
    assert per_kg == 29.51
    assert per_qtl == 2951.08

    per_kg_from_kg, per_qtl_from_kg = convert_price_units(45.0, "kg")
    assert per_kg_from_kg == 45.0
    assert per_qtl_from_kg == 4500.0

    per_kg_from_ton, per_qtl_from_ton = convert_price_units(30000.0, "ton")
    assert per_kg_from_ton == 30.0
    assert per_qtl_from_ton == 3000.0

    assert convert_between_units(5, "quintal", "kg") == 500.0
    assert convert_between_units(250, "kg", "quintal") == 2.5
    assert convert_between_units(1, "ton", "quintal") == 10.0
    assert convert_between_units(2, "bag", "kg") == 100.0

    assert compute_district_distance_km("Pune", "Nashik") is not None
    assert compute_district_distance_km("Pune", "Nagpur") > compute_district_distance_km("Pune", "Nashik")


def test_hindi_english_marketplace_search_comparison_and_sorting() -> None:
    with TestClient(app) as client:
        hi_res = client.get("/api/v1/products", params={"search": "आलू"})
        en_res = client.get("/api/v1/products", params={"search": "Potato", "sortBy": "price_asc"})
        desc_res = client.get("/api/v1/products", params={"search": "Potato", "sortBy": "price_desc"})
        dist_res = client.get(
            "/api/v1/products",
            params={"search": "Potato", "buyerDistrict": "Pune", "sortBy": "distance_asc"},
        )
        compare_res = client.get(
            "/api/v1/products/compare",
            params={"name": "Potato", "buyerDistrict": "Pune"},
        )

    assert hi_res.status_code == 200
    assert en_res.status_code == 200
    assert desc_res.status_code == 200
    assert dist_res.status_code == 200
    assert compare_res.status_code == 200

    hi_items = hi_res.json()["data"]
    assert len(hi_items) >= 1
    assert any("आलू" in (p.get("nameHi") or "") for p in hi_items)

    # Check 3-tier pricing structure & stale warning on indicative / cached reference prices
    sample = hi_items[0]
    assert "mandiReferencePrice" in sample
    assert "suggestedSellingPrice" in sample
    assert "farmerSellingPrice" in sample
    assert sample["farmerSellingPrice"]["amount"] == sample["price"]
    assert sample["farmerSellingPrice"]["controlledByFarmer"] is True
    if sample["mandiReferencePrice"]["isLiveVerified"] is False:
        assert sample["mandiReferencePrice"]["isStale"] is True

    # Also confirm indicative fallback on a catalogue-only grain (e.g. Broken Rice) shows isLiveVerified=False & isStale=True
    rice_res = client.get("/api/v1/products", params={"search": "Broken Rice"})
    if rice_res.status_code == 200 and rice_res.json()["data"]:
        rice_sample = rice_res.json()["data"][0]
        assert rice_sample["mandiReferencePrice"]["isLiveVerified"] is False
        assert rice_sample["mandiReferencePrice"]["isStale"] is True

    en_prices = [p["farmerSellingPrice"]["pricePerKg"] or p["price"] for p in en_res.json()["data"]]
    desc_prices = [p["farmerSellingPrice"]["pricePerKg"] or p["price"] for p in desc_res.json()["data"]]
    assert en_prices == sorted(en_prices)
    assert desc_prices == sorted(desc_prices, reverse=True)

    distances = [p["distanceKm"] for p in dist_res.json()["data"] if p.get("distanceKm") is not None]
    assert distances == sorted(distances)

    cmp_body = compare_res.json()
    assert cmp_body["count"] >= 2
    farmers = {row["farmerId"] for row in cmp_body["data"]}
    assert len(farmers) >= 2


def test_farmer_listing_rbac_manual_price_preserved_and_validation() -> None:
    with TestClient(app) as client:
        sunil_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        rajesh_headers = _login_demo(client, "farmer", "seed-farmer-rajesh")
        buyer_headers = _login_demo(client, "consumer", "seed-buyer-amit")

        # Buyers cannot create farmer listings
        buyer_create = client.post(
            "/api/v1/products",
            headers=buyer_headers,
            json={
                "name": "Tomato",
                "nameHi": "टमाटर",
                "categoryId": "cat-veg",
                "price": 38,
                "unit": "kg",
                "quantity": 200,
                "grade": "Good",
                "district": "Pune",
                "state": "Maharashtra",
                "deliveryOption": "gaadiconnect",
            },
        )
        assert buyer_create.status_code == 403

        # Negative prices and quantities are rejected
        bad_price = client.post(
            "/api/v1/products",
            headers=sunil_headers,
            json={
                "name": "Tomato",
                "categoryId": "cat-veg",
                "price": -10,
                "unit": "kg",
                "quantity": 100,
                "district": "Pune",
                "state": "Maharashtra",
            },
        )
        assert bad_price.status_code == 422

        bad_qty = client.post(
            "/api/v1/products",
            headers=sunil_headers,
            json={
                "name": "Tomato",
                "categoryId": "cat-veg",
                "price": 42,
                "unit": "kg",
                "quantity": -5,
                "district": "Pune",
                "state": "Maharashtra",
            },
        )
        assert bad_qty.status_code == 422

        # Farmer creates listing with their own manual price (never overwritten by mandi reference)
        created_res = client.post(
            "/api/v1/products",
            headers=sunil_headers,
            json={
                "name": "Tomato",
                "nameHi": "टमाटर",
                "categoryId": "cat-veg",
                "price": 62.5,
                "unit": "kg",
                "quantity": 150,
                "grade": "Premium",
                "harvestDate": "2026-12-10",
                "village": "Shirur",
                "district": "Pune",
                "state": "Maharashtra",
                "deliveryOption": "gaadiconnect",
                "description": "Sun-ripened village tomatoes.",
            },
        )
        assert created_res.status_code == 201
        created = created_res.json()
        product_id = created["id"]
        assert created["price"] == 62.5
        assert created["farmerSellingPrice"]["amount"] == 62.5
        assert created["farmerSellingPrice"]["controlledByFarmer"] is True
        assert created["mandiReferencePrice"]["available"] is True
        assert created["suggestedSellingPrice"]["available"] is True

        # Another farmer and a buyer cannot edit or delete Sunil's listing
        other_farmer_edit = client.patch(
            f"/api/v1/products/{product_id}",
            headers=rajesh_headers,
            json={"price": 15},
        )
        assert other_farmer_edit.status_code == 403

        buyer_edit = client.patch(
            f"/api/v1/products/{product_id}",
            headers=buyer_headers,
            json={"price": 15},
        )
        assert buyer_edit.status_code == 403

        other_farmer_delete = client.delete(f"/api/v1/products/{product_id}", headers=rajesh_headers)
        assert other_farmer_delete.status_code == 403

        # Owning farmer can edit their listing
        owner_edit = client.patch(
            f"/api/v1/products/{product_id}",
            headers=sunil_headers,
            json={"price": 58.0, "availableQuantity": 120},
        )
        assert owner_edit.status_code == 200
        assert owner_edit.json()["price"] == 58.0
        assert owner_edit.json()["availableQuantity"] == 120


def test_buyer_purchase_request_and_counteroffer_flow() -> None:
    with TestClient(app) as client:
        buyer_headers = _login_demo(client, "consumer", "seed-buyer-amit")
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-sunil")

        # Create fresh listing so stock deduction doesn't depend on other tests
        create_res = client.post(
            "/api/v1/products",
            headers=farmer_headers,
            json={
                "name": "Wheat",
                "nameHi": "गेहूं",
                "categoryId": "cat-grain",
                "price": 3000,
                "unit": "quintal",
                "quantity": 20,
                "grade": "Good",
                "district": "Pune",
                "state": "Maharashtra",
                "deliveryOption": "both",
            },
        )
        assert create_res.status_code == 201
        product_id = create_res.json()["id"]

        offer_res = client.post(
            "/api/v1/negotiations/offers",
            headers=buyer_headers,
            json={
                "conversationId": f"conv-test-{product_id}",
                "productId": product_id,
                "amount": 2850,
                "quantity": 5,
                "unit": "quintal",
                "message": "Bulk warehouse pickup offer",
            },
        )
        assert offer_res.status_code == 201
        assert offer_res.json()["amount"] == 2850

        order_res = client.post(
            "/api/v1/orders",
            headers=buyer_headers,
            json={
                "items": [{"productId": product_id, "quantity": 4}],
                "deliveryAddress": "Market Yard Gate 3, Pune, Maharashtra",
                "paymentMethod": "razorpay_upi",
            },
        )
        assert order_res.status_code == 201
        order_body = order_res.json()
        assert order_body["farmerId"] == "seed-farmer-sunil"

        updated_listing = client.get(f"/api/v1/products/{product_id}").json()
        assert updated_listing["availableQuantity"] == 16
