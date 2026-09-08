import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../../store/authStore'
import { Sidebar, SidebarTrigger } from './Sidebar'
import { LogoutButton } from './LogoutButton'
import { UserHeaderCard } from './UserHeaderCard'
import { SidebarAddressCard } from './SidebarAddressCard'
import type { SidebarNavItem } from './NavItem'
import { ShoppingBag, User } from 'lucide-react'

const NAV_ITEMS: SidebarNavItem[] = [
  { label: 'طلباتي', path: '/profile/orders', icon: ShoppingBag },
  { label: 'إعدادات الحساب', path: '/profile/settings', icon: User },
]

/**
 * UserLayout — layout route لمنطقة العميل (Profile)
 * - يحتوي على Sidebar شادكن slate مع بطاقة المستخدم
 * - لا يحتوي على Navbar/Footer (هذه صفحات داخلية)
 * - على الجوال: زر فتح الـ Sidebar + المحتوى
 */
export default function UserLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user } = useAuth()

  return (
    <div className="min-h-screen flex" dir="rtl">
      <Sidebar
        items={NAV_ITEMS}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        header={<UserHeaderCard user={user} />}
        footer={
          <div className="space-y-2">
            <SidebarAddressCard />
            <LogoutButton onAfterLogout={() => setSidebarOpen(false)}>
              تسجيل الخروج
            </LogoutButton>
          </div>
        }
      />

      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar على الجوال فقط (يحتوي زر فتح الـ Sidebar) */}
        <header className="sticky top-0 z-30 bg-sidebar border-b border-sidebar-border px-4 py-3 flex items-center md:hidden">
          <SidebarTrigger onClick={() => setSidebarOpen(true)} />
          <span className="font-bold text-sidebar-primary mr-3">إيباز</span>
        </header>

        <div className="flex-1 p-4 sm:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}