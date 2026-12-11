import { Link, NavLink } from "react-router-dom"
import { Icon } from "./icon"
import { ThemeToggle } from "./ThemeToggle"
import { useAuth } from "@/contexts/AuthContext"
import { useCart } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"

export function Header() {
  const { user, logout } = useAuth()
  const { itemCount } = useCart()
  const { lang, toggleLang, t } = useLanguage()

  const dashboardPath =
    user?.role === "farmer"
      ? "/farmer/dashboard"
      : user?.role === "consumer"
        ? "/consumer/dashboard"
        : user?.role === "transport"
          ? "/transport/dashboard"
          : user?.role === "admin"
            ? "/admin/dashboard"
            : "/login"

  const navLinks = [
    { to: "/marketplace", label: t("Marketplace", "बाज़ार") },
    { to: "/auctions", label: t("Bidding", "बोली") },
    { to: "/mandi", label: t("Mandi Rates", "मंडी भाव") },
    { to: "/groups", label: t("Group Sell", "समूह बिक्री") },
    { to: "/transport", label: t("GaadiConnect", "गाड़ी कनेक्ट") },
    { to: "/weather", label: t("Weather", "मौसम") },
    { to: "/lens", label: t("Kisan Lens", "अनुवाद लेंस") },
    { to: "/receipts", label: t("Receipts", "रसीद") },
  ]

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-lg border-b border-stone-200">
      <div className="bg-primary-900 text-white/90 text-xs py-1.5 px-4">
        <div className="container mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            {t(
              "From Farm to Home, Without the Middleman",
              "खेत से घर तक, बिना बिचौलिए के — सीधा किसान बाज़ार"
            )}
          </span>
          <span className="text-lime-200 font-medium">
            {t("Demo Village Marketplace · All demo profiles labelled", "डेमो ग्राम बाज़ार · सभी डेमो प्रोफ़ाइल चिह्नित")}
          </span>
        </div>
      </div>

      <nav className="container mx-auto flex h-16 items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="KisanConnect home">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
            <Icon name="sprout" className="h-6 w-6" />
          </span>
          <span className="text-xl font-bold tracking-tight text-stone-900">
            {t("KisanConnect", "किसान कनेक्ट")}
          </span>
        </Link>

        <div className="hidden lg:flex items-center gap-4">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-semibold whitespace-nowrap transition-colors ${
                  isActive ? "text-primary-700 underline underline-offset-4" : "text-stone-700 hover:text-primary-700"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-primary-600 bg-primary-50 dark:bg-emerald-950/60 px-2.5 py-1.5 text-xs font-bold text-primary-900 dark:text-lime-200 hover:bg-primary-100 dark:hover:bg-emerald-900/60"
            title="Switch Language / भाषा बदलें"
          >
            <span>{lang === "hi" ? "हिंदी → EN" : "EN → हिंदी"}</span>
          </button>

          <Link
            to="/cart"
            className="relative inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            <Icon name="shopping-cart" className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-700 px-1 text-xs font-bold text-white">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <>
              <Link to={dashboardPath} className="btn-primary py-2 px-3 text-xs sm:text-sm">
                <Icon name="layout-dashboard" className="h-4 w-4" />
                <span className="hidden sm:inline">{user.name.split(" ")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="btn-ghost py-2 px-2 text-xs text-stone-600"
                title={t("Logout", "लॉगआउट")}
              >
                <Icon name="log-out" className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Link to="/login" className="btn-primary py-2 px-3.5 text-xs sm:text-sm">
              {t("Log in", "लॉगिन")}
            </Link>
          )}
        </div>
      </nav>

      {/* Mobile-first quick nav strip */}
      <div className="lg:hidden border-t border-stone-100 bg-stone-50 px-4 py-2 overflow-x-auto">
        <div className="flex gap-2">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                  isActive ? "bg-primary-700 text-white" : "bg-white border border-stone-200 text-stone-700"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </div>
    </header>
  )
}
