from __future__ import annotations

from typing import Any


def _img(photo_id: str) -> str:
    return f"https://images.unsplash.com/{photo_id}?auto=format&fit=crop&w=800&q=80"


VEGETABLE_CATALOGUE_RAW: list[tuple[str, str, str, float, float, str, str]] = [
    ("potato", "Potato", "आलू", 25.0, 50.0, "kg", "photo-1518977676601-b53f82aba655"),
    ("onion", "Onion", "प्याज", 40.0, 50.0, "kg", "photo-1587049352846-4a222e784d38"),
    ("tomato", "Tomato", "टमाटर", 35.0, 40.0, "kg", "photo-1546094096-0df4bcaaa337"),
    ("cauliflower", "Cauliflower", "फूलगोभी", 30.0, 35.0, "piece", "photo-1568584711075-3d021a7c3ca3"),
    ("brinjal", "Brinjal", "बैंगन", 30.0, 50.0, "kg", "photo-1615484477778-ca3b77940c25"),
    ("cabbage", "Cabbage", "पत्तागोभी", 15.0, 25.0, "kg", "photo-1594282486552-05b4d80fbb9f"),
    ("capsicum", "Capsicum", "शिमला मिर्च", 60.0, 115.0, "kg", "photo-1563565375-f3fdfdbefa83"),
    ("ladies-finger", "Ladies Finger", "भिंडी", 24.0, 130.0, "kg", "photo-1425543103986-22abb7d7e8d2"),
    ("pumpkin", "Pumpkin", "कद्दू", 18.0, 20.0, "kg", "photo-1570586437263-ab629fccc818"),
    ("radish", "Radish", "मूली", 26.0, 30.0, "kg", "photo-1590165482129-7b8f193c9e95"),
    ("ridge-gourd", "Ridge Gourd", "तोरई", 20.0, 30.0, "kg", "photo-1598170845058-32b9d6a5da37"),
    ("sweet-potato", "Sweet Potato", "शकरकंद", 29.0, 50.0, "kg", "photo-1596097635121-14b63b7a0c19"),
    ("spinach", "Spinach", "पालक", 11.0, 14.0, "kg", "photo-1576045057995-568f588f82fb"),
    ("bottle-gourd", "Bottle Gourd", "लौकी", 20.0, 20.0, "kg", "photo-1598170845058-32b9d6a5da37"),
    ("bitter-gourd", "Bitter Gourd", "करेला", 50.0, 50.0, "kg", "photo-1598170845058-32b9d6a5da37"),
    ("cucumber", "Cucumber", "खीरा", 30.0, 30.0, "kg", "photo-1449300079323-02e209d9d3a6"),
    ("carrot", "Carrot", "गाजर", 70.0, 70.0, "kg", "photo-1598170845058-32b9d6a5da37"),
    ("beetroot", "Beetroot", "चुकंदर", 40.0, 40.0, "kg", "photo-1593105544559-ecb03bf76f82"),
    ("green-chilli", "Green Chilli", "हरी मिर्च", 50.0, 50.0, "kg", "photo-1588252303782-cb80119abd6d"),
    ("green-peas", "Green Peas", "मटर", 44.0, 44.0, "kg", "photo-1587735243615-c03f25aaff15"),
    ("beans", "Beans", "फली", 80.0, 80.0, "kg", "photo-1567375698348-5d9d5ae99de0"),
    ("ginger", "Ginger", "अदरक", 180.0, 180.0, "kg", "photo-1615485500704-8e990f9900f7"),
    ("garlic", "Garlic", "लहसुन", 74.0, 74.0, "kg", "photo-1540148426945-6cf22a6b2383"),
    ("coriander-leaves", "Coriander Leaves", "धनिया", 15.0, 15.0, "bunch", "photo-1595855759920-86582396756a"),
    ("mint", "Mint", "पुदीना", 10.0, 10.0, "bunch", "photo-1628556270448-4d4e4148e1b1"),
]

