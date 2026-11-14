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

// قائمة المساعد (صلاحية الطلبات) — طلباته المسندة فقط
const STAFF_NAV_ITEMS: SidebarNavItem[] = [
  { label: 'الطلبات', path: '/vendor/orders', icon: ShoppingBag },
]

// breadcrumb: يبحث في العناصر الفردية + أبناء المجموعات
function findNavLabel(pathname: string): string {
  for (const item of NAV_ITEMS) {
    if ('children' in item) {
      const child = item.children.find(c => c.path === pathname)
      if (child) return child.label
    } else if (item.path === pathname) {
      return item.label
    }
  }
  return 'لوحة التحكم'
}

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [pixelId, setPixelId] = useState<string>('')
  const { user, setUser } = useAuth()
  const { t } = useTranslation()
  const location = useLocation()
  const isOrdersStaff = useAuth((s) => s.isOrdersStaff())
  const navItems = isOrdersStaff ? STAFF_NAV_ITEMS : NAV_ITEMS

  // تحديث حالة الموافقة من الخادم — النسخة المحفوظة محلياً (localStorage)
  useEffect(() => {
    if (!user) return
    api.get('/auth/me/').then(res => setUser(res.data)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // بنود الشريط الجانبي — مترجمة حسب اللغة الحالية
  const NAV_ITEMS: (SidebarNavItem | SidebarNavGroup)[] = [
    { label: t('vendorNav.dashboard'), path: '/vendor/dashboard', icon: LayoutDashboard },
    { label: t('vendorNav.products'), path: '/vendor/products', icon: Package },
    { label: t('vendorNav.inventory'), path: '/vendor/inventory', icon: BarChart3 },
    { label: t('vendorNav.orders'), path: '/vendor/orders', icon: ShoppingBag },
    { label: t('vendorNav.abandoned'), path: '/vendor/abandoned', icon: ShoppingCart },
    { label: t('vendorNav.reports'), path: '/vendor/reports', icon: TrendingUp },
    { label: t('vendorNav.team'), path: '/vendor/team', icon: Users },
    { label: t('vendorNav.messages'), path: '/vendor/messages', icon: MessageSquare },
    {
      label: t('vendorNav.delivery'),
      icon: Truck,
      children: [
        { label: t('vendorNav.deliveryCompanies'), path: '/vendor/delivery', icon: Truck, exact: true },
        { label: t('vendorNav.deliveryRates'), path: '/vendor/delivery/rates', icon: Coins },
      ],
    },
    { label: t('vendorNav.subscription'), path: '/vendor/subscription', icon: CreditCard },
    { label: t('vendorNav.integrations'), path: '/vendor/integrations', icon: Plug },
    { label: t('vendorNav.settings'), path: '/vendor/settings', icon: Store },
  ]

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
    <div className="min-h-screen bg-slate-50 flex" dir="rtl">
      {/* Sidebar موحد — يستجيب لرابط الصفحة الحالي تلقائياً */}
      <Sidebar
        theme="dzorai"
        items={navItems}
        badges={{ '/vendor/messages': unread }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        header={
          <div className="px-4 py-4 border-b border-slate-700 space-y-3">
            <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2.5">
              <img src="/dzorai.svg" alt="DZORAI" className="h-10 w-10 rounded-xl ring-1 ring-white/15" />
              <span className="text-slate-50 font-extrabold text-lg tracking-wide">DZORAI</span>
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
              {findNavLabel(location.pathname)}
            </span>
          </div>
          <Link to="/products" className="text-sm text-slate-300 hover:text-[#FFB25A] hover:underline hidden md:block transition-colors">← المتجر</Link>
        </header>

        <div data-theme="dzorai" className="flex-1 p-4 sm:p-6 overflow-auto bg-gradient-to-b from-[#1B2436] via-[#151D2E] to-[#0F1622]">{children}</div>
      </main>
    </div>
  )
}