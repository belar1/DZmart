import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Store, LayoutDashboard, Package, BarChart3, ShoppingBag, Truck, ChevronRight, MessageSquare } from 'lucide-react'

import { useAuth } from '../../store/authStore'
import api from '../../lib/api'
import { Sidebar, SidebarTrigger } from './Sidebar'
import type { SidebarNavItem } from './NavItem'
import { LogoutButton } from './LogoutButton'

const NAV_ITEMS: SidebarNavItem[] = [
  { label: 'لوحة التحكم', path: '/vendor/dashboard', icon: LayoutDashboard },
  { label: 'منتجاتي', path: '/vendor/products', icon: Package },
  { label: 'المخزون', path: '/vendor/inventory', icon: BarChart3 },
  { label: 'الطلبات', path: '/vendor/orders', icon: ShoppingBag },
  { label: 'الرسائل', path: '/vendor/messages', icon: MessageSquare },
  { label: 'شركات التوصيل', path: '/vendor/delivery', icon: Truck },
  { label: 'الإعدادات', path: '/vendor/settings', icon: Store },
]

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const { user, setUser } = useAuth()
  const location = useLocation()

  // تحديث حالة الموافقة من الخادم — النسخة المحفوظة محلياً (localStorage)
  useEffect(() => {
    if (!user) return
    api.get('/auth/me/').then(res => setUser(res.data)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    <div className="min-h-screen bg-gray-100 flex" dir="rtl">
      {/* Sidebar موحد — يستجيب لرابط الصفحة الحالي تلقائياً */}
      <Sidebar
        items={NAV_ITEMS}
        badges={{ '/vendor/messages': unread }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        header={
          <div className="p-5 border-b border-sidebar-border">
            <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2 text-sidebar-primary font-extrabold text-xl">
              <Store size={22} />
              <span>إيباز</span>
            </Link>
            <p className="text-xs text-sidebar-foreground/60 mt-1">لوحة البائع</p>
          </div>
        }
        footer={
          <>
            <Link
              to={user?.shop_id ? `/shops/${user.shop_id}` : '/shops'}
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
            >
              <Store size={18} /> زيارة متجري
            </Link>
            <LogoutButton onAfterLogout={() => setSidebarOpen(false)}>
              تسجيل الخروج
            </LogoutButton>
          </>
        }
      />

      {/* بطاقة المستخدم (يستخدمها الـ Sidebar كـ header إضافي) */}
      {user && (
        <div className="hidden">
          <div className="px-5 py-4 border-b border-sidebar-border bg-sidebar-accent/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center font-bold text-lg shrink-0">
                {(user.supplier_name || user.username)?.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sidebar-foreground text-sm truncate">{user.supplier_name || user.first_name || user.username}</div>
                <div className={`text-xs font-medium truncate ${user.is_approved ? 'text-green-600' : 'text-orange-500'}`}>
                  {user.is_approved ? '✅ موافق عليه' : '⏳ في انتظار الموافقة'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar — يحوي زر فتح الـ Sidebar على الجوال */}
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <SidebarTrigger onClick={() => setSidebarOpen(true)} />
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <Link to="/vendor/dashboard" className="hover:text-sidebar-primary">البائع</Link>
            <ChevronRight size={14} className="rotate-180" />
            <span className="text-gray-800 font-medium">
              {NAV_ITEMS.find(n => n.path === location.pathname)?.label || 'لوحة التحكم'}
            </span>
          </div>
          <Link to="/products" className="text-sm text-sidebar-primary hover:underline hidden md:block">← المتجر</Link>
        </header>

        <div className="flex-1 p-4 sm:p-6 overflow-auto">{children}</div>
      </main>
    </div>
  )
}
