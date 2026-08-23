import { useEffect, useRef } from 'react'

interface Props {
  children: React.ReactNode
  className?: string
  intervalMs?: number
  /** يشغّل السلايدر على جميع المقاسات بدل التحويل لشبكة على الحاسوب */
  desktopSlider?: boolean
}

/**
 * سلايدر أفقي بالسحب مع تشغيل تلقائي، يتحول إلى شبكة ثابتة على الحاسوب
 * ما لم يُمرَّر desktopSlider. يتحرك تلقائياً شريحة كل فترة،
 * ويُوقَف مؤقتاً عند لمس المستخدم له.
 */
export default function MobileAutoSlider({ children, className = '', intervalMs = 3200, desktopSlider = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const pausedRef = useRef(false)
  const resumeTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const pause = () => {
      pausedRef.current = true
      window.clearTimeout(resumeTimer.current)
      resumeTimer.current = window.setTimeout(() => {
        pausedRef.current = false
      }, 4000)
    }
    el.addEventListener('pointerdown', pause)
    el.addEventListener('touchstart', pause, { passive: true })
    el.addEventListener('wheel', pause, { passive: true })

    const timer = window.setInterval(() => {
      if (pausedRef.current || document.hidden) return
      const maxScroll = el.scrollWidth - el.clientWidth
      if (maxScroll <= 1) return // لا يوجد فائض تمرير (عدد عناصر يملأ الشاشة بالضبط)
      const first = el.firstElementChild as HTMLElement | null
      const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
      const step = (first ? first.offsetWidth : el.clientWidth) + gap
      // في RTL تتجه قيم scrollLeft سالباً نحو نهاية القائمة
      const atEnd = Math.abs(el.scrollLeft) >= Math.abs(maxScroll) - 4
      if (atEnd) el.scrollTo({ left: 0, behavior: 'smooth' })
      else el.scrollBy({ left: -step, behavior: 'smooth' })
    }, intervalMs)

    return () => {
      window.clearInterval(timer)
      window.clearTimeout(resumeTimer.current)
      el.removeEventListener('pointerdown', pause)
      el.removeEventListener('touchstart', pause)
      el.removeEventListener('wheel', pause)
    }
  }, [intervalMs])

  return (
    <div
      ref={ref}
      className={`flex overflow-x-auto snap-x snap-mandatory scrollbar-hide ${
        desktopSlider ? '' : 'md:overflow-visible'
      } ${className}`}
    >
      {children}
    </div>
  )
}
