import { Link, useLocation, useNavigate } from 'react-router-dom'
import { User, ShoppingBag, LogOut, ChevronLeft, MapPin } from 'lucide-react'
import { useAuth } from '../../store/authStore'

const NAV_ITEMS = [
  { label: 'طلباتي', path: '/profile/orders', icon: ShoppingBag },
  { label: 'إعدادات الحساب', path: '/profile/settings', icon: User },
]

export default function UserLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <aside className="w-full md:w-64 shrink-0">
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 text-center border-b border-gray-50 bg-primary/5">
              <div className="w-20 h-20 bg-primary text-white rounded-full flex items-center justify-center mx-auto mb-3 text-2xl font-bold shadow-lg">
                {user?.username?.[0].toUpperCase()}
              </div>
              <h2 className="font-bold text-gray-900">{user?.username}</h2>
              <p className="text-xs text-gray-400 mt-1">{user?.email}</p>
            </div>

            <nav className="p-2">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-medium transition-all mb-1 ${
                    location.pathname === item.path
                      ? 'bg-primary text-white shadow-md'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon size={18} />
                    {item.label}
                  </div>
                  <ChevronLeft size={16} className={location.pathname === item.path ? 'opacity-100' : 'opacity-30'} />
                </Link>
              ))}
              
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all mt-4"
              >
                <LogOut size={18} />
                تسجيل الخروج
              </button>
            </nav>
          </div>

          <div className="mt-6 bg-primary/10 rounded-2xl p-4 border border-primary/10">
            <div className="flex items-center gap-2 text-primary font-bold text-sm mb-2">
              <MapPin size={16} /> عنوانك الافتراضي
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              الجزائر العاصمة، بئر مراد رايس، حي 100 مسكن...
            </p>
            <Link to="/profile/settings" className="text-[10px] text-primary underline mt-2 block font-bold">تعديل العنوان</Link>
          </div>
        </aside>

        {/* Content */}
        <div className="flex-1">
          {children}
        </div>
      </div>
    </div>
  )
}
