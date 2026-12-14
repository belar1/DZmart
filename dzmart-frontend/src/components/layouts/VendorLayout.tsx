import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Store, LayoutDashboard, Package, BarChart3, ShoppingBag, Truck, ChevronRight, MessageSquare, Plug, Coins, ShoppingCart, Users, CreditCard, TrendingUp } from 'lucide-react'

import { useAuth } from '../../store/authStore'
import api from '../../lib/api'
import { Sidebar, SidebarTrigger } from './Sidebar'
import type { SidebarNavItem, SidebarNavGroup } from './NavItem'
import { LogoutButton } from './LogoutButton'
import { FacebookPixel } from '../../components/ui/facebook-pixel'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../ui/language-switcher'

// تعريف البنود بمفاتيح الترجمة — التسمية تُحل في المكوّن حسب اللغة الحالية
interface NavDef { labelKey: string; path: string; icon: typeof LayoutDashboard; exact?: boolean }
interface NavGroupDef { labelKey: string; icon: typeof LayoutDashboard; children: NavDef[] }

const NAV_ITEMS_DEF: (NavDef | NavGroupDef)[] = [
  { labelKey: 'vendorNav.dashboard', path: '/vendor/dashboard', icon: LayoutDashboard },
  { labelKey: 'vendorNav.products', path: '/vendor/products', icon: Package },
  { labelKey: 'vendorNav.inventory', path: '/vendor/inventory', icon: BarChart3 },
  { labelKey: 'vendorNav.orders', path: '/vendor/orders', icon: ShoppingBag },
  { labelKey: 'vendorNav.abandoned', path: '/vendor/abandoned', icon: ShoppingCart },
  { labelKey: 'vendorNav.reports', path: '/vendor/reports', icon: TrendingUp },
  { labelKey: 'vendorNav.team', path: '/vendor/team', icon: Users },
  { labelKey: 'vendorNav.messages', path: '/vendor/messages', icon: MessageSquare },
  { labelKey: 'vendorNav.delivery', icon: Truck, children: [
    { labelKey: 'vendorNav.deliveryCompanies', path: '/vendor/delivery', icon: Truck, exact: true },
    { labelKey: 'vendorNav.deliveryRates', path: '/vendor/delivery/rates', icon: Coins },
  ]},
  { labelKey: 'vendorNav.subscription', path: '/vendor/subscription', icon: CreditCard },
  { labelKey: 'vendorNav.integrations', path: '/vendor/integrations', icon: Plug },
  { labelKey: 'vendorNav.settings', path: '/vendor/settings', icon: Store },
]

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [pixelId, setPixelId] = useState<string>('')
  const { user, setUser } = useAuth()
  const { t } = useTranslation()
  const location = useLocation()
  const isOrdersStaff = useAuth((s) => s.isOrdersStaff())


  // تحديث حالة الموافقة من الخادم — النسخة المحفوظة محلياً (localStorage)
  useEffect(() => {
    if (!user) return
    api.get('/auth/me/').then(res => setUser(res.data)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // بنود الشريط الجانبي — التسميات تُحل حسب اللغة الحالية
  const translateNav = (items: (NavDef | NavGroupDef)[]): (SidebarNavItem | SidebarNavGroup)[] =>
    items.map(item =>
      'children' in item
        ? { label: t(item.labelKey), icon: item.icon, children: item.children.map(c => ({ label: t(c.labelKey), path: c.path, icon: c.icon, exact: c.exact })) }
        : { label: t(item.labelKey), path: item.path, icon: item.icon, exact: item.exact },
    )
  const navItems = isOrdersStaff
    ? [{ label: t('vendorNav.orders'), path: '/vendor/orders', icon: ShoppingBag } as SidebarNavItem]
    : translateNav(NAV_ITEMS_DEF)
  const navLabel = (pathname: string): string => {
    for (const item of NAV_ITEMS_DEF) {
      if ('children' in item) {
        const child = item.children.find(c => c.path === pathname)
        if (child) return t(child.labelKey)
      } else if (item.path === pathname) {
        return t(item.labelKey)
      }
    }
    return t('vendorNav.dashboard')
  }

  // جلب Pixel ID من إعدادات المتجر
  useEffect(() => {
    if (!user?.shop_id) return
    api.get('/vendor/shop/').then(res => {
      if (res.data.facebook_pixel_id) {
        setPixelId(res.data.facebook_pixel_id)
      }
    }).catch(() => {})
  }, [user?.shop_id])

  // شارة الرسائل غير المقروءة — تحديث دوري خفيف
  useEffect(() => {
    if (!user) return
    let stop = false
    const load = () => api.get('/messages/unread-count/')
      .then(res => { if (!stop) setUnread(res.data.unread || 0) })
      .catch(() => {})
    load()
    const timer = setInterval(load, 30000)
    return () => { stop = true; clearInterval(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.username])

  // تصفير الشارة فور فتح الرسائل
  useEffect(() => {
    if (location.pathname.startsWith('/vendor/messages') && unread > 0) {
      setUnread(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar موحد — يستجيب لرابط الصفحة الحالي تلقائياً */}
      <Sidebar
        theme="dzmart"
        items={navItems}
        badges={{ '/vendor/messages': unread }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        header={
          <div className="px-4 py-4 border-b border-slate-700 space-y-3">
            <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2.5">
              <img src="/dzmart.png" alt="DZ MART" className="h-10 w-10 rounded-xl ring-1 ring-white/15" />
              <span className="text-slate-50 font-extrabold text-lg tracking-wide">DZ MART</span>
            </Link>
            {user && (
              <div className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.07] ring-1 ring-white/10">
                <div className="w-11 h-11 rounded-full bg-slate-600 text-slate-50 flex items-center justify-center font-bold text-base shrink-0 shadow-sm">
                  {(user.supplier_name || user.username)?.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-100 text-sm truncate leading-tight">
                    {user.supplier_name || user.first_name || user.username}
                  </div>
                  <div className={`text-[10px] font-medium truncate mt-0.5 ${user.is_approved ? 'text-emerald-400' : 'text-yellow-400'}`}>
                    {user.is_approved ? `✅ ${t('vendorNav.approved')}` : `⏳ ${t('vendorNav.pendingApproval')}`}
                  </div>
                </div>
              </div>
            )}
          </div>
        }
        footer={
          <>
            <Link
              to={user?.shop_id ? `/shops/${user.shop_id}` : '/shops'}
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm text-slate-200 hover:bg-[#FF5E00]/15 hover:text-[#FFB25A] transition-all"
            >
              <Store size={18} /> {t('vendorNav.visitMyShop')}
            </Link>
            <LanguageSwitcher variant="light" />
            <LogoutButton onAfterLogout={() => setSidebarOpen(false)}>
              {t('common.logout')}
            </LogoutButton>
          </>
        }
      />
      {/* Facebook Pixel لتتبع التحويلات */}
      {pixelId && <FacebookPixel pixelId={pixelId} />}

      {/* Main */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar — يحوي زر فتح الـ Sidebar على الجوال */}
        <header className="bg-gradient-to-l from-[#22304A] to-[#0F1622] border-b border-white/10 px-4 sm:px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <SidebarTrigger onClick={() => setSidebarOpen(true)} />
          <div className="flex items-center gap-1 text-sm text-slate-400">
            <Link to="/vendor/dashboard" className="hover:text-slate-200">{t('vendorNav.vendor')}</Link>
            <ChevronRight size={14} className="rotate-180" />
            <span className="text-slate-100 font-medium">
              {navLabel(location.pathname)}
            </span>
          </div>
          <Link to="/products" className="text-sm text-slate-300 hover:text-[#FFB25A] hover:underline hidden md:block transition-colors">{t('vendorNav.backToStore')}</Link>
        </header>

        <div data-theme="dzmart" className="flex-1 p-4 sm:p-6 overflow-auto bg-gradient-to-b from-[#1B2436] via-[#151D2E] to-[#0F1622]">{children}</div>
      </main>
    </div>
  )
}