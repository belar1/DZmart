import { Link, useNavigate } from 'react-router-dom'
import { Store, ShoppingBag, User } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../store/authStore'
import { Sidebar } from './Sidebar'
import { SidebarMobileToggle } from './SidebarMobileToggle'
import { LogoutButton } from './LogoutButton'
import { UserHeaderCard } from './UserHeaderCard'
import { SidebarAddressCard } from './SidebarAddressCard'

const NAV_ITEMS = [
  { label: 'طلباتي', path: '/profile/orders', icon: ShoppingBag },
  { label: 'إعدادات الحساب', path: '/profile/settings', icon: User },
]

export default function UserLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* الشريط الجانبي */}
      <Sidebar
        items={NAV_ITEMS}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        className="hidden md:flex"
        header={<UserHeaderCard user={user} />}
        footer={
          <div className="space-y-2">
            <SidebarAddressCard />
            <LogoutButton onLogout={handleLogout} />
          </div>
        }
      />

      {/* المحتوى الرئيسي */}
      <main className="md:mr-72">
        {/* الشريط العلوي للجوال */}
        <div className="sticky top-0 z-30 bg-white border-b px-4 py-3 md:hidden">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 text-primary font-bold text-lg">
              <Store size={20} />
              <span>إيباز</span>
            </Link>
            <SidebarMobileToggle onClick={() => setSidebarOpen(true)} />
          </div>
        </div>

        {/* محتوى الصفحة */}
        <div className="flex-1 p-6">{children}</div>
      </main>
    </div>
  )
}
