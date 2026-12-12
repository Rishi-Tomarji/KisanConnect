from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.core.security import get_password_hash
from app.services.catalogue_data import build_product_catalogue, find_catalogue_item


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _img(photo_id: str) -> str:
    return f"https://images.unsplash.com/{photo_id}?auto=format&fit=crop&w=800&q=80"


FARMER_DEMO_SEEDS = [
    ("sunil", "Sunil", "सुनील", "Demo Village: Pimpalgaon Baswant", "Nashik", "Maharashtra", "Nashik Red Onion", "80", 1650),
    ("shankar", "Shankar", "शंकर", "Demo Village: Lasalgaon", "Nashik", "Maharashtra", "Soybean (JS-335)", "45", 4350),
    ("vishwanath", "Vishwanath", "विश्वनाथ", "Demo Village: Narayangaon", "Pune", "Maharashtra", "Vine Tomato", "32", 1920),
    ("rajesh", "Rajesh", "राजेश", "Demo Village: Junnar", "Pune", "Maharashtra", "Green Bell Capsicum", "22", 2750),
    ("foole", "Foole", "फूले", "Demo Village: Baramati", "Pune", "Maharashtra", "Pomegranate (Bhagwa)", "18", 6900),
    ("balwant", "Balwant", "बलवंत", "Demo Village: Sehore", "Sehore", "Madhya Pradesh", "Sharbati Wheat", "110", 3250),
    ("sanju", "Sanju", "संजू", "Demo Village: Malur", "Kolar", "Karnataka", "Hybrid Tomato", "28", 1880),
    ("pappu", "Pappu", "पप्पू", "Demo Village: Bichpuri", "Agra", "Uttar Pradesh", "Chipsona Potato", "95", 1380),
    ("sundar", "Sundar", "सुंदर", "Demo Village: Tasgaon", "Sangli", "Maharashtra", "Sangli Haldi (Turmeric)", "20", 11800),
    ("saurabh", "Saurabh", "सौरभ", "Demo Village: Devgad", "Ratnagiri", "Maharashtra", "Alphonso Mango", "14", 8400),
    ("diman_ji", "Diman ji", "दिमान जी", "Demo Village: Kasbe Sukene", "Nashik", "Maharashtra", "Nashik Red Onion", "35", 1700),
    ("tiwari_ji", "Tiwari ji", "तिवारी जी", "Demo Village: Barabanki", "Barabanki", "Uttar Pradesh", "Desi Potato & Wheat", "70", 1850),
]

BUYER_DEMO_SEEDS = [
    ("amit", "Amit", "अमित", "Pune Market Yard (Demo)", "Pune", "Maharashtra", "Retailer", 96),
    ("deepak", "Deepak", "दीपक", "Vashi APMC Hub (Demo)", "Navi Mumbai", "Maharashtra", "Wholesaler", 94),
    ("manoj", "Manoj", "मनोज", "Nashik Mandi Gate (Demo)", "Nashik", "Maharashtra", "Aggregator", 92),
    ("rohit", "Rohit", "रोहित", "Indore Grain Mandi (Demo)", "Indore", "Madhya Pradesh", "Processor", 95),
    ("anil", "Anil", "अनिल", "Kolar Cold Storage (Demo)", "Kolar", "Karnataka", "Wholesaler", 91),
    ("pooja", "Pooja", "पूजा", "Kothrud Fresh Mart (Demo)", "Pune", "Maharashtra", "Retailer", 98),
    ("neha", "Neha", "नेहा", "Bandra Farm Kitchens (Demo)", "Mumbai", "Maharashtra", "Hotel Buyer", 97),
    ("kavita", "Kavita", "कविता", "Nagpur Organic Co-op (Demo)", "Nagpur", "Maharashtra", "FPO Buyer", 95),
    ("rahul", "Rahul", "राहुल", "Bengaluru Fresh Hub (Demo)", "Bengaluru", "Karnataka", "Wholesaler", 93),
    ("vikram", "Vikram", "विक्रम", "Agra Mandi Traders (Demo)", "Agra", "Uttar Pradesh", "Distributor", 90),
]

CROP_IMAGES = {
    "onion": _img("photo-1518977676601-b53f82aba655"),
    "tomato": _img("photo-1546094096-0df4bcaaa337"),
    "mango": _img("photo-1553279768-865429fa0078"),
    "capsicum": _img("photo-1563565375-f3fdfdbefa83"),
    "wheat": _img("photo-1574323347407-f5e1ad6d020b"),
    "haldi": _img("photo-1615485500704-8e990f9900f7"),
    "soybean": _img("photo-1592924357228-91a4daadcfea"),
    "potato": _img("photo-1518977676601-b53f82aba655"),
    "pomegranate": _img("photo-1553279768-865429fa0078"),
}


def _pick_crop_image(crop_name: str) -> str:
    lower = crop_name.lower()
    for key, url in CROP_IMAGES.items():
        if key in lower:
            return url
    return _img("photo-1542838132-92c53300491e")


def _avatar_svg_data(name: str, bg_hex: str) -> str:
    initials = "".join(part[0].upper() for part in name.split()[:2]) or "K"
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">'
        f'<rect width="96" height="96" rx="48" fill="{bg_hex}"/>'
        f'<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" '
        f'fill="#ffffff" font-family="Arial,sans-serif" font-size="34" font-weight="bold">{initials}</text>'
        f"</svg>"
    )
    return "data:image/svg+xml;utf8," + svg.replace("#", "%23")


