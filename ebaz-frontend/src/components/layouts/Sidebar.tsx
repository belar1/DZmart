import * as React from 'react'
import { X } from 'lucide-react'

import { cn } from '../../lib/utils'
import { NavItem, type SidebarNavItem } from './NavItem'

export interface SidebarBadgeMap {
  /** خريطة مسار → شارة لعرضها على العنصر (مثل عدد غير المقروء) */
  [path: string]: number | string | undefined
}

export interface SidebarProps {
  items: SidebarNavItem[]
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
 * Sidebar موحد (شادكن) — يحل تكرار VendorLayout و UserLayout و Navbar
 * - على md+: ثابت عمودي على اليمين (RTL)
 * - على الجوال: drawer ينزلق مع overlay
 */
export function Sidebar({ items, header, footer, badges, open, onClose, className }: SidebarProps) {
  // إغلاق الـ drawer تلقائياً عند تغيير المسار
  const location = window.location
  React.useEffect(() => {
    onClose?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  return (
    <>
      {/* Overlay على الجوال */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 right-0 z-50 w-64 bg-sidebar text-sidebar-foreground shadow-2xl border-l border-sidebar-border flex flex-col transition-transform duration-300',
          // على md+: ثابت دائماً
          'md:sticky md:top-0 md:translate-x-0 md:shadow-none md:h-screen',
          // على الجوال: ينزلق
          open ? 'translate-x-0' : 'translate-x-full md:translate-x-0',
          className,
        )}
      >
        {/* زر الإغلاق على الجوال */}
        <button
          onClick={onClose}
          className="md:hidden absolute left-3 top-3 p-1.5 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg"
          aria-label="إغلاق القائمة"
        >
          <X size={20} />
        </button>

        {header && <div className="shrink-0">{header}</div>}

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {items.map(item => (
            <NavItem
              key={item.path}
              path={item.path}
              label={item.label}
              icon={item.icon}
              badge={badges?.[item.path]}
            />
          ))}
        </nav>

        {footer && <div className="shrink-0 border-t border-sidebar-border p-3 space-y-1">{footer}</div>}
      </aside>
    </>
  )
}

/** زر فتح الـ Sidebar على الجوال (يوضع في الـ topbar) */
export function SidebarTrigger({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'md:hidden p-2 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg transition-colors',
        className,
      )}
      aria-label="فتح القائمة الجانبية"
    >
      <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </button>
  )
}
