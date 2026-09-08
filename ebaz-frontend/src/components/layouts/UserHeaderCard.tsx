
import { Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/utils'
import type { SidebarUser } from './types'

interface UserHeaderCardProps {
  user: SidebarUser | null
  className?: string
}

/**
 * بطاقة المستخدم في رأس الـ Sidebar (مدمجة وأنيقة)
 * - سطر واحد: صورة + اسم (متوسطة الحجم، ليست ضخمة)
 * - خلفية خفيفة لتمييز البطاقة
 */
export function UserHeaderCard({ user, className }: UserHeaderCardProps) {
  if (!user) return null
  return (
    <div className={cn('px-4 py-4 border-b border-slate-700 space-y-3', className)}>
      <Link to="/" className="flex items-center gap-2 text-slate-50 font-extrabold text-lg">
        <Store size={22} />
        <span>إيباز</span>
      </Link>
      <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-800/50">
        <div className="w-11 h-11 bg-slate-600 text-slate-50 rounded-full flex items-center justify-center font-bold text-base shrink-0 shadow-sm">
          {user.username?.[0].toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-slate-100 text-sm truncate leading-tight">
            {user.username}
          </div>
          <div className="text-[10px] text-slate-400 truncate mt-0.5">
            {user.email}
          </div>
        </div>
      </div>
    </div>
  )
}