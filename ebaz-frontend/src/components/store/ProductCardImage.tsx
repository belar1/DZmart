import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * صورة بطاقة المنتج — عند التحويم يظهران سهمان شفافان على الجانبين
 * لتمرير صور المنتج (نمط Ozon) — بلا تكبير، البديل المباشر لتأثير الزوم.
 * الأسهم تمنع انتشار النقر إلى رابط البطاقة.
 */
export default function ProductCardImage({
  urls,
  alt,
  className = '',
}: {
  urls: (string | null | undefined)[]
  alt: string
  className?: string
}) {
  const { t } = useTranslation()
  const imgs = (urls.filter(Boolean) as string[])
  const [i, setI] = useState(0)
  const multi = imgs.length > 1
  const idx = Math.min(i, imgs.length - 1)

  const step = (e: React.MouseEvent, d: number) => {
    e.preventDefault()
    e.stopPropagation()
    setI(v => (v + d + imgs.length) % imgs.length)
  }

  return (
    <div className={`relative w-full h-full ${className}`}>
      <img
        src={imgs[idx] || imgs[0]}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover"
      />
      {multi && (
        <>
          <button
            onClick={e => step(e, -1)}
            aria-label={t('vendorNav.prevImage')}
            className="absolute right-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-black/25 backdrop-blur-sm text-white items-center justify-center hidden group-hover:flex opacity-60 group-hover:opacity-100 hover:!opacity-100 hover:bg-black/45 transition-all cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
          <button
            onClick={e => step(e, 1)}
            aria-label={t('vendorNav.nextImage')}
            className="absolute left-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-black/25 backdrop-blur-sm text-white items-center justify-center hidden group-hover:flex opacity-60 group-hover:opacity-100 hover:!opacity-100 hover:bg-black/45 transition-all cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 hidden group-hover:block text-[10px] font-bold text-white bg-black/30 backdrop-blur-sm rounded-full px-2 py-0.5" dir="ltr">
            {idx + 1}/{imgs.length}
          </span>
        </>
      )}
    </div>
  )
}
