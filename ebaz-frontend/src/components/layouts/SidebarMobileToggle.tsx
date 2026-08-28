import { Menu } from 'lucide-react'
import { cn } from '../../lib/utils'

interface SidebarMobileToggleProps {
  onClick: () => void
  className?: string
}

export function SidebarMobileToggle({ onClick, className }: SidebarMobileToggleProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center rounded-md p-2 text-gray-700 hover:bg-gray-100 md:hidden',
        className
      )}
    >
      <Menu className="h-6 w-6" />
      <span className="sr-only">فتح القائمة</span>
    </button>
  )
}
