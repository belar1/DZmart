import * as React from 'react'
import { X } from 'lucide-react'

import { cn } from '../../lib/utils'
import { NavItem, NavGroup, isNavGroup, type SidebarNavItem, type SidebarNavGroup } from './NavItem'
import { useTranslation } from 'react-i18next'

export interface SidebarBadgeMap {
  /** خريطة مسار → شارة لعرضها على العنصر (مثل عدد غير المقروء) */
  [path: string]: number | string | undefined
}

export interface SidebarProps {
  items: (SidebarNavItem | SidebarNavGroup)[]
  /** عناصر تُعرض في رأس الـ Sidebar (شعار/لوجو/بطاقة المستخدم) */
  header?: React.ReactNode
  /** عناصر تُعرض في تذييل الـ Sidebar (روابط + تسجيل الخروج) */
  footer?: React.ReactNode
  /** badges تُعرض على عناصر القائمة: خريطة من المسار إلى الرقم */
  badges?: SidebarBadgeMap
  /** على الجوال: هل الـ drawer مفتوح؟ */
  open?: boolean
  /** يُستدعى لإغلاق الـ drawer (تمرير إلى X button) */
  onClose?: () => void
  className?: string
}

/**
 * Sidebar موحد (شادكن) — يدعم العناصر الفردية والمجموعات المنسدلة
 * - على md+: sticky على اليمين داخل flex container (لا يطفو فوق المحتوى)
 * - على الجوال: drawer ينزلق من اليمين مع overlay
 */
export function Sidebar({ items, header, footer, badges, open, onClose, className, theme = 'slate' }: SidebarProps & { theme?: 'slate' | 'dzmart' }) {
  const location = window.location
  React.useEffect(() => {
    onClose?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  // المجموعات المفتوحة — تفتح تلقائياً عند نشاط مسار فرعي
  const [openGroups, setOpenGroups] = React.useState<Set<string>>(() => {
    const initial = new Set<string>()
    for (const item of items) {
      if (isNavGroup(item)) {
        const hasActive = item.children.some(child =>
          location.pathname === child.path || location.pathname.startsWith(child.path + '/')
        )
        if (hasActive) initial.add(item.label)
      }
    }
    return initial
  })

  const toggleGroup = (label: string) => {
    setOpenGroups(prev => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

    const { t } = useTranslation()
return (
    <>
      {/* Overlay على الجوال فقط — يُغلق الـ drawer عند النقر خارجه */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          theme === 'dzmart'
            ? 'fixed inset-y-0 start-0 z-50 w-64 bg-gradient-to-b from-[#22304A] to-[#0F1622] text-slate-100 border-e border-white/10 flex flex-col transition-transform duration-300 md:transition-none shadow-2xl'
            : 'fixed inset-y-0 start-0 z-50 w-64 bg-slate-900 text-slate-100 border-e border-slate-700 flex flex-col transition-transform duration-300 md:transition-none shadow-2xl',
          // على md+: sticky داخل flex container (لا يطفو فوق المحتوى)
          'md:sticky md:top-0 md:h-screen md:shrink-0 md:translate-x-0 md:shadow-none',
          // على الجوال فقط: ينزلق من بداية السطر (يمين RTL / يسار LTR)
          // max-md مطلوب: Tailwind يخرج rtl:/ltr: بعد md:، فبدونها تتغلب قاعدة الانزلاق
          // على md:translate-x-0 وتُخفي السايدبار على الديسكتوب أيضاً
          open ? 'translate-x-0 shadow-2xl' : 'max-md:rtl:translate-x-full max-md:ltr:-translate-x-full',
          className,
        )}
      >
        {/* زر الإغلاق على الجوال */}
        <button
          onClick={onClose}
          className="md:hidden absolute end-3 top-3 p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-all"
          aria-label={t('layout.closeMenu')}
        >
          <X size={20} />
        </button>

        {header && <div className="shrink-0">{header}</div>}

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {items.map((item, idx) =>
            isNavGroup(item) ? (
              <NavGroup
                key={item.label}
                group={item}
                isOpen={openGroups.has(item.label)}
                onToggle={() => toggleGroup(item.label)}
                theme={theme}
              />
            ) : (
              <NavItem
                key={item.path || `nav-${idx}`}
                path={item.path}
                label={item.label}
                icon={item.icon}
                badge={badges?.[item.path]}
                exact={item.exact}
                theme={theme}
              />
            ),
          )}
        </nav>

        {footer && <div className={cn('shrink-0 p-3 space-y-1', theme === 'dzmart' ? 'border-t border-white/10' : 'border-t border-slate-700')}>{footer}</div>}
      </aside>
    </>
  )
}

/** زر فتح الـ Sidebar على الجوال (يوضع في الـ topbar) */
export function SidebarTrigger({ onClick, className }: { onClick: () => void; className?: string }) {
  const { t } = useTranslation()
  return (
    <button
      onClick={onClick}
      className={cn(
        'md:hidden p-2 text-slate-300 hover:bg-slate-800 hover:text-slate-100 rounded-lg transition-all',
        className,
      )}
      aria-label={t('layout.openMenu')}
    >
      <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </button>
  )
}
