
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
    <div className={cn('px-2 py-2 space-y-3', className)}>
      <Link to="/" className="flex items-center gap-2.5 text-slate-50 font-extrabold text-lg">
        <img src="/dzmart.png" alt="DZ MART" className="h-9 w-9 rounded-xl ring-1 ring-white/15" />
        <span>DZ MART</span>
      </Link>
      <div className="flex items-center gap-3 p-2 rounded-lg bg-white/[0.07] ring-1 ring-white/10">
        <div className="w-11 h-11 bg-[#FF5E00]/25 text-slate-50 rounded-full flex items-center justify-center font-bold text-base shrink-0 shadow-sm">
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