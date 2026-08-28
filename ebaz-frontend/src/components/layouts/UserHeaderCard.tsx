
import { cn } from '../../lib/utils'
import type { SidebarUser } from './types'

interface UserHeaderCardProps {
  user: SidebarUser | null
  className?: string
}

/**
 * بطاقة المستخدم في رأس الـ Sidebar
 * تستخدم في UserLayout (تختلف عن VendorHeader في أن هذا للعميل)
 */
export function UserHeaderCard({ user, className }: UserHeaderCardProps) {
  if (!user) return null
  return (
    <div className={cn('p-6 text-center border-b border-sidebar-border bg-sidebar-accent/30', className)}>
      <div className="w-20 h-20 bg-sidebar-primary text-sidebar-primary-foreground rounded-full flex items-center justify-center mx-auto mb-3 text-2xl font-bold shadow-lg">
        {user.username?.[0].toUpperCase()}
      </div>
      <h2 className="font-bold text-sidebar-foreground truncate">{user.username}</h2>
      <p className="text-xs text-sidebar-foreground/60 mt-1 truncate">{user.email}</p>
    </div>
  )
}
