from fastapi.testclient import TestClient

from app.main import app
from app.services.mandi_service import quintal_to_kg
from app.services.translate_service import translate_text


def _login_demo(client: TestClient, role: str, user_id: str | None = None) -> dict[str, str]:
    payload = {"role": role}
    if user_id:
        payload["userId"] = user_id
    res = client.post("/api/v1/auth/demo-login", json=payload)
    assert res.status_code == 200
    token = res.json()["tokens"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


def test_village_seed_directory_has_all_named_farmers_and_buyers() -> None:
    with TestClient(app) as client:
        res = client.get("/api/v1/auth/demo-directory")
    assert res.status_code == 200
    data = res.json()
    farmer_names = {f["name"] for f in data["farmers"]}
    buyer_names = {b["name"] for b in data["buyers"]}
    expected_farmers = {
        "Sunil", "Shankar", "Vishwanath", "Rajesh", "Foole",
        "Balwant", "Sanju", "Pappu", "Sundar", "Saurabh",
        "Diman ji", "Tiwari ji",
    }
    expected_buyers = {"Amit", "Deepak", "Manoj", "Rohit", "Anil", "Pooja", "Neha", "Kavita", "Rahul", "Vikram"}
    assert expected_farmers.issubset(farmer_names)
    assert expected_buyers.issubset(buyer_names)
    assert all(f["isDemo"] and not f["isVerifiedReal"] for f in data["farmers"])


def test_mandi_conversion_and_price_suggestion() -> None:
    assert quintal_to_kg(2400) == 24.0
    assert quintal_to_kg(1650) == 16.5

    with TestClient(app) as client:
        res = client.get(
            "/api/v1/mandi/suggest-price",
            params={"commodity": "Onion", "qualityGrade": "Grade A", "distanceKm": 20},
        )
        missing = client.get("/api/v1/mandi/suggest-price", params={"commodity": "SaffronXYZ"})
    assert res.status_code == 200
    body = res.json()
    assert body["available"] is True
    assert body["mandiModalPricePerKg"] == quintal_to_kg(body["mandiModalPrice"])
    assert "hindiExplanation" in body
    assert missing.json()["available"] is False
    assert missing.json()["manualPriceAllowed"] is True


def test_auction_bidding_privacy_double_sell_and_receipt_immutability() -> None:
    with TestClient(app) as client:
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-sunil")
        buyer_amit = _login_demo(client, "consumer", "seed-buyer-amit")
        buyer_pooja = _login_demo(client, "consumer", "seed-buyer-pooja")

        # Create sealed auction
        create_res = client.post(
            "/api/v1/auctions",
            headers=farmer_headers,
            json={
                "cropName": "Test Sealed Onion",
                "variety": "Red",
                "qualityGrade": "Grade A",
                "totalQuantity": 10,
                "reservePrice": 1500,
                "minIncrement": 50,
                "biddingMode": "sealed",
                "durationHours": 24,
            },
        )
        assert create_res.status_code == 201
        auc_id = create_res.json()["id"]

        # Over-quantity bid rejected
        over_qty = client.post(
            f"/api/v1/auctions/{auc_id}/bids",
            headers=buyer_amit,
            json={"priceAmount": 1600, "priceUnit": "quintal", "quantity": 12},
        )
        assert over_qty.status_code == 400

        # Below reserve rejected
        low_bid = client.post(
            f"/api/v1/auctions/{auc_id}/bids",
            headers=buyer_amit,
            json={"priceAmount": 14, "priceUnit": "kg", "quantity": 6},
        )
        assert low_bid.status_code == 400

        # Valid bid in ₹/kg (₹17/kg = ₹1700/quintal)
        bid_res = client.post(
            f"/api/v1/auctions/{auc_id}/bids",
            headers=buyer_amit,
            json={"priceAmount": 17, "priceUnit": "kg", "quantity": 6},
        )
        assert bid_res.status_code == 201
        bid_id = bid_res.json()["id"]
        assert bid_res.json()["pricePerQuintal"] == 1700.0

        # Duplicate bid rejected
        dup_res = client.post(
            f"/api/v1/auctions/{auc_id}/bids",
            headers=buyer_amit,
            json={"priceAmount": 1700, "priceUnit": "quintal", "quantity": 6},
        )
        assert dup_res.status_code == 409

        # Sealed bid privacy: Pooja cannot see Amit's bid
        pooja_view = client.get(f"/api/v1/auctions/{auc_id}", headers=buyer_pooja).json()
        assert pooja_view["bids"] == []
        assert pooja_view["highestBidPerQuintal"] is None

        # Farmer explicitly accepts Amit's bid
        acc = client.post(
            f"/api/v1/auctions/{auc_id}/bids/{bid_id}/respond",
            headers=farmer_headers,
            json={"action": "accept"},
        )
        assert acc.status_code == 200
        receipt_id = acc.json()["receipt"]["id"]

        # Pooja cannot buy 6 quintals now because only 4 remain (prevents selling same quantity twice)
        pooja_bid = client.post(
            f"/api/v1/auctions/{auc_id}/bids",
            headers=buyer_pooja,
            json={"priceAmount": 1800, "priceUnit": "quintal", "quantity": 6},
        )
        assert pooja_bid.status_code == 400

        # Direct edit on confirmed receipt is blocked; adjustment record works
        patch_block = client.patch(f"/api/v1/receipts/{receipt_id}", headers=farmer_headers)
        assert patch_block.status_code == 403
        adj = client.post(
            f"/api/v1/receipts/{receipt_id}/adjustments",
            headers=farmer_headers,
            json={"reason": "Weighbridge tare correction", "deltaAmount": -100},
        )
        assert adj.status_code == 201
        assert len(adj.json()["adjustments"]) == 1


def test_translation_preserves_numbers_prices_dates_and_ids() -> None:
    sample = "Order KC-RCPT-2026-1001 for 10 quintal red onion at ₹1,650 on 2026-12-12"
    translated = translate_text(sample, target_lang="hi")
    text_hi = translated["translatedText"]
    assert "KC-RCPT-2026-1001" in text_hi
    assert "₹1,650" in text_hi
    assert "2026-12-12" in text_hi
    assert "10 quintal" in text_hi


def test_group_selling_and_transport_otp() -> None:
    with TestClient(app) as client:
        farmer_headers = _login_demo(client, "farmer", "seed-farmer-shankar")
        buyer_headers = _login_demo(client, "consumer", "seed-buyer-amit")
        transport_headers = _login_demo(client, "transport", "seed-transport-suresh")

        # Group selling pool
        grp = client.post(
            "/api/v1/groups",
            headers=farmer_headers,
            json={
                "title": "Test Onion Pool",
                "cropName": "Onion",
                "variety": "Red",
                "targetQuantity": 20,
                "askingPrice": 1700,
                "initialContribution": 10,
            },
        )
        assert grp.status_code == 201
        gid = grp.json()["id"]
        alloc = client.post(
            f"/api/v1/groups/{gid}/allocate",
            headers=buyer_headers,
            json={"quantity": 5, "buyerNotes": "Retail batch"},
        )
        assert alloc.status_code == 200
        assert alloc.json()["allocation"]["totalAmount"] == 8500.0

        # Transport booking & OTP confirmation
        del_res = client.post(
            "/api/v1/deliveries",
            headers=farmer_headers,
            json={
                "bookingMode": "farmer_delivery",
                "pickupLocation": "Lasalgaon",
                "destination": "Pune APMC",
                "vehicleType": "Mini Truck (Tata Ace)",
                "distanceKm": 100,
                "loadWeight": 500,
                "loadDescription": "5 quintals onion",
            },
        )
        assert del_res.status_code == 201
        did = del_res.json()["id"]
        otp = del_res.json()["deliveryOtp"]
        bad_otp = client.post(
            f"/api/v1/deliveries/{did}/confirm-delivery",
            headers=transport_headers,
            json={"otp": "0000", "proofOfDelivery": "Delivered"},
        )
        assert bad_otp.status_code == 400
        good_otp = client.post(
            f"/api/v1/deliveries/{did}/confirm-delivery",
            headers=transport_headers,
            json={"otp": otp, "proofOfDelivery": "Signed at Gate 2"},
        )
        assert good_otp.status_code == 200
        assert good_otp.json()["otpVerified"] is True
