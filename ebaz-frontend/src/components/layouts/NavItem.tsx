import { NavLink, useLocation } from 'react-router-dom'
import { type LucideIcon } from 'lucide-react'

import { cn } from '../../lib/utils'

export interface SidebarNavItem {
  path: string
  label: string
  icon: LucideIcon
  badge?: number | string
}

interface NavItemProps extends SidebarNavItem {
  onClick?: () => void
  exact?: boolean
}

/**
 * عنصر تنقل موحد للقوائم الجانبية
 * - active state مرئية من الرابط الحالي
 * - badge اختياري (مثل عدد غير المقروء)
 * - responsive: هو عنصر عادي على الديسكتوب
 */
export function NavItem({ path, label, icon: Icon, badge, onClick, exact = false }: NavItemProps) {
  const location = useLocation()
  const isActive = exact
    ? location.pathname === path
    : location.pathname === path || location.pathname.startsWith(path + '/')

  return (
    <NavLink
      to={path}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-200',
        isActive
          ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm'
          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
      )}
    >
      <Icon size={18} className="shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {badge !== undefined && Number(badge) > 0 && (
        <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center leading-tight">
          {badge}
        </span>
      )}
    </NavLink>
  )
}
