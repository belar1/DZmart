import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock } from 'lucide-react'

/**
 * عد تنازلي حي (أيام/ساعات/دقائق/ثواني) — يتحدث كل ثانية.
 * ينقطع عند بلوغ الهدف ويخفي نفسه.
 */
export function useCountdown(target: string | Date | null | undefined) {
  const [left, setLeft] = useState<{ d: number; h: number; m: number; s: number } | null>(null)

  useEffect(() => {
    if (!target) return setLeft(null)
    const end = new Date(target).getTime()
    if (Number.isNaN(end)) return setLeft(null)

    const tick = () => {
      const diff = end - Date.now()
      if (diff <= 0) return setLeft(null)
      setLeft({
        d: Math.floor(diff / 86_400_000),
        h: Math.floor((diff / 3_600_000) % 24),
        m: Math.floor((diff / 60_000) % 60),
        s: Math.floor((diff / 1_000) % 60),
      })
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [target])

  return left
}

const Cell = ({ value, label }: { value: number; label: string }) => (
  <div className="flex flex-col items-center">
    <span className="min-w-[3.25rem] md:min-w-[4rem] bg-gray-900 text-white font-extrabold text-lg md:text-2xl rounded-xl px-2.5 py-2 md:py-3 text-center tabular-nums shadow-md" dir="ltr">
      {String(value).padStart(2, '0')}
    </span>
    <span className="text-[10px] md:text-xs text-gray-500 mt-1.5 font-bold">{label}</span>
  </div>
)

/** خانات العداد — تختفي كاملة إذا انتهى العرض */
export default function CountdownTimer({ target }: { target: string | Date | null | undefined }) {
  const { t } = useTranslation()
  const left = useCountdown(target)
  if (!left) return null
  return (
    <div className="flex items-center gap-2.5 md:gap-4 mt-5" dir="ltr">
      <Clock size={16} className="text-gray-400 shrink-0 hidden sm:block" />
      <Cell value={left.d} label={t('vendorNav.day')} />
      <span className="font-extrabold text-gray-300 text-xl -mt-5">:</span>
      <Cell value={left.h} label={t('vendorNav.hour')} />
      <span className="font-extrabold text-gray-300 text-xl -mt-5">:</span>
      <Cell value={left.m} label={t('vendorNav.minute')} />
      <span className="font-extrabold text-gray-300 text-xl -mt-5">:</span>
      <Cell value={left.s} label={t('vendorNav.second')} />
    </div>
  )
}
