import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { AdSlide, AdCountdownCard, type AdData } from './AdBanners'

/**
 * سلايدر الإعلانات الرئيسي — تشغيل تلقائي + نقاط + أسهم عند التحويم.
 * خفيف بلا مكتبات: مؤشر حالة + انتقال انزلاق.
 */
export default function AdHeroCarousel({ ads }: { ads: AdData[] }) {
  const { t, i18n } = useTranslation()
  const isRtl = i18n.dir() === 'rtl'
  const [index, setIndex] = useState(0)
  const paused = useRef(false)
  const count = ads.length

  // كل إعلان يحدد مدة ظهوره — الافتراضي 5 ثوانٍ
  const intervalMs = Math.max(1, Number(ads[index]?.slide_seconds) || 5) * 1000

  useEffect(() => {
    if (count <= 1) return
    const timer = setInterval(() => {
      if (!paused.current && !document.hidden) setIndex(i => (i + 1) % count)
    }, intervalMs)
    return () => clearInterval(timer)
  }, [count, index, intervalMs])

  if (count === 0) return null

  return (
    <div className="relative overflow-hidden rounded-3xl bg-white border border-gray-100 shadow-sm"
      onMouseEnter={() => { paused.current = true }}
      onMouseLeave={() => { paused.current = false }}>
      {/* الشرائح — أفقياً: كل إعلان بطاقة بيضاء داخل بطاقة الـHero الداكنة */}
      <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(${(isRtl ? 1 : -1) * index * 100}%)` }}>
        {ads.map(ad => (
          <div key={ad.id} className="w-full shrink-0 p-0.5">
            {/* الخلفية: صورة تغطي اللون — ثم المحتوى فوقهما */}
            <div className="relative rounded-2xl overflow-hidden"
              style={{ backgroundColor: ad.bg_color || '#ffffff' }}>
              {ad.bg_image_url && (
                <img src={ad.bg_image_url} alt=""
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none" />
              )}
              <div className="relative">
                {ad.ends_at ? <AdCountdownCard ad={ad} /> : <AdSlide ad={ad} />}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* أسهم — تظهر عند التحويم على الحاسوب */}
      {count > 1 && (
        <>
          <button onClick={() => setIndex(i => (i - 1 + count) % count)} aria-label={t('slider.prev')}
            className="absolute start-2 sm:start-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/30 backdrop-blur-sm text-white flex items-center justify-center opacity-75 hover:opacity-100 hover:bg-black/50 transition-all cursor-pointer">
            <ChevronRight size={17} className={isRtl ? '' : 'rotate-180'} />
          </button>
          <button onClick={() => setIndex(i => (i + 1) % count)} aria-label={t('slider.next')}
            className="absolute end-2 sm:end-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/30 backdrop-blur-sm text-white flex items-center justify-center opacity-75 hover:opacity-100 hover:bg-black/50 transition-all cursor-pointer">
            <ChevronLeft size={17} className={isRtl ? '' : 'rotate-180'} />
          </button>

          {/* نقاط الترقيم */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
            {ads.map((_, i) => (
              <button key={i} onClick={() => setIndex(i)} aria-label={t('slider.slide', { n: i + 1 })}
                className={`h-2 rounded-full transition-all duration-300 ${i === index ? 'w-6 bg-primary' : 'w-2 bg-gray-300 hover:bg-gray-400'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
