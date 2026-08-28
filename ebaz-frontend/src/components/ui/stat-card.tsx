import { type LucideIcon } from 'lucide-react'
import { Card, CardContent } from './card'
import { cn } from '../../lib/utils'

type StatColor = 'blue' | 'green' | 'purple' | 'orange'

const COLOR_CLASSES: Record<StatColor, { light: string; text: string }> = {
  blue:   { light: 'bg-blue-50',   text: 'text-blue-600' },
  green:  { light: 'bg-green-50',  text: 'text-green-600' },
  purple: { light: 'bg-purple-50', text: 'text-purple-600' },
  orange: { light: 'bg-orange-50', text: 'text-orange-600' },
}

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string | number
  color?: StatColor
  className?: string
}

/**
 * بطاقة إحصائية موحدة (شادكن RTL-friendly)
 * تستبدل النمط المكرر في لوحة البائع dashboard وباقي اللوحات
 */
export function StatCard({ icon: Icon, label, value, color = 'blue', className }: StatCardProps) {
  const { light, text } = COLOR_CLASSES[color]
  return (
    <Card className={cn('p-5', className)}>
      <CardContent className="p-0">
        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center mb-3', light)}>
          <Icon size={24} className={text} />
        </div>
        <div className="text-3xl font-extrabold text-gray-900">{value}</div>
        <div className="text-sm text-gray-500 mt-1">{label}</div>
      </CardContent>
    </Card>
  )
}
