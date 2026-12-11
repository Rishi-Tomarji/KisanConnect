from __future__ import annotations

import re

# Protected tokens: currency amounts, dates, numbers, transaction/receipt IDs, units
PROTECTED_PATTERN = re.compile(
    r"(?:KC-[A-Z0-9-]+|₹\s?\d[\d,]*(?:\.\d+)?|\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{2,4}|\b\d+(?:,\d+)*(?:\.\d+)?\s*(?:kg|quintal|quintals|tonne|tonnes|km|%|किलो|क्विंटल)?\b)",
    re.IGNORECASE,
)

EN_TO_HI = [
    ("from farm to home, without the middleman", "खेत से घर तक, बिना बिचौलिए के"),
    ("mandi modal price", "मंडी मॉडल भाव"),
    ("suggested selling range", "सुझाया गया बिक्री भाव"),
    ("quality adjustment", "गुणवत्ता समायोजन"),
    ("estimated transport adjustment", "अनुमानित परिवहन समायोजन"),
    ("heavy rainfall alert", "भारी बारिश की चेतावनी"),
    ("heat wave alert", "लू / तेज गर्मी की चेतावनी"),
    ("place bid", "बोली लगाएं"),
    ("highest bid", "सबसे ऊंची बोली"),
    ("reserve price", "न्यूनतम आरक्षित मूल्य"),
    ("open auction", "खुली नीलामी"),
    ("sealed offer", "गुप्त बोली"),
    ("accept bid", "बोली स्वीकार करें"),
    ("reject bid", "बोली अस्वीकार करें"),
    ("counter offer", "काउंटर ऑफर"),
    ("digital receipt", "डिजिटल रसीद"),
    ("agreed quantity", "तय मात्रा"),
    ("weighed quantity", "तौली गई मात्रा"),
    ("transport charges", "परिवहन शुल्क"),
    ("final payable", "अंतिम देय राशि"),
    ("delivery otp", "डिलीवरी ओटीपी"),
    ("fresh produce", "ताजा उपज"),
    ("red onion", "लाल प्याज"),
    ("nashik red onion", "नासिक लाल प्याज"),
    ("vine tomato", "बेल टमाटर"),
    ("tomato", "टमाटर"),
    ("onion", "प्याज"),
    ("potato", "आलू"),
    ("wheat", "गेहूं"),
    ("soybean", "सोयाबीन"),
    ("turmeric", "हल्दी"),
    ("mango", "आम"),
    ("farmer", "किसान"),
    ("buyer", "खरीदार"),
    ("village", "गांव"),
    ("district", "जिला"),
    ("state", "राज्य"),
    ("price", "भाव"),
    ("quantity", "मात्रा"),
    ("available", "उपलब्ध"),
    ("grade", "ग्रेड"),
    ("harvest", "कटाई"),
    ("pickup", "पिकअप"),
    ("payment", "भुगतान"),
    ("confirmed", "पुष्ट"),
    ("pending", "लंबित"),
    ("delivered", "पहुंचाया गया"),
]

HI_TO_EN = [(hi, en) for en, hi in EN_TO_HI]


def translate_text(text: str, target_lang: str = "hi") -> dict:
    """Translate text between Hindi and English while strictly locking numbers, prices, dates, and IDs."""
    if not text.strip():
        return {"originalText": text, "translatedText": text, "targetLanguage": target_lang, "preservedTokens": []}

    preserved: list[str] = []

    def _stash(match: re.Match[str]) -> str:
        idx = len(preserved)
        preserved.append(match.group(0))
        return f"__LOCK_{idx}__"

    masked = PROTECTED_PATTERN.sub(_stash, text)
    pairs = EN_TO_HI if target_lang == "hi" else HI_TO_EN
    result = masked
    for src, dst in pairs:
        result = re.sub(re.escape(src), dst, result, flags=re.IGNORECASE)

    for idx, token in enumerate(preserved):
        result = result.replace(f"__LOCK_{idx}__", token)

    return {
        "originalText": text,
        "translatedText": result,
        "targetLanguage": target_lang,
        "preservedTokens": preserved,
    }