def build_seed_state() -> dict[str, Any]:
    now = now_utc()
    now_iso = now.isoformat()
    demo_pw = get_password_hash("demo123")
    today_str = now.strftime("%Y-%m-%d")
    yesterday_str = (now - timedelta(days=1)).strftime("%Y-%m-%d")
    product_catalogue = build_product_catalogue(today_str, now_iso)

    users: dict[str, dict[str, Any]] = {}
    passwords: dict[str, str] = {}
    products: list[dict[str, Any]] = []

    for idx, (slug, name, name_hi, village, district, state, crop, qty_str, price) in enumerate(
        FARMER_DEMO_SEEDS, start=1
    ):
        uid = f"seed-farmer-{slug}"
        email = f"{slug}@farmer.kisanconnect.demo"
        sales_total = int(qty_str) * price // 2
        users[uid] = {
            "id": uid,
            "email": email,
            "name": name,
            "nameHi": name_hi,
            "role": "farmer",
            "phone": f"+91 98230 100{idx:02d}",
            "avatar": _avatar_svg_data(name, "#166534"),
            "village": village,
            "district": district,
            "state": state,
            "preferredLanguage": "hi",
            "isDemo": True,
            "isVerifiedReal": False,
            "demoLabel": "Demo Account (Fictional)",
            "isVerified": True,
            "isActive": True,
            "createdAt": now_iso,
            "farmerProfile": {
                "id": f"fp-{slug}",
                "userId": uid,
                "farmName": f"{name} Farm (Demo)",
                "farmLocation": f"{village}, {district}, {state}",
                "state": state,
                "district": district,
                "verificationStatus": "verified",
                "totalProducts": 1,
                "totalSales": sales_total,
                "rating": round(4.6 + (idx % 4) * 0.1, 1),
                "reviewCount": 8 + idx * 2,
                "salesHistory": [
                    {
                        "id": f"sale-{slug}-1",
                        "crop": crop,
                        "quantity": int(qty_str) // 4 or 2,
                        "unit": "quintal",
                        "amount": (int(qty_str) // 4 or 2) * price,
                        "buyerName": BUYER_DEMO_SEEDS[(idx - 1) % len(BUYER_DEMO_SEEDS)][1],
                        "date": yesterday_str,
                    }
                ],
            },
        }
        passwords[email] = demo_pw

        cat_id = "cat-grain" if any(k in crop.lower() for k in ("wheat", "soybean", "rice", "dal", "atta")) else (
            "cat-fruit" if "mango" in crop.lower() or "pomegranate" in crop.lower() else (
                "cat-spice" if "haldi" in crop.lower() else "cat-veg"
            )
        )
        cat_name = {
            "cat-veg": "Vegetables",
            "cat-fruit": "Fruits",
            "cat-grain": "Grains & Pulses",
            "cat-spice": "Spices",
        }[cat_id]
        cat_match = find_catalogue_item(crop, product_catalogue)
        name_hi = cat_match["nameHi"] if cat_match else crop
        products.append(
            {
                "id": f"seed-prod-{slug}",
                "catalogueId": cat_match["id"] if cat_match else None,
                "farmerId": uid,
                "farmerName": f"{name} ({name_hi})",
                "farmerVerified": True,
                "farmerRating": users[uid]["farmerProfile"]["rating"],
                "farmerReviewCount": users[uid]["farmerProfile"]["reviewCount"],
                "village": village,
                "farmLocation": f"{village}, {district}, {state}",
                "farmState": state,
                "farmDistrict": district,
                "farmPincode": f"4220{idx:02d}",
                "categoryId": cat_id,
                "categoryName": cat_name,
                "name": crop,
                "nameHi": name_hi,
                "grade": "Premium" if idx % 3 == 0 else ("Good" if idx % 2 == 0 else "Standard"),
                "description": f"Demo village harvest from {village}, {district}. Cleanly sorted and ready for mandi or direct buyer pickup.",
                "images": [_pick_crop_image(crop)],
                "price": price,
                "unit": "quintal",
                "quantity": float(qty_str),
                "minOrderQuantity": 1,
                "availableQuantity": float(qty_str),
                "harvestDate": today_str,
                "deliveryOption": "both",
                "isOrganic": idx % 3 == 0,
                "organicCertified": idx % 3 == 0,
                "status": "active",
                "isDemo": True,
                "views": 40 + idx * 15,
                "inquiries": 3 + idx,
                "orders": 2 + (idx % 5),
                "rating": users[uid]["farmerProfile"]["rating"],
                "reviewCount": users[uid]["farmerProfile"]["reviewCount"],
                "createdAt": now_iso,
                "updatedAt": now_iso,
            }
        )

    # Extra multi-farmer listings across Vegetables & Grains/Pulses for comparison
    extra_listings = [
        ("seed-prod-extra-potato-tiwari", "seed-farmer-sunil", "Sunil (सुनील)", "Demo Village: Pimpalgaon Baswant", "Nashik", "Maharashtra", "Potato", "आलू", "cat-veg", "Vegetables", 34.0, "kg", 1500.0, "Good"),
        ("seed-prod-extra-tomato-rajesh", "seed-farmer-rajesh", "Rajesh (राजेश)", "Demo Village: Junnar", "Pune", "Maharashtra", "Tomato", "टमाटर", "cat-veg", "Vegetables", 38.0, "kg", 900.0, "Premium"),
        ("seed-prod-extra-arhar-shankar", "seed-farmer-shankar", "Shankar (शंकर)", "Demo Village: Lasalgaon", "Nashik", "Maharashtra", "Tur/Arhar Dal", "अरहर दाल", "cat-grain", "Grains & Pulses", 12650.0, "quintal", 22.0, "Premium"),
        ("seed-prod-extra-moong-balwant", "seed-farmer-balwant", "Balwant (बलवंत)", "Demo Village: Sehore", "Sehore", "Madhya Pradesh", "Moong Dal", "मूंग दाल", "cat-grain", "Grains & Pulses", 10500.0, "quintal", 30.0, "Good"),
        ("seed-prod-extra-rice-foole", "seed-farmer-foole", "Foole (फूले)", "Demo Village: Baramati", "Pune", "Maharashtra", "Rice", "चावल", "cat-grain", "Grains & Pulses", 4350.0, "quintal", 40.0, "Good"),
        ("seed-prod-extra-coriander-diman", "seed-farmer-diman_ji", "Diman ji (दिमान जी)", "Demo Village: Kasbe Sukene", "Nashik", "Maharashtra", "Coriander Leaves", "धनिया", "cat-veg", "Vegetables", 15.0, "bunch", 400.0, "Good"),
    ]
    for pid, fid, fname, fvill, fdist, fstate, cname, cname_hi, cid, ctitle, cprice, cunit, cqty, cgrade in extra_listings:
        cat_match = find_catalogue_item(cname, product_catalogue)
        products.append(
            {
                "id": pid,
                "catalogueId": cat_match["id"] if cat_match else None,
                "farmerId": fid,
                "farmerName": fname,
                "farmerVerified": True,
                "farmerRating": 4.8,
                "farmerReviewCount": 14,
                "village": fvill,
                "farmLocation": f"{fvill}, {fdist}, {fstate}",
                "farmState": fstate,
                "farmDistrict": fdist,
                "farmPincode": "422001",
                "categoryId": cid,
                "categoryName": ctitle,
                "name": cname,
                "nameHi": cname_hi,
                "grade": cgrade,
                "description": f"Fresh {cname} ({cname_hi}) direct from {fvill}.",
                "images": [cat_match["image"] if cat_match else _pick_crop_image(cname)],
                "price": cprice,
                "unit": cunit,
                "quantity": cqty,
                "minOrderQuantity": 1,
                "availableQuantity": cqty,
                "harvestDate": today_str,
                "deliveryOption": "both",
                "isOrganic": False,
                "organicCertified": False,
                "status": "active",
                "isDemo": True,
                "views": 35,
                "inquiries": 4,
                "orders": 2,
                "rating": 4.8,
                "reviewCount": 14,
                "createdAt": now_iso,
                "updatedAt": now_iso,
            }
        )

    for idx, (slug, name, name_hi, village, district, state, buyer_type, reliability) in enumerate(
        BUYER_DEMO_SEEDS, start=1
    ):
        uid = f"seed-buyer-{slug}"
        email = f"{slug}@buyer.kisanconnect.demo"
        sample_crop = FARMER_DEMO_SEEDS[idx - 1][6]
        sample_price = FARMER_DEMO_SEEDS[idx - 1][8]
        users[uid] = {
            "id": uid,
            "email": email,
            "name": name,
            "nameHi": name_hi,
            "role": "consumer",
            "phone": f"+91 98111 200{idx:02d}",
            "avatar": _avatar_svg_data(name, "#1d4ed8"),
            "village": village,
            "district": district,
            "state": state,
            "preferredLanguage": "hi" if idx <= 6 else "en",
            "isDemo": True,
            "isVerifiedReal": False,
            "demoLabel": "Demo Account (Fictional)",
            "isVerified": True,
            "isActive": True,
            "createdAt": now_iso,
            "consumerProfile": {
                "id": f"cp-{slug}",
                "userId": uid,
                "buyerType": buyer_type,
                "reliabilityScore": reliability,
                "deliveryAddresses": [
                    {
                        "id": f"addr-{slug}-1",
                        "label": buyer_type,
                        "name": name,
                        "phone": f"+91 98111 200{idx:02d}",
                        "address": village,
                        "city": district,
                        "state": state,
                        "pincode": f"4110{idx:02d}",
                        "isDefault": True,
                    }
                ],
                "defaultAddressId": f"addr-{slug}-1",
                "totalOrders": 3 + idx,
                "totalSpent": sample_price * 4,
                "rating": round(reliability / 20, 1),
                "reviewCount": 4 + idx,
                "purchaseHistory": [
                    {
                        "id": f"pur-{slug}-1",
                        "crop": sample_crop,
                        "quantity": 4,
                        "unit": "quintal",
                        "amount": sample_price * 4,
                        "farmerName": FARMER_DEMO_SEEDS[idx - 1][1],
                        "date": yesterday_str,
                    }
                ],
            },
        }
        passwords[email] = demo_pw

    # Transport & Admin demo accounts (also preserve compatibility emails)
    transport_user = {
        "id": "seed-transport-suresh",
        "email": "transport@kisanconnect.in",
        "name": "Suresh Yadav",
        "nameHi": "सुरेश यादव",
        "role": "transport",
        "phone": "+91 97654 33221",
        "avatar": _avatar_svg_data("Suresh Yadav", "#b45309"),
        "village": "Demo Village: Ojhar",
        "district": "Nashik",
        "state": "Maharashtra",
        "preferredLanguage": "hi",
        "isDemo": True,
        "isVerifiedReal": False,
        "demoLabel": "Demo Account (Fictional)",
        "isVerified": True,
        "isActive": True,
        "createdAt": now_iso,
        "transportProfile": {
            "id": "tp-1",
            "userId": "seed-transport-suresh",
            "companyName": "GaadiConnect Sahyadri Fleet (Demo)",
            "licenseNumber": "MH15-2019-004821",
            "serviceAreas": ["Nashik", "Pune", "Mumbai", "Kolar", "Bengaluru"],
            "isAvailable": True,
            "rating": 4.7,
            "reviewCount": 31,
            "totalDeliveries": 84,
            "earnings": 215000,
        },
    }
    admin_user = {
        "id": "seed-admin-ananya",
        "email": "admin@kisanconnect.in",
        "name": "Ananya Deshmukh",
        "nameHi": "अनन्या देशमुख",
        "role": "admin",
        "phone": "+91 90000 10001",
        "avatar": _avatar_svg_data("Ananya Deshmukh", "#4338ca"),
        "village": "Pune HQ (Demo)",
        "district": "Pune",
        "state": "Maharashtra",
        "preferredLanguage": "en",
        "isDemo": True,
        "isVerifiedReal": False,
        "demoLabel": "Demo Account (Fictional)",
        "isVerified": True,
        "isActive": True,
        "createdAt": now_iso,
    }
    users[transport_user["id"]] = transport_user
    users[admin_user["id"]] = admin_user
    passwords[transport_user["email"]] = demo_pw
    passwords[admin_user["email"]] = demo_pw

    # Compatibility aliases for default farmer/buyer demo login emails
    users["seed-farmer-sunil"]["aliases"] = ["farmer@kisanconnect.in"]
    users["seed-buyer-amit"]["aliases"] = ["buyer@kisanconnect.in"]
    passwords["farmer@kisanconnect.in"] = demo_pw
    passwords["buyer@kisanconnect.in"] = demo_pw

    categories = [
        {"id": "cat-veg", "name": "Vegetables", "nameHi": "सब्ज़ियां", "slug": "vegetables", "description": "Fresh farm vegetables", "isActive": True, "productCount": 25, "createdAt": now_iso},
        {"id": "cat-grain", "name": "Grains & Pulses", "nameHi": "अनाज व दालें", "slug": "grains-pulses", "description": "Wheat, rice, atta & pulses", "isActive": True, "productCount": 9, "createdAt": now_iso},
        {"id": "cat-fruit", "name": "Fruits", "nameHi": "फल", "slug": "fruits", "description": "Orchard fruits", "isActive": True, "productCount": 2, "createdAt": now_iso},
        {"id": "cat-spice", "name": "Spices", "nameHi": "मसाले", "slug": "spices", "description": "Whole & ground spices", "isActive": True, "productCount": 1, "createdAt": now_iso},
    ]

    mandi_observations = [
        {
            "id": "mandi-onion-lasalgaon",
            "commodity": "Onion",
            "variety": "Red",
            "state": "Maharashtra",
            "district": "Nashik",
            "mandi": "Lasalgaon APMC",
            "minPrice": 1450,
            "maxPrice": 1820,
            "modalPrice": 1650,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "high",
            "trend": "rising",
            "history": [
                {"date": (now - timedelta(days=5)).strftime("%Y-%m-%d"), "modalPrice": 1510},
                {"date": (now - timedelta(days=4)).strftime("%Y-%m-%d"), "modalPrice": 1540},
                {"date": (now - timedelta(days=3)).strftime("%Y-%m-%d"), "modalPrice": 1590},
                {"date": (now - timedelta(days=2)).strftime("%Y-%m-%d"), "modalPrice": 1610},
                {"date": yesterday_str, "modalPrice": 1630},
                {"date": today_str, "modalPrice": 1650},
            ],
        },
        {
            "id": "mandi-onion-pimpalgaon",
            "commodity": "Onion",
            "variety": "Red",
            "state": "Maharashtra",
            "district": "Nashik",
            "mandi": "Pimpalgaon Baswant APMC",
            "minPrice": 1480,
            "maxPrice": 1860,
            "modalPrice": 1680,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "high",
            "trend": "rising",
            "history": [
                {"date": yesterday_str, "modalPrice": 1640},
                {"date": today_str, "modalPrice": 1680},
            ],
        },
        {
            "id": "mandi-tomato-narayangaon",
            "commodity": "Tomato",
            "variety": "Hybrid",
            "state": "Maharashtra",
            "district": "Pune",
            "mandi": "Narayangaon APMC",
            "minPrice": 1650,
            "maxPrice": 2150,
            "modalPrice": 1920,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "high",
            "trend": "rising",
            "history": [
                {"date": (now - timedelta(days=4)).strftime("%Y-%m-%d"), "modalPrice": 1750},
                {"date": (now - timedelta(days=3)).strftime("%Y-%m-%d"), "modalPrice": 1800},
                {"date": (now - timedelta(days=2)).strftime("%Y-%m-%d"), "modalPrice": 1860},
                {"date": yesterday_str, "modalPrice": 1890},
                {"date": today_str, "modalPrice": 1920},
            ],
        },
        {
            "id": "mandi-tomato-kolar",
            "commodity": "Tomato",
            "variety": "Hybrid",
            "state": "Karnataka",
            "district": "Kolar",
            "mandi": "Kolar APMC",
            "minPrice": 1600,
            "maxPrice": 2080,
            "modalPrice": 1880,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "medium",
            "trend": "steady",
            "history": [
                {"date": yesterday_str, "modalPrice": 1860},
                {"date": today_str, "modalPrice": 1880},
            ],
        },
        {
            "id": "mandi-wheat-sehore",
            "commodity": "Wheat",
            "variety": "Sharbati",
            "state": "Madhya Pradesh",
            "district": "Sehore",
            "mandi": "Sehore Mandi",
            "minPrice": 2950,
            "maxPrice": 3480,
            "modalPrice": 3250,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "high",
            "trend": "rising",
            "history": [
                {"date": (now - timedelta(days=3)).strftime("%Y-%m-%d"), "modalPrice": 3180},
                {"date": (now - timedelta(days=2)).strftime("%Y-%m-%d"), "modalPrice": 3210},
                {"date": yesterday_str, "modalPrice": 3230},
                {"date": today_str, "modalPrice": 3250},
            ],
        },
        {
            "id": "mandi-soybean-nashik",
            "commodity": "Soybean",
            "variety": "JS-335",
            "state": "Maharashtra",
            "district": "Nashik",
            "mandi": "Lasalgaon APMC",
            "minPrice": 4100,
            "maxPrice": 4520,
            "modalPrice": 4350,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "medium",
            "trend": "steady",
            "history": [
                {"date": yesterday_str, "modalPrice": 4330},
                {"date": today_str, "modalPrice": 4350},
            ],
        },
        {
            "id": "mandi-potato-agra",
            "commodity": "Potato",
            "variety": "Chipsona",
            "state": "Uttar Pradesh",
            "district": "Agra",
            "mandi": "Agra APMC",
            "minPrice": 1180,
            "maxPrice": 1520,
            "modalPrice": 1380,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "medium",
            "trend": "falling",
            "history": [
                {"date": (now - timedelta(days=2)).strftime("%Y-%m-%d"), "modalPrice": 1430},
                {"date": yesterday_str, "modalPrice": 1400},
                {"date": today_str, "modalPrice": 1380},
            ],
        },
        {
            "id": "mandi-haldi-sangli",
            "commodity": "Turmeric",
            "variety": "Sangli Finger",
            "state": "Maharashtra",
            "district": "Sangli",
            "mandi": "Sangli APMC",
            "minPrice": 10900,
            "maxPrice": 12400,
            "modalPrice": 11800,
            "unit": "quintal",
            "observedDate": today_str,
            "source": "AGMARKNET / OGD Cached Snapshot",
            "lastFetchedAt": now_iso,
            "demandIndicator": "high",
            "trend": "rising",
            "history": [
                {"date": yesterday_str, "modalPrice": 11650},
                {"date": today_str, "modalPrice": 11800},
            ],
        },
    ]

    auctions = [
        {
            "id": "auc-1",
            "farmerId": "seed-farmer-sunil",
            "farmerName": "Sunil (सुनील)",
            "village": "Demo Village: Pimpalgaon Baswant",
            "district": "Nashik",
            "state": "Maharashtra",
            "cropName": "Nashik Red Onion",
            "variety": "Red (Garwa)",
            "qualityGrade": "Grade A",
            "image": CROP_IMAGES["onion"],
            "totalQuantity": 40.0,
            "availableQuantity": 40.0,
            "unit": "quintal",
            "reservePrice": 1600.0,
            "minIncrement": 25.0,
            "biddingMode": "open",
            "allowNegotiation": True,
            "status": "active",
            "startsAt": (now - timedelta(hours=4)).isoformat(),
            "endsAt": (now + timedelta(days=2)).isoformat(),
            "createdAt": now_iso,
        },
        {
            "id": "auc-2",
            "farmerId": "seed-farmer-vishwanath",
            "farmerName": "Vishwanath (विश्वनाथ)",
            "village": "Demo Village: Narayangaon",
            "district": "Pune",
            "state": "Maharashtra",
            "cropName": "Vine Tomato",
            "variety": "Hybrid Abhinav",
            "qualityGrade": "Grade A",
            "image": CROP_IMAGES["tomato"],
            "totalQuantity": 25.0,
            "availableQuantity": 25.0,
            "unit": "quintal",
            "reservePrice": 1850.0,
            "minIncrement": 20.0,
            "biddingMode": "sealed",
            "allowNegotiation": True,
            "status": "active",
            "startsAt": (now - timedelta(hours=2)).isoformat(),
            "endsAt": (now + timedelta(days=1, hours=12)).isoformat(),
            "createdAt": now_iso,
        },
        {
            "id": "auc-3",
            "farmerId": "seed-farmer-balwant",
            "farmerName": "Balwant (बलवंत)",
            "village": "Demo Village: Sehore",
            "district": "Sehore",
            "state": "Madhya Pradesh",
            "cropName": "Sharbati Wheat",
            "variety": "MP Sharbati",
            "qualityGrade": "Premium",
            "image": CROP_IMAGES["wheat"],
            "totalQuantity": 60.0,
            "availableQuantity": 60.0,
            "unit": "quintal",
            "reservePrice": 3150.0,
            "minIncrement": 50.0,
            "biddingMode": "open",
            "allowNegotiation": True,
            "status": "active",
            "startsAt": (now - timedelta(hours=6)).isoformat(),
            "endsAt": (now + timedelta(days=3)).isoformat(),
            "createdAt": now_iso,
        },
    ]

    bids = [
        {
            "id": "bid-1",
            "auctionId": "auc-1",
            "buyerId": "seed-buyer-amit",
            "buyerName": "Amit (अमित)",
            "buyerReliability": 96,
            "pricePerQuintal": 1650.0,
            "pricePerKg": 16.5,
            "quantity": 15.0,
            "totalValue": 24750.0,
            "pickupDate": (now + timedelta(days=1)).strftime("%Y-%m-%d"),
            "paymentTerms": "Instant UPI on weighing",
            "status": "active",
            "note": "Can pick up tomorrow morning from Pimpalgaon.",
            "createdAt": (now - timedelta(hours=2)).isoformat(),
        },
        {
            "id": "bid-2",
            "auctionId": "auc-1",
            "buyerId": "seed-buyer-deepak",
            "buyerName": "Deepak (दीपक)",
            "buyerReliability": 94,
            "pricePerQuintal": 1690.0,
            "pricePerKg": 16.9,
            "quantity": 20.0,
            "totalValue": 33800.0,
            "pickupDate": (now + timedelta(days=1)).strftime("%Y-%m-%d"),
            "paymentTerms": "50% advance, 50% at gate",
            "status": "active",
            "note": "Vashi wholesale lot.",
            "createdAt": (now - timedelta(hours=1)).isoformat(),
        },
        {
            "id": "bid-3",
            "auctionId": "auc-2",
            "buyerId": "seed-buyer-pooja",
            "buyerName": "Pooja (पूजा)",
            "buyerReliability": 98,
            "pricePerQuintal": 1950.0,
            "pricePerKg": 19.5,
            "quantity": 10.0,
            "totalValue": 19500.0,
            "pickupDate": (now + timedelta(days=1)).strftime("%Y-%m-%d"),
            "paymentTerms": "Same-day bank transfer",
            "status": "active",
            "note": "Sealed retail crate order.",
            "createdAt": (now - timedelta(minutes=45)).isoformat(),
        },
    ]

    buyer_requirements = [
        {
            "id": "req-1",
            "buyerId": "seed-buyer-neha",
            "buyerName": "Neha (नेहा)",
            "buyerType": "Hotel Buyer",
            "buyerReliability": 97,
            "cropName": "Vine Tomato",
            "variety": "Firm Red Hybrid",
            "requiredQuantity": 30.0,
            "unit": "quintal",
            "targetPricePerQuintal": 1950.0,
            "deliveryLocation": "Bandra Farm Kitchens (Demo), Mumbai",
            "neededByDate": (now + timedelta(days=3)).strftime("%Y-%m-%d"),
            "paymentTerms": "Same-day UPI after digital weighing",
            "status": "open",
            "offers": [
                {
                    "id": "req-offer-1",
                    "farmerId": "seed-farmer-vishwanath",
                    "farmerName": "Vishwanath (विश्वनाथ)",
                    "village": "Demo Village: Narayangaon, Pune",
                    "quantity": 20.0,
                    "pricePerQuintal": 1930.0,
                    "pickupDate": (now + timedelta(days=1)).strftime("%Y-%m-%d"),
                    "paymentTerms": "Same-day UPI",
                    "status": "pending",
                    "createdAt": now_iso,
                },
                {
                    "id": "req-offer-2",
                    "farmerId": "seed-farmer-sanju",
                    "farmerName": "Sanju (संजू)",
                    "village": "Demo Village: Malur, Kolar",
                    "quantity": 25.0,
                    "pricePerQuintal": 1900.0,
                    "pickupDate": (now + timedelta(days=2)).strftime("%Y-%m-%d"),
                    "paymentTerms": "50% advance",
                    "status": "pending",
                    "createdAt": now_iso,
                },
            ],
            "createdAt": now_iso,
        }
    ]

    group_listings = [
        {
            "id": "grp-1",
            "title": "Nashik Village Red Onion Bulk Pool (Demo)",
            "cropName": "Nashik Red Onion",
            "variety": "Red Garwa",
            "village": "Demo Village: Pimpalgaon & Lasalgaon",
            "district": "Nashik",
            "state": "Maharashtra",
            "unit": "quintal",
            "targetQuantity": 100.0,
            "pooledQuantity": 55.0,
            "askingPrice": 1680.0,
            "status": "open",
            "contributions": [
                {
                    "id": "gc-1",
                    "farmerId": "seed-farmer-sunil",
                    "farmerName": "Sunil (सुनील)",
                    "quantity": 30.0,
                    "allocatedQuantity": 0.0,
                    "payoutAmount": 0.0,
                    "createdAt": now_iso,
                },
                {
                    "id": "gc-2",
                    "farmerId": "seed-farmer-shankar",
                    "farmerName": "Shankar (शंकर)",
                    "quantity": 25.0,
                    "allocatedQuantity": 0.0,
                    "payoutAmount": 0.0,
                    "createdAt": now_iso,
                },
            ],
            "allocations": [],
            "createdAt": now_iso,
        }
    ]

    price_alerts = [
        {
            "id": "alert-1",
            "userId": "seed-farmer-sunil",
            "commodity": "Onion",
            "mandi": "Lasalgaon APMC",
            "direction": "above",
            "thresholdPerQuintal": 1600.0,
            "isActive": True,
            "lastTriggeredDate": today_str,
            "createdAt": now_iso,
        }
    ]

    receipts = [
        {
            "id": "rcpt-1001",
            "receiptNumber": "KC-RCPT-2026-1001",
            "orderId": "ord-1001",
            "farmerId": "seed-farmer-sunil",
            "farmerName": "Sunil (सुनील)",
            "farmerVillage": "Demo Village: Pimpalgaon Baswant, Nashik",
            "buyerId": "seed-buyer-amit",
            "buyerName": "Amit (अमित)",
            "cropName": "Nashik Red Onion",
            "variety": "Red Garwa",
            "agreedQuantity": 10.0,
            "weighedQuantity": 9.95,
            "unit": "quintal",
            "ratePerQuintal": 1650.0,
            "ratePerKg": 16.5,
            "grossAmount": 16417.5,
            "deductions": 117.5,
            "deductionNote": "Standard 0.7% moisture/sack tare",
            "transportCharges": 450.0,
            "finalPayable": 15850.0,
            "paymentStatus": "paid",
            "isLocked": True,
            "adjustments": [],
            "createdAt": now_iso,
        }
    ]

    orders = [
        {
            "id": "ord-1001",
            "orderNumber": "KC-2026-1001",
            "buyerId": "seed-buyer-amit",
            "buyerName": "Amit (अमित)",
            "farmerId": "seed-farmer-sunil",
            "farmerName": "Sunil (सुनील)",
            "items": [
                {
                    "productId": "seed-prod-sunil",
                    "productName": "Nashik Red Onion",
                    "quantity": 10,
                    "unit": "quintal",
                    "unitPrice": 1650,
                    "subtotal": 16500,
                }
            ],
            "totalAmount": 16500,
            "deliveryAddress": "Pune Market Yard (Demo), Pune, Maharashtra",
            "paymentMethod": "razorpay_upi",
            "status": "delivered",
            "receiptId": "rcpt-1001",
            "createdAt": now_iso,
            "updatedAt": now_iso,
        }
    ]

    conversations = [
        {
            "id": "conv-1",
            "productId": "seed-prod-sunil",
            "productName": "Nashik Red Onion",
            "productImage": CROP_IMAGES["onion"],
            "participants": [
                {"userId": "seed-farmer-sunil", "name": "Sunil (सुनील)", "role": "farmer", "isOnline": True},
                {"userId": "seed-buyer-amit", "name": "Amit (अमित)", "role": "consumer", "isOnline": True},
            ],
            "unreadCount": 1,
            "createdAt": now_iso,
            "updatedAt": now_iso,
        }
    ]

    messages = {
        "conv-1": [
            {
                "id": "msg-1",
                "conversationId": "conv-1",
                "senderId": "seed-buyer-amit",
                "senderName": "Amit (अमित)",
                "content": "नमस्ते सुनील जी, पिंपलगांव से ग्रेड A प्याज कल सुबह पिकअप के लिए तैयार है क्या?",
                "type": "text",
                "createdAt": now_iso,
            },
            {
                "id": "msg-2",
                "conversationId": "conv-1",
                "senderId": "seed-farmer-sunil",
                "senderName": "Sunil (सुनील)",
                "content": "हां अमित जी, 50 किलो बोरी में 40 क्विंटल तैयार है। आप बोली लगा सकते हैं।",
                "type": "text",
                "createdAt": now_iso,
            },
        ]
    }

    offers = [
        {
            "id": "offer-1",
            "conversationId": "conv-1",
            "productId": "seed-prod-sunil",
            "productName": "Nashik Red Onion",
            "fromUserId": "seed-buyer-amit",
            "fromUserName": "Amit (अमित)",
            "toUserId": "seed-farmer-sunil",
            "amount": 1620,
            "quantity": 10,
            "unit": "quintal",
            "originalPrice": 1650,
            "status": "pending",
            "message": "10 quintal pickup offer",
            "createdAt": now_iso,
            "updatedAt": now_iso,
        }
    ]

    vehicles = [
        {
            "id": "veh-1",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleCategory": "Mini Truck",
            "vehicleType": "Mini Truck (Tata Ace)",
            "registrationNumber": "MH 15 GT 4821",
            "capacityKg": 1500,
            "baseFare": 400,
            "ratePerKm": 22,
            "baseLocation": "Nashik, Maharashtra",
            "isAvailable": True,
            "isDemo": True,
        },
        {
            "id": "veh-2",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleCategory": "Refrigerated Van",
            "vehicleType": "Refrigerated Van (Eicher)",
            "registrationNumber": "MH 15 KP 9034",
            "capacityKg": 4000,
            "baseFare": 850,
            "ratePerKm": 38,
            "baseLocation": "Pune, Maharashtra",
            "isAvailable": True,
            "isDemo": True,
        },
        {
            "id": "veh-3",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleCategory": "Pickup Tempo",
            "vehicleType": "Bolero Pik-Up",
            "registrationNumber": "MH 12 TR 2190",
            "capacityKg": 1800,
            "baseFare": 450,
            "ratePerKm": 24,
            "baseLocation": "Narayangaon, Pune",
            "isAvailable": True,
            "isDemo": True,
        },
        {
            "id": "veh-4",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleCategory": "Tractor & Trolley",
            "vehicleType": "Tractor & Hydraulic Trolley",
            "registrationNumber": "MH 15 AG 3312",
            "capacityKg": 2500,
            "baseFare": 350,
            "ratePerKm": 19,
            "baseLocation": "Lasalgaon, Nashik",
            "isAvailable": True,
            "isDemo": True,
        },
        {
            "id": "veh-5",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleCategory": "Heavy Truck",
            "vehicleType": "Heavy Truck (10-Ton Eicher)",
            "registrationNumber": "MH 14 HW 7741",
            "capacityKg": 10000,
            "baseFare": 1400,
            "ratePerKm": 46,
            "baseLocation": "Pune, Maharashtra",
            "isAvailable": True,
            "isDemo": True,
        },
    ]

    return_trips = [
        {
            "id": "rt-1",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleType": "Mini Truck (Tata Ace)",
            "origin": "Pune APMC, Pune",
            "destination": "Lasalgaon, Nashik",
            "availableCapacityKg": 1200.0,
            "ratePerKm": 15.0,
            "discountPercent": 30,
            "departureDate": (now + timedelta(days=1)).strftime("%Y-%m-%d"),
            "status": "open",
            "bookings": [],
            "isDemo": True,
            "createdAt": now_iso,
        }
    ]

    deliveries = [
        {
            "id": "del-1",
            "orderId": "ord-1001",
            "bookingMode": "farmer_delivery",
            "requesterId": "seed-farmer-sunil",
            "requesterName": "Sunil (सुनील)",
            "providerId": "seed-transport-suresh",
            "providerName": "Suresh Yadav",
            "vehicleCategory": "Mini Truck",
            "vehicleType": "Mini Truck (Tata Ace)",
            "vehicleNumber": "MH 15 GT 4821",
            "pickupLocation": "Demo Village: Pimpalgaon Baswant, Nashik",
            "destination": "Pune Market Yard (Demo), Pune",
            "distanceKm": 210,
            "loadWeight": 1000,
            "loadDescription": "Nashik Red Onion (10 quintals)",
            "fareBreakdown": {
                "baseFare": 400,
                "distanceCharge": 4620,
                "weightSurcharge": 0,
                "estimatedTotal": 5020,
                "note": "Estimated demo fare (not live GPS metered)",
            },
            "estimatedFare": 5020,
            "deliveryOtp": "4829",
            "otpVerified": True,
            "proofOfDelivery": "Delivered & weighed at Pune Market Yard Gate 3",
            "driverRating": 5,
            "status": "delivered",
            "isDemo": True,
            "createdAt": now_iso,
            "updatedAt": now_iso,
        },
        {
            "id": "del-2",
            "orderId": None,
            "bookingMode": "buyer_pickup",
            "requesterId": "seed-buyer-pooja",
            "requesterName": "Pooja (पूजा)",
            "providerId": None,
            "providerName": None,
            "vehicleCategory": "Pickup Tempo",
            "vehicleType": "Bolero Pik-Up",
            "vehicleNumber": None,
            "pickupLocation": "Demo Village: Narayangaon, Pune",
            "destination": "Kothrud Fresh Mart (Demo), Pune",
            "distanceKm": 78,
            "loadWeight": 800,
            "loadDescription": "Vine Tomato (8 quintals)",
            "fareBreakdown": {
                "baseFare": 450,
                "distanceCharge": 1872,
                "weightSurcharge": 0,
                "estimatedTotal": 2322,
                "note": "Estimated demo fare (not live GPS metered)",
            },
            "estimatedFare": 2322,
            "deliveryOtp": "7315",
            "otpVerified": False,
            "proofOfDelivery": None,
            "driverRating": None,
            "status": "requested",
            "isDemo": True,
            "createdAt": now_iso,
            "updatedAt": now_iso,
        },
    ]

    notifications = [
        {
            "id": "notif-1",
            "userId": "seed-farmer-sunil",
            "type": "mandi_alert",
            "titleEn": "Onion price crossed ₹1,600/qtl at Lasalgaon APMC",
            "titleHi": "लासलगांव मंडी में प्याज भाव ₹1,600/क्विंटल से ऊपर गया",
            "messageEn": "Latest modal price: ₹1,650/quintal (₹16.50/kg). Source: AGMARKNET / OGD Cached Snapshot.",
            "messageHi": "ताजा मॉडल भाव: ₹1,650/क्विंटल (₹16.50/किलो)। स्रोत: AGMARKNET कैश्ड डेटा।",
            "read": False,
            "createdAt": now_iso,
        },
        {
            "id": "notif-2",
            "userId": "seed-farmer-sunil",
            "type": "bid",
            "titleEn": "New bid ₹1,690/qtl from Deepak on Nashik Red Onion",
            "titleHi": "दीपक से नासिक लाल प्याज पर ₹1,690/क्विंटल की नई बोली आई",
            "messageEn": "20 quintals requested. Total value ₹33,800.",
            "messageHi": "20 क्विंटल की मांग। कुल मूल्य ₹33,800।",
            "read": False,
            "createdAt": now_iso,
        },
    ]

    audit_logs = [
        {
            "id": "audit-1",
            "actorId": "system",
            "action": "seed_initialized",
            "entityType": "system",
            "entityId": "seed-v1",
            "details": {"farmers": len(FARMER_DEMO_SEEDS), "buyers": len(BUYER_DEMO_SEEDS)},
            "createdAt": now_iso,
        }
    ]

    return {
        "users": users,
        "passwords": passwords,
        "categories": categories,
        "product_catalogue": product_catalogue,
        "products": products,
        "mandi_observations": mandi_observations,
        "price_alerts": price_alerts,
        "auctions": auctions,
        "bids": bids,
        "buyer_requirements": buyer_requirements,
        "group_listings": group_listings,
        "receipts": receipts,
        "orders": orders,
        "conversations": conversations,
        "messages": messages,
        "offers": offers,
        "vehicles": vehicles,
        "deliveries": deliveries,
        "return_trips": return_trips,
        "services": [
            {
                "id": "srv-cold-nashik",
                "providerId": "seed-transport-suresh",
                "providerName": "Sahyadri Agri Storage (Demo)",
                "category": "cold_storage",
                "title": "Cold Storage Chambers (Onion & Tomato)",
                "titleHi": "शीतगृह भंडारण (प्याज और टमाटर)",
                "location": "Pimpalgaon Baswant, Nashik, Maharashtra",
                "capacity": "200 Metric Tons available",
                "price": 120.0,
                "unit": "quintal/month",
                "rating": 4.7,
                "isAvailable": True,
                "isDemo": True,
            },
            {
                "id": "srv-warehouse-pune",
                "providerId": "seed-transport-suresh",
                "providerName": "Deccan Rural Warehouse (Demo)",
                "category": "warehouse",
                "title": "Dry Grain & Pulses Warehouse",
                "titleHi": "अनाज व दाल गोदाम भंडारण",
                "location": "Market Yard, Pune, Maharashtra",
                "capacity": "350 Metric Tons available",
                "price": 85.0,
                "unit": "quintal/month",
                "rating": 4.6,
                "isAvailable": True,
                "isDemo": True,
            },
            {
                "id": "srv-tractor-shirur",
                "providerId": "seed-farmer-sunil",
                "providerName": "Shirur Farm Mechanization (Demo)",
                "category": "equipment",
                "title": "45 HP Tractor + Rotavator Rental",
                "titleHi": "ट्रैक्टर व रोटावेटर किराए पर",
                "location": "Shirur, Pune, Maharashtra",
                "capacity": "Available daily 6 AM - 7 PM",
                "price": 750.0,
                "unit": "hour",
                "rating": 4.9,
                "isAvailable": True,
                "isDemo": True,
            },
            {
                "id": "srv-harvester-indore",
                "providerId": "seed-farmer-rajesh",
                "providerName": "Malwa Combine Harvesters (Demo)",
                "category": "harvesting",
                "title": "Combine Harvester & Thresher Service",
                "titleHi": "कंबाइन हार्वेस्टर व थ्रेसर सेवा",
                "location": "Indore, Madhya Pradesh",
                "capacity": "Wheat, Gram & Soybean",
                "price": 1800.0,
                "unit": "acre",
                "rating": 4.8,
                "isAvailable": True,
                "isDemo": True,
            },
        ],
        "service_bookings": [],
        "complaints": [],
        "payments": [],
        "support_tickets": [],
        "notifications": notifications,
        "audit_logs": audit_logs,
        "weather_cache": {},
    }
