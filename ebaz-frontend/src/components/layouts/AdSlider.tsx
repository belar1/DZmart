import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import api from '../../lib/api'

interface Ad {
  id: number
  title: string
  image_url: string
  link?: string | null
}

const AUTO_PLAY_MS = 5000

export default function AdSlider() {
  const [ads, setAds] = useState<Ad[]>([])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    let mounted = true
    api
      .get<Ad[]>('/ads/')
      .then((res) => {
        if (mounted && Array.isArray(res.data)) setAds(res.data)
      })
      .catch(() => {})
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
  if (!ads.length) return null

  const current = index % ads.length
  const goPrev = () => setIndex((i) => (i - 1 + ads.length) % ads.length)
  const goNext = () => setIndex((i) => (i + 1) % ads.length)

  const renderImage = (ad: Ad, active: boolean) => {
    const img = (
      <img
        src={ad.image_url}
        alt={ad.title || 'إعلان'}
        loading={active ? 'eager' : 'lazy'}
        className="w-full h-full object-cover"
        draggable={false}
      />
    )
    if (!ad.link) return img
    if (ad.link.startsWith('/')) {
      return (
        <Link to={ad.link} className="block w-full h-full">
          {img}
        </Link>
      )
    }
    return (
      <a href={ad.link} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
        {img}
      </a>
    )
  }

  return (
    <div className="bg-white border-b border-gray-100">
      <div className="container mx-auto px-4 pt-4">
        <div
          className="relative overflow-hidden rounded-2xl shadow-sm group h-36 sm:h-52 md:h-64 lg:h-72"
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
              {renderImage(ad, i === current)}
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
      </div>
    </div>
  )
}
