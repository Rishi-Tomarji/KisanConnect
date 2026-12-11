import { Link } from "react-router-dom"
import { Icon } from "./icon"
import { useLanguage } from "@/contexts/LanguageContext"

export function Footer() {
  const { t } = useLanguage()
  return (
    <footer className="bg-stone-900 text-white py-10">
      <div className="container mx-auto px-4">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <Icon name="sprout" className="h-7 w-7 text-green-400" />
              <span className="text-xl font-bold">{t("KisanConnect", "किसान कनेक्ट")}</span>
            </div>
            <p className="text-stone-400 text-sm max-w-md">
              {t(
                "Village marketplace connecting Indian farmers directly with buyers, AGMARKNET price intelligence, auctions, and GaadiConnect transport.",
                "भारतीय किसानों को सीधे खरीदारों, मंडी भाव जानकारी, फसल नीलामी और गाड़ी कनेक्ट परिवहन से जोड़ने वाला मंच।"
              )}
            </p>
          </div>

          <div>
            <h4 className="font-semibold mb-3">{t("Marketplace", "बाज़ार सेवाएं")}</h4>
            <nav className="space-y-2 text-sm text-stone-400">
              <Link to="/marketplace" className="block hover:text-white">{t("Crop Listings", "फसल बाज़ार")}</Link>
              <Link to="/auctions" className="block hover:text-white">{t("Buyer Bidding", "खरीदार बोली")}</Link>
              <Link to="/mandi" className="block hover:text-white">{t("Mandi Intelligence", "मंडी भाव")}</Link>
              <Link to="/groups" className="block hover:text-white">{t("Group Selling", "समूह बिक्री")}</Link>
            </nav>
          </div>

          <div>
            <h4 className="font-semibold mb-3">{t("Farmer Tools", "किसान उपकरण")}</h4>
            <nav className="space-y-2 text-sm text-stone-400">
              <Link to="/lens" className="block hover:text-white">{t("Kisan Lens (OCR)", "अनुवाद लेंस")}</Link>
              <Link to="/weather" className="block hover:text-white">{t("Weather Alerts", "मौसम अलर्ट")}</Link>
              <Link to="/receipts" className="block hover:text-white">{t("Digital Receipts", "डिजिटल रसीद")}</Link>
              <Link to="/transport" className="block hover:text-white">{t("GaadiConnect", "गाड़ी कनेक्ट")}</Link>
            </nav>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-stone-800 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-400">
          <p>© 2026 KisanConnect · {t("Demo profiles & locations are fictional unless verified.", "सभी डेमो प्रोफ़ाइल और गांव केवल प्रदर्शन के लिए हैं।")}</p>
        </div>
      </div>
    </footer>
  )
}
