import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Store, LayoutDashboard, Package, BarChart3, ShoppingBag, LogOut, Menu, X, Truck, ChevronRight, MessageSquare } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'

const NAV_ITEMS = [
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
  const { user, logout, setUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // تحديث حالة الموافقة من الخادم — النسخة المحفوظة محلياً (localStorage)
  // تُلتقط عند تسجيل الدول وبقيت قديمة حتى بعد موافقة الإدارة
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

  const handleLogout = () => { logout(); navigate('/') }

  return (
    <div className="min-h-screen bg-gray-100 flex" dir="rtl">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 right-0 z-50 w-64 bg-white shadow-2xl border-l border-gray-100 flex flex-col transition-transform duration-300 md:relative md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}`}>
        {/* Logo */}
        <div className="p-6 border-b border-gray-100">
          <Link to="/" className="flex items-center gap-2 text-primary font-extrabold text-xl">
            <Store size={24} />
            <span>إيباز</span>
          </Link>
          <p className="text-xs text-gray-400 mt-1">لوحة البائع</p>
        </div>

        {/* User Info */}
        {user && (
          <div className="px-6 py-4 border-b border-gray-100 bg-primary/5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg">
                {(user.supplier_name || user.username)?.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="font-bold text-gray-900 text-sm">{user.supplier_name || user.first_name || user.username}</div>
                <div className={`text-xs font-medium ${user.is_approved ? 'text-green-600' : 'text-orange-500'}`}>
                  {user.is_approved ? '✅ موافق عليه' : '⏳ في انتظار الموافقة'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ label, path, icon: Icon }) => (
            <Link key={path} to={path} onClick={() => { setSidebarOpen(false); if (path === '/vendor/messages') setUnread(0) }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all ${location.pathname === path ? 'bg-primary text-white shadow-md' : 'text-gray-600 hover:bg-gray-50 hover:text-primary'}`}>
              <Icon size={18} />
              {label}
              {path === '/vendor/messages' && unread > 0 && (
                <span className="mr-auto bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                  {unread}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100">
          <Link to={user?.shop_id ? `/shops/${user.shop_id}` : '/shops'} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-500 hover:text-primary transition mb-1">
            <Store size={16} /> زيارة متجري
          </Link>
          <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-50 rounded-xl transition">
            <LogOut size={16} /> تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && <div className="fixed inset-0 bg-black/30 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="md:hidden p-2 text-gray-600">
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <Link to="/vendor/dashboard" className="hover:text-primary">البائع</Link>
            <ChevronRight size={14} className="rotate-180" />
            <span className="text-gray-800 font-medium">
              {NAV_ITEMS.find(n => n.path === location.pathname)?.label || 'لوحة التحكم'}
            </span>
          </div>
          <Link to="/products" className="text-sm text-primary hover:underline hidden md:block">← المتجر</Link>
        </header>

        <div className="flex-1 p-6 overflow-auto">{children}</div>
      </main>
    </div>
  )
}