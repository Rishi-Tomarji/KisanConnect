import { useState } from "react"
import { Link, NavLink } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Icon } from "./icon"
import { ThemeToggle } from "./ThemeToggle"
import { useAuth } from "@/contexts/AuthContext"
import { useCart } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"
import { api } from "@/services/api"

interface AppNotification {
  id: string
  titleEn?: string
  titleHi?: string
  messageEn?: string
  messageHi?: string
  read?: boolean
  createdAt?: string
}

export function Header() {
  const { user, logout } = useAuth()
  const { itemCount } = useCart()
  const { lang, toggleLang, t } = useLanguage()
  const queryClient = useQueryClient()
  const [notifOpen, setNotifOpen] = useState(false)

  const { data: notifications = [] } = useQuery<AppNotification[]>({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const res = await api.get<{ data: AppNotification[] }>("/translate/notifications")
      return res.data.data || []
    },
    enabled: Boolean(user),
    staleTime: 20_000,
  })

  const unreadCount = notifications.filter((n) => !n.read).length

  const markRead = async (id: string) => {
    try {
      await api.post(`/translate/notifications/${id}/read`, {})
      await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] })
    } catch {
      // ignore offline or transient errors
    }
  }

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
    { to: "/assistant", label: t("AI Kisan", "AI किसान") },
    { to: "/services", label: t("Services", "सेवाएं") },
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

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={t("Notifications", "सूचनाएं")}
                className="relative inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Icon name="bell" className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1 text-xs font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-stone-200 bg-white p-3 shadow-xl z-50 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-100 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wide text-stone-700 dark:text-slate-200">
                      {t("Notification Centre", "सूचना केंद्र")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-stone-500 hover:text-stone-800 dark:text-slate-400"
                    >
                      ✕
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-stone-500 dark:text-slate-400">
                      {t("No notifications yet.", "अभी कोई सूचना नहीं है।")}
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-2">
                      {notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl p-2.5 text-xs border ${
                            n.read
                              ? "border-stone-100 bg-stone-50/70 dark:border-slate-800 dark:bg-slate-800/40"
                              : "border-primary-200 bg-primary-50/70 dark:border-emerald-700 dark:bg-emerald-950/40"
                          }`}
                        >
                          <p className="font-semibold text-stone-900 dark:text-slate-100">
                            {lang === "hi" ? n.titleHi || n.titleEn : n.titleEn || n.titleHi}
                          </p>
                          <p className="text-stone-600 dark:text-slate-300 mt-0.5">
                            {lang === "hi" ? n.messageHi || n.messageEn : n.messageEn || n.messageHi}
                          </p>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => markRead(n.id)}
                              className="mt-1.5 text-[11px] font-semibold text-primary-700 hover:underline dark:text-emerald-400"
                            >
                              {t("Mark as read", "पठित चिह्नित करें")}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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
