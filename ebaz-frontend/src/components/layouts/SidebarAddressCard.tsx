import { MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cn } from '../../lib/utils'
import { useTranslation } from 'react-i18next'

interface SidebarAddressCardProps {
  /** نص العنوان الافتراضي (يُعرض حرفياً) */
  address?: string
  /** رابط تعديل العنوان */
  editHref?: string
  className?: string
}

/**
 * بطاقة «عنوانك الافتراضي» في تذييل الـ Sidebar
 * مكررة في UserLayout الأصلي — تُستخرج لتبقى قابلة للاستخدام
 */
export function SidebarAddressCard({
  address,
  editHref = '/profile/settings',
  className,
}: SidebarAddressCardProps) {
  const { t } = useTranslation()
  const shown = address || t('profile.defaultAddress')
  return (
    <div className={cn('mx-3 mb-3 bg-slate-800/50 rounded-xl p-4 border border-slate-700/50', className)}>
      <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm mb-2">
        <MapPin size={16} /> {t('profile.defaultAddressTitle')}
      </div>
      <p className="text-xs text-slate-300 leading-relaxed">
        {shown}
      </p>
      <Link to={editHref} className="text-[10px] text-emerald-400 underline mt-2 block font-bold">
        {t('profile.editAddress')}
      </Link>
    </div>
  )
}