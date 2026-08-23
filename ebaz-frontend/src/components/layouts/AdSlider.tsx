import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Megaphone } from 'lucide-react'
import api from '../../lib/api'

interface Ad {
  id: number
  title: string
  image_url: string
  link?: string | null
  caption?: string | null
}

const AUTO_PLAY_MS = 5000
const CACHE_KEY = 'ebaz_ads_cache_v1'

function readCache(): Ad[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function AdSlider() {
  // نعرض الإعلانات فوراً من الكاش المحلي إن وُجدت — لا وميض انتظار
  const [ads, setAds] = useState<Ad[]>(readCache)
  const [loading, setLoading] = useState(() => readCache().length === 0)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [broken, setBroken] = useState<Record<number, boolean>>({})

  useEffect(() => {
    let mounted = true
    api
      .get<Ad[]>('/ads/')
      .then((res) => {
        if (!mounted || !Array.isArray(res.data)) return
        setAds(res.data)
        try {
          if (res.data.length) localStorage.setItem(CACHE_KEY, JSON.stringify(res.data))
          else localStorage.removeItem(CACHE_KEY)
        } catch {
          /* تجاهل امتلاء التخزين */
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (ads.length <= 1 || paused) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % ads.length), AUTO_PLAY_MS)
    return () => clearInterval(timer)
  }, [ads.length, paused])

  // لا يوجد أي إعلان نشط → يختفي السلايدر وتظهر الواجهة بشكل عادي
  if (!ads.length) {
    // أثناء التحميل الأول: هيكل مؤقت بنفس الحجم بدل قفزة المحتوى المفاجئة
    if (loading) {
      return (
        <div className="relative overflow-hidden rounded-2xl bg-white/10 animate-pulse h-28 sm:h-40 md:h-48 lg:h-56" aria-hidden="true" />
      )
    }
    return null
  }

  const current = index % ads.length
  const goPrev = () => setIndex((i) => (i - 1 + ads.length) % ads.length)
  const goNext = () => setIndex((i) => (i + 1) % ads.length)

  const renderSlideContent = (ad: Ad, active: boolean) => {
    if (broken[ad.id]) {
      // بديل أنيق إذا تعذر تحميل الصورة — لا نُظهر إطاراً أبيض فارغاً
      return (
        <div className="w-full h-full bg-gradient-to-br from-primary via-blue-600 to-indigo-700 flex items-center justify-center gap-3 text-white">
          <Megaphone size={28} className="shrink-0" />
          <span className="font-bold text-lg">{ad.title || 'إعلان'}</span>
        </div>
      )
    }
    return (
      <img
        src={ad.image_url}
        alt={ad.title || 'إعلان'}
        loading={active ? 'eager' : 'lazy'}
        onError={() => setBroken((b) => ({ ...b, [ad.id]: true }))}
        className="w-full h-full object-cover"
        draggable={false}
      />
    )
  }

  const renderSlide = (ad: Ad, active: boolean) => {
    if (!ad.link) return renderSlideContent(ad, active)
    if (ad.link.startsWith('/')) {
      return (
        <Link to={ad.link} className="block w-full h-full">
          {renderSlideContent(ad, active)}
        </Link>
      )
    }
    return (
      <a href={ad.link} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
        {renderSlideContent(ad, active)}
      </a>
    )
  }

  return (
    <div
      className="relative overflow-hidden rounded-2xl shadow-lg group h-28 sm:h-40 md:h-48 lg:h-56"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
        {/* الشرائح — تظهر بالتتالي (Crossfade) */}
        {ads.map((ad, i) => (
          <div
            key={ad.id}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
              i === current ? 'opacity-100 z-10' : 'opacity-0 z-0'
            }`}
          >
            {renderSlide(ad, i === current)}
            {/* شارة نصية ترويجية اختيارية فوق الصورة */}
            {i === current && ad.caption && (
              <span className="absolute top-4 right-4 z-20 max-w-[80%] bg-black/50 backdrop-blur text-white px-4 py-2 rounded-full text-sm md:text-base font-bold shadow-lg">
                {ad.caption}
              </span>
            )}
          </div>
        ))}

        {/* أزرار التنقل */}
        {ads.length > 1 && (
          <>
            <button
              onClick={goNext}
              aria-label="الإعلان التالي"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/30 text-white opacity-0 group-hover:opacity-100 hover:bg-black/50 transition"
            >
              <ChevronRight size={22} />
            </button>
            <button
              onClick={goPrev}
              aria-label="الإعلان السابق"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/30 text-white opacity-0 group-hover:opacity-100 hover:bg-black/50 transition"
            >
              <ChevronLeft size={22} />
            </button>

            {/* مؤشرات الشرائح */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
              {ads.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  aria-label={`الشريحة ${i + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === current ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
    </div>
  )
}
