import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'

import { useTranslation } from 'react-i18next'
import { useAuth } from '../../store/authStore'
import { cn } from '../../lib/utils'

interface LogoutButtonProps {
  className?: string
  /** يُستدعى بعد تسجيل الخروج (مثلاً لإغلاق drawer على الجوال) */
  onAfterLogout?: () => void
}

/**
 * زر تسجيل الخروج الموحد
 * - يحل تكرار handleLogout في 3 ملفات
 * - نص "تسجيل الخروج" قابل للتخصيص عبر children
 */
export function LogoutButton({
  className, onAfterLogout, children }: LogoutButtonProps & { children?: React.ReactNode }) {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
    onAfterLogout?.()
  }

  return (
    <button
      onClick={handleLogout}
      className={cn(
        'w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-red-400 hover:bg-red-900/20 transition-colors',
        className,
      )}
    >
      <LogOut size={18} />
      {children || t('components.logout')}
    </button>
  )
}