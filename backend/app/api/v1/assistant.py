from __future__ import annotations

from typing import Any, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.deps import get_optional_user
from app.services.demo_store import store

router = APIRouter(prefix="/assistant", tags=["assistant"])


class AssistantQueryRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    language: Literal["hi", "en"] = "hi"
    crop: str | None = None
    district: str | None = None


class CropImageAnalyzeRequest(BaseModel):
    imageData: str = Field(min_length=20, max_length=4_500_000)
    cropName: str = Field(default="Crop", max_length=100)
    notes: str = Field(default="", max_length=400)
    language: Literal["hi", "en"] = "hi"


def _grounded_agri_reply(q: str, lang: str, crop: str | None, district: str | None) -> dict[str, Any]:
    ql = q.lower()
    topic = "general"

    if any(k in ql for k in ("price", "mandi", "rate", "भाव", "मंडी", "दाम")):
        topic = "mandi"
        obs = next(
            (o for o in store.mandi_observations if (crop and crop.lower() in o["commodity"].lower()) or o["commodity"].lower() in ql),
            store.mandi_observations[0] if store.mandi_observations else None,
        )
        if obs:
            answer = (
                f"{obs['commodity']} का ताज़ा मंडी संदर्भ भाव ({obs['mandi']}, {obs['observedDate']}): मॉडल ₹{obs['modalPrice']}/क्विंटल (₹{round(obs['modalPrice']/100, 2)}/किलो)। ग्रेड A उपज पर आप मंडी भाव से 3–5% ऊपर या परिवहन घटाकर अपना मूल्य तय कर सकते हैं।"
                if lang == "hi"
                else f"Latest reference mandi observation for {obs['commodity']} ({obs['mandi']}, {obs['observedDate']}): Modal ₹{obs['modalPrice']}/quintal (₹{round(obs['modalPrice']/100, 2)}/kg). Adjust +3-5% for Grade A quality or factor transport cost."
            )
        else:
            answer = (
                "मंडी भाव देखने के लिए 'मंडी भाव' पेज खोलें और 'सिंक करें' दबाएं।"
                if lang == "hi"
                else "Open the Mandi Rates page and click Sync to load latest APMC observations."
            )
    elif any(k in ql for k in ("transport", "truck", "tractor", "gaadi", "गाड़ी", "किराया", "वाहन")):
        topic = "transport"
        answer = (
            "गाड़ीकनेक्ट में दूरी (किमी) और वजन (किलो) डालकर स्मार्ट वाहन मिलान देखें — ट्रैक्टर-ट्रॉली, पिकअप, मिनी ट्रक या कोल्ड वैन चुनें और वापसी ट्रिप शेयरिंग से 25–30% किराया बचाएं।"
            if lang == "hi"
            else "Use GaadiConnect's smart vehicle matcher with distance and weight to compare Tractor-Trolley, Pickup, Mini/Heavy Truck, or Cold Van estimates, plus discounted return-trip load pooling."
        )
    elif any(k in ql for k in ("list", "sell", "बेच", "लिस्ट", "फसल जोड़")):
        topic = "listing"
        answer = (
            "फसल बेचने के लिए Farmer Dashboard → 'Add Product' खोलें, कैटलॉग से फसल चुनें (हिंदी/अंग्रेजी), ग्रेड व मात्रा भरें, और अपना बिक्री मूल्य तय करें। आप अधिकतम 5 कंप्रेस्ड फोटो भी अपलोड कर सकते हैं।"
            if lang == "hi"
            else "Go to Farmer Dashboard -> Add Product, select your crop from the 34-item catalogue, set grade, quantity, up to 5 photos, and enter your own asking price alongside the mandi reference."
        )
    elif any(k in ql for k in ("water", "irrigat", "fertilizer", "खाद", "सिंचाई", "बुवाई", "मौसम", "rain")):
        topic = "cultivation"
        answer = (
            f"{crop or 'फसल'} के लिए सिंचाई से पहले मौसम पेज पर वर्षा और NASA POWER मिट्टी नमी (%) अवश्य जांचें। कटाई से 7–10 दिन पहले सिंचाई रोकें और संतुलित NPK का उपयोग मिट्टी जांच (Soil Health Card) के अनुसार करें।"
            if lang == "hi"
            else f"For {crop or 'your crop'}, check Rain & NASA POWER Soil Wetness on the Weather page before irrigation. Stop watering 7-10 days prior to harvest for better shelf life, and dose NPK per Soil Health Card."
        )
    else:
        answer = (
            "मैं किसान AI सहायक हूँ! आप मुझसे मंडी भाव, फसल लिस्टिंग, गाड़ीकनेक्ट किराया, सिंचाई/खाद मार्गदर्शन या मौसम सलाह के बारे में हिंदी या अंग्रेजी में पूछ सकते हैं।"
            if lang == "hi"
            else "I am Kisan AI! Ask me about mandi price interpretation, creating crop listings, GaadiConnect transport fares, or general irrigation and cultivation practices."
        )

    return {
        "answer": answer,
        "topic": topic,
        "provider": "KisanConnect Grounded Knowledge Base",
        "disclaimer": (
            "यह सामान्य मार्गदर्शन है; फसल रोग या उर्वरक की सटीक मात्रा के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) से परामर्श लें।"
            if lang == "hi"
            else "Advisory guidance only. Verify dosage and agronomic decisions with your local KVK officer."
        ),
    }


