import { type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cn } from '../../lib/utils'

interface EmptyStateAction {
  label: string
  /** رابط تنقل — أو نقر مباشر، أحدهما فقط */
  href?: string
  onClick?: () => void
}

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: EmptyStateAction
  className?: string
}

/**
 * حالة فارغة موحدة (Empty State) — شادكن RTL-friendly
 * بديل أنيق عن النصوص المتفرقة في كل صفحة
 */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('text-center py-16 text-gray-400', className)}>
      <Icon size={48} className="mx-auto mb-3 opacity-30" />
      <p className="text-lg font-medium">{title}</p>
      {description && <p className="text-sm mt-1 max-w-md mx-auto leading-relaxed">{description}</p>}
      {action && (
        action.onClick ? (
          <button
            onClick={action.onClick}
            className="inline-block mt-5 px-6 py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary/90 transition"
          >
            {action.label}
          </button>
        ) : (
          <Link
            to={action.href || '/'}
            className="inline-block mt-5 px-6 py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary/90 transition"
          >
            {action.label}
          </Link>
        )
      )}
    </div>
  )
}
