import { NavLink, useLocation } from 'react-router-dom'
import { type LucideIcon, ChevronDown } from 'lucide-react'

import { cn } from '../../lib/utils'

export interface SidebarNavItem {
  path: string
  label: string
  icon: LucideIcon
  badge?: number | string
  /** exact: true → active فقط عند المسار نفسه (لا يشمل المسارات الفرعية) */
  exact?: boolean
}

export interface SidebarNavGroup {
  /** عنوان المجموعة — لا مسار له، فقط زر فتح/إغلاق */
  label: string
  icon?: LucideIcon
  children: SidebarNavItem[]
}

interface NavItemProps extends SidebarNavItem {
  onClick?: () => void
}

/** افحص إن كان العنصر مجموعة (has children) */
export function isNavGroup(item: SidebarNavItem | SidebarNavGroup): item is SidebarNavGroup {
  return 'children' in item
}

/**
 * عنصر تنقل موحد للقوائم الجانبية
 * - active state مرئية من الرابط الحالي
 * - badge اختياري (مثل عدد غير المقروء)
 * - exact: يمنع تفعيل العنصر عندما يكون المسار الحالي فرعاً له
 */
export function NavItem({ path, label, icon: Icon, badge, onClick, exact = false, theme = 'slate' }: NavItemProps & { theme?: 'slate' | 'dzmart' }) {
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
          ? theme === 'dzmart'
            ? 'bg-[#FF5E00] text-white shadow-lg shadow-[#FF5E00]/30'
            : 'bg-slate-700 text-white shadow-md'
          : theme === 'dzmart'
            ? 'text-slate-300 hover:bg-white/10 hover:text-white'
            : 'text-slate-200 hover:bg-slate-800 hover:text-slate-100',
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

/**
 * مجموعة تنقل منسدلة — تفتح/تغلق مع ChevronDown
 * تفتح تلقائياً عند وجود مسار فرعي نشط
 */
export function NavGroup({ group, isOpen, onToggle, theme = 'slate' }: {
  group: SidebarNavGroup
  isOpen: boolean
  onToggle: () => void
  theme?: 'slate' | 'dzmart'
}) {
  const location = useLocation()

  // هل أي مسار فرعي نشط الآن؟
  const hasActiveChild = group.children.some(child => {
    const exact = child.exact ?? false
    return exact
      ? location.pathname === child.path
      : location.pathname === child.path || location.pathname.startsWith(child.path + '/')
  })

  return (
    <div className="space-y-1">
      <button
        onClick={onToggle}
        className={cn(
          'flex items-center gap-3 w-full px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-200',
          hasActiveChild
            ? 'text-white'
            : theme === 'dzmart'
              ? 'text-slate-300 hover:bg-white/10 hover:text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-slate-100',
        )}
      >
        {group.icon && <group.icon size={18} className="shrink-0" />}
        <span className="flex-1 truncate text-right">{group.label}</span>
        <ChevronDown
          size={16}
          className={cn(
            'shrink-0 transition-transform duration-200 text-slate-400',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {/* الأبناء — ينزلقون بسلاسة */}
      <div
        className={cn(
          'space-y-1 overflow-hidden transition-all duration-300 ease-in-out mr-4',
          isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0',
        )}
      >
        {group.children.map(child => (
          <NavItem
            key={child.path}
            path={child.path}
            label={child.label}
            icon={child.icon}
            badge={child.badge}
            exact={child.exact}
          />
        ))}
      </div>
    </div>
  )
}