# (slug, name_en, name_hi, price_per_quintal, approx_price_per_kg, photo_id)
GRAINS_PULSES_CATALOGUE_RAW: list[tuple[str, str, str, float, float, str]] = [
    ("wheat", "Wheat", "गेहूं", 2951.08, 29.51, "photo-1574323347407-f5e1ad6d020b"),
    ("atta", "Atta", "आटा", 3391.79, 33.92, "photo-1509440159596-0249088772ff"),
    ("rice", "Rice", "चावल", 4365.21, 43.65, "photo-1586201375761-83865001e31c"),
    ("gram-dal", "Gram Dal", "चना दाल", 8882.99, 88.83, "photo-1585996944300-e5bb24355a93"),
    ("urad-dal", "Urad Dal", "उड़द दाल", 11845.64, 118.46, "photo-1585996944300-e5bb24355a93"),
    ("tur-arhar-dal", "Tur/Arhar Dal", "अरहर दाल", 12794.76, 127.95, "photo-1585996944300-e5bb24355a93"),
    ("moong-dal", "Moong Dal", "मूंग दाल", 10630.66, 106.31, "photo-1585996944300-e5bb24355a93"),
    ("masoor-dal", "Masoor Dal", "मसूर दाल", 8250.34, 82.50, "photo-1585996944300-e5bb24355a93"),
    ("broken-rice", "Broken Rice", "टूटा चावल", 3058.72, 30.59, "photo-1586201375761-83865001e31c"),
]


def build_product_catalogue(observed_date: str, updated_iso: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []

    for slug, name, name_hi, min_p, max_p, unit, photo_id in VEGETABLE_CATALOGUE_RAW:
        modal_kg = round((min_p + max_p) / 2.0, 2)
        per_qtl = round(modal_kg * 100.0, 2) if unit in ("kg", "piece") else None
        range_display = (
            f"₹{min_p:g}–{max_p:g}/{unit}" if min_p != max_p else f"₹{min_p:g}/{unit}"
        )
        if slug == "cauliflower":
            range_display = "₹30–35/piece or kg"
        items.append(
            {
                "id": f"catitem-{slug}",
                "slug": slug,
                "name": name,
                "nameHi": name_hi,
                "categoryId": "cat-veg",
                "categoryName": "Vegetables",
                "categoryNameHi": "सब्ज़ियां",
                "defaultUnit": unit,
                "referenceMin": min_p,
                "referenceMax": max_p,
                "referenceModalPerUnit": modal_kg,
                "referencePerKg": modal_kg if unit in ("kg", "piece") else None,
                "referencePerQuintal": per_qtl,
                "referenceDisplay": range_display,
                "mandiName": "Lasalgaon / Regional Indicative",
                "district": "Nashik",
                "state": "Maharashtra",
                "source": "Indicative Sample Reference (Not Verified Live)",
                "isLiveVerified": False,
                "observedDate": observed_date,
                "lastUpdated": updated_iso,
                "image": _img(photo_id),
            }
        )

    for slug, name, name_hi, per_qtl, per_kg, photo_id in GRAINS_PULSES_CATALOGUE_RAW:
        items.append(
            {
                "id": f"catitem-{slug}",
                "slug": slug,
                "name": name,
                "nameHi": name_hi,
                "categoryId": "cat-grain",
                "categoryName": "Grains & Pulses",
                "categoryNameHi": "अनाज व दालें",
                "defaultUnit": "quintal",
                "referenceMin": per_qtl,
                "referenceMax": per_qtl,
                "referenceModalPerUnit": per_qtl,
                "referencePerKg": per_kg,
                "referencePerQuintal": per_qtl,
                "referenceDisplay": f"₹{per_qtl:,.2f}/qtl (₹{per_kg:.2f}/kg)",
                "mandiName": "Sehore / National Wholesale Indicative",
                "district": "Sehore",
                "state": "Madhya Pradesh",
                "source": "Indicative Sample Reference (Not Verified Live)",
                "isLiveVerified": False,
                "observedDate": observed_date,
                "lastUpdated": updated_iso,
                "image": _img(photo_id),
            }
        )

    return items


def find_catalogue_item(query_name: str, catalogue: list[dict[str, Any]]) -> dict[str, Any] | None:
    q = query_name.strip().lower()
    if not q:
        return None
    for item in catalogue:
        if (
            item["id"].lower() == q
            or item["slug"].lower() == q
            or item["name"].lower() == q
            or item["nameHi"].lower() == q
        ):
            return item
    for item in catalogue:
        if item["name"].lower() in q or q in item["name"].lower() or item["nameHi"] in query_name:
            return item
    return None