@router.post("/ask")
async def ask_kisan_ai(
    payload: AssistantQueryRequest,
    _: dict | None = Depends(get_optional_user),
) -> dict[str, Any]:
    settings = get_settings()
    if settings.ai_api_key.strip():
        try:
            system_msg = (
                "You are KisanConnect AI, a helpful bilingual (Hindi/English) Indian agricultural marketplace assistant. "
                "Give practical, concise advice and never fabricate live market prices or medical/pesticide guarantees."
            )
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    f"{settings.ai_api_base_url.rstrip('/')}/chat/completions",
                    headers={"Authorization": f"Bearer {settings.ai_api_key.strip()}"},
                    json={
                        "model": settings.ai_model,
                        "messages": [
                            {"role": "system", "content": system_msg},
                            {
                                "role": "user",
                                "content": f"Language: {payload.language}. Crop: {payload.crop or 'N/A'}. District: {payload.district or 'India'}. Question: {payload.question}",
                            },
                        ],
                        "max_tokens": 350,
                    },
                )
                resp.raise_for_status()
                content = resp.json()["choices"][0]["message"]["content"]
                return {
                    "answer": content,
                    "topic": "ai_provider",
                    "provider": settings.ai_model,
                    "disclaimer": "AI-assisted guidance; confirm pesticide/dosage locally.",
                }
        except Exception:
            pass

    return _grounded_agri_reply(payload.question, payload.language, payload.crop, payload.district)


@router.post("/analyze-crop-image")
async def analyze_crop_image(
    payload: CropImageAnalyzeRequest,
    _: dict | None = Depends(get_optional_user),
) -> dict[str, Any]:
    if not payload.imageData.startswith("data:image/"):
        raise HTTPException(status_code=422, detail="Please upload a valid image file")

    lang = payload.language
    crop = payload.cropName or "Crop"
    possible_observations = (
        [
            "पत्ती पर धब्बे, पीलापन या झुलसा (Blight / Nutrient Stress) की संभावना देखें",
            "निचली पत्तियों में नमी के कारण फफूंद (Fungal Leaf Spot) या रस चूसने वाले कीट (Thrips/Aphids) जांचें",
            "खेत में जल निकासी सुधारें और संक्रमित पत्तियां अलग करें",
        ]
        if lang == "hi"
        else [
            "Check for leaf spots, chlorosis (yellowing), or early blight lesions under visible light",
            "Inspect leaf undersides for sap-sucking pests (thrips/aphids) or high-humidity fungal spots",
            "Ensure field drainage and isolate visibly affected foliage before spraying",
        ]
    )

    return {
        "cropName": crop,
        "isConfirmedDiagnosis": False,
        "confidenceNote": (
            "प्रारंभिक दृश्य मार्गदर्शन (पुष्ट निदान नहीं)"
            if lang == "hi"
            else "Preliminary Visual Guidance (NOT a confirmed diagnosis)"
        ),
        "possibleSymptoms": possible_observations,
        "recommendedNextSteps": (
            "सटीक उपचार से पहले नजदीकी कृषि विज्ञान केंद्र (KVK) या कृषि विशेषज्ञ को फोटो दिखाकर सत्यापन कराएं।"
            if lang == "hi"
            else "Consult your local Krishi Vigyan Kendra (KVK) agronomist before applying chemical treatments."
        ),
    }
