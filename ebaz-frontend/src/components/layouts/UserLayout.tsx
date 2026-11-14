import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../../store/authStore'
import { Sidebar, SidebarTrigger } from './Sidebar'
import { LogoutButton } from './LogoutButton'
import { UserHeaderCard } from './UserHeaderCard'
import { SidebarAddressCard } from './SidebarAddressCard'
import type { SidebarNavItem } from './NavItem'
import { ShoppingBag, User, Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../ui/language-switcher'

/**
 * UserLayout — layout route لمنطقة العميل (Profile)
 * - يحتوي على Sidebar شادكن slate مع بطاقة المستخدم
 * - لا يحتوي على Navbar/Footer (هذه صفحات داخلية)
 * - على الجوال: زر فتح الـ Sidebar + المحتوى
 */
export default function UserLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user } = useAuth()
  const { t } = useTranslation()
  const NAV_ITEMS: SidebarNavItem[] = [
    { label: t('profile.myOrders'), path: '/profile/orders', icon: ShoppingBag },
    { label: t('profile.following'), path: '/profile/following', icon: Heart },
    { label: t('profile.settings'), path: '/profile/settings', icon: User },
  ]

  return (
    <div className="min-h-screen flex" dir="rtl">
      <Sidebar
        theme="dzorai"
        items={NAV_ITEMS}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        header={<UserHeaderCard user={user} />}
        footer={
          <div className="space-y-2">
            <SidebarAddressCard />
            <LanguageSwitcher variant="light" />
            <LogoutButton onAfterLogout={() => setSidebarOpen(false)}>
              {t('common.logout')}
            </LogoutButton>
          </div>
        }
      />

      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar على الجوال فقط (يحتوي زر فتح الـ Sidebar) */}
        <header className="sticky top-0 z-30 bg-gradient-to-l from-[#0F1622] to-[#1B2436] border-b border-white/10 px-4 py-3 flex items-center md:hidden">
          <SidebarTrigger onClick={() => setSidebarOpen(true)} />
          <span className="font-bold text-white mr-3">DZORAI</span>
        </header>

        <div data-theme="dzorai" className="flex-1 p-4 sm:p-6 bg-gradient-to-b from-[#1B2436] via-[#151D2E] to-[#0F1622]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}