import { Outlet, NavLink } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { Icon, IconName } from '@/components/icon'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { Footer } from '@/components/site-footer'
import { cn } from '@/utils/cn'

interface NavItem {
  name: string
  href: string
  icon: IconName
  roles?: string[]
}

export default function Layout() {
  const { user, logout } = useAuth()
  const { lang, toggleLang, t } = useLanguage()

  const navigation: NavItem[] = [
    { name: t('Marketplace', 'बाज़ार'), href: '/marketplace', icon: 'store' },
    { name: t('Bidding', 'बोली'), href: '/auctions', icon: 'chart' },
    { name: t('Receipts', 'रसीद'), href: '/receipts', icon: 'check-circle' },
    { name: t('Lens', 'लेंस'), href: '/lens', icon: 'search' },
    { name: t('Dashboard', 'डैशबोर्ड'), href: '/farmer/dashboard', icon: 'layout-dashboard', roles: ['farmer'] },
    { name: t('Products', 'फसलें'), href: '/farmer/products', icon: 'package', roles: ['farmer'] },
    { name: t('Orders', 'ऑर्डर'), href: '/farmer/orders', icon: 'shopping-cart', roles: ['farmer'] },
    { name: t('Chat', 'चैट'), href: '/farmer/negotiations', icon: 'message-square', roles: ['farmer'] },
    { name: t('Dashboard', 'डैशबोर्ड'), href: '/consumer/dashboard', icon: 'layout-dashboard', roles: ['consumer'] },
    { name: t('My Orders', 'मेरे ऑर्डर'), href: '/consumer/orders', icon: 'shopping-cart', roles: ['consumer'] },
    { name: t('Chat', 'चैट'), href: '/chat/conv-1', icon: 'message-circle', roles: ['consumer'] },
    { name: t('Fleet', 'बेड़ा'), href: '/transport/dashboard', icon: 'truck', roles: ['transport'] },
    { name: t('Vehicles', 'वाहन'), href: '/transport/vehicles', icon: 'box', roles: ['transport'] },
    { name: t('Deliveries', 'डिलीवरी'), href: '/transport/deliveries', icon: 'pin', roles: ['transport'] },
    { name: t('Admin', 'एडमिन'), href: '/admin/dashboard', icon: 'shield', roles: ['admin'] },
    { name: t('Users', 'उपयोगकर्ता'), href: '/admin/users', icon: 'users', roles: ['admin'] },
  ]

  const filteredNav = navigation.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  )

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="bg-white border-b border-surface-200 sticky top-0 z-40">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <NavLink to="/" className="flex items-center gap-2">
              <Icon name="sprout" className="h-7 w-7 text-primary-700" />
              <span className="text-xl font-bold text-surface-900">{t('KisanConnect', 'किसान कनेक्ट')}</span>
            </NavLink>

            <nav className="hidden md:flex items-center gap-4">
              {filteredNav.map((item) => (
                <NavLink
                  key={item.href}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-1.5 text-sm font-medium transition-colors',
                      isActive ? 'text-primary-700 font-semibold' : 'text-surface-600 hover:text-surface-900'
                    )
                  }
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                  {item.name}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={toggleLang}
                className="rounded-xl border border-primary-300 bg-primary-50 dark:bg-emerald-950/60 px-2.5 py-1 text-xs font-bold text-primary-900 dark:text-lime-200"
              >
                {lang === 'hi' ? 'हिंदी → EN' : 'EN → हिंदी'}
              </button>
              {user ? (
                <>
                  <div className="hidden sm:flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800">
                    <Icon name="user" className="h-3.5 w-3.5" />
                    <span>{user.name} · {user.role}</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={logout}>
                    {t('Logout', 'लॉगआउट')}
                  </Button>
                </>
              ) : (
                <NavLink to="/login" className="btn-primary py-2 px-4 text-sm">
                  {t('Log in', 'लॉगिन')}
                </NavLink>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav className="md:hidden bg-white border-b border-surface-200">
        <div className="container mx-auto px-4 py-2 overflow-x-auto">
          <div className="flex gap-3">
            {filteredNav.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl whitespace-nowrap',
                    isActive ? 'bg-primary-50 text-primary-700' : 'text-surface-600'
                  )
                }
              >
                <Icon name={item.icon} className="h-3.5 w-3.5" />
                {item.name}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      <main className="flex-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
