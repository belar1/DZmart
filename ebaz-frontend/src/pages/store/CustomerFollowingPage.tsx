import { useState, useEffect } from 'react'
import { Heart, Store, Loader2, Users, ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import api from '../../lib/api'

interface FollowedShop {
  id: number
  public_name: string
  logo_url: string | null
  cover_image_url: string | null
  followers_count: number
}

export default function CustomerFollowingPage() {
  const { t } = useTranslation()
  const [shops, setShops] = useState<FollowedShop[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/customer/follows/')
      .then(res => setShops(Array.isArray(res.data) ? res.data : []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
          <Heart className="text-primary" /> {t('profile.following')}
        </h1>
        <p className="text-muted-foreground mt-1">{t('following.sub')}</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-gray-400"><Loader2 className="animate-spin" size={32} /></div>
      ) : shops.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <Heart size={48} className="mx-auto mb-3 text-gray-300" />
          <p className="text-lg text-gray-600 font-bold mb-1">{t('following.emptyTitle')}</p>
          <p className="text-sm text-gray-400 mb-4">{t('following.emptySub')}</p>
          <Link to="/shops" className="text-primary hover:underline text-sm font-bold">{t('following.browseShops')}</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shops.map(s => (
            <Link
              key={s.id} to={`/shops/${s.id}`}
              className="group bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-lg transition-all"
            >
              <div className="h-20 bg-gradient-to-l from-blue-900 via-slate-800 to-blue-950 overflow-hidden">
                {s.cover_image_url && (
                  <img src={s.cover_image_url} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="px-4 pb-4 -mt-6 flex items-end gap-3">
                <div className="w-14 h-14 rounded-full bg-white ring-2 ring-white shadow overflow-hidden shrink-0 flex items-center justify-center">
                  {s.logo_url
                    ? <img src={s.logo_url} alt="" className="w-full h-full object-cover" />
                    : <Store size={22} className="text-gray-300" />}
                </div>
                <div className="min-w-0 flex-1 pb-0.5">
                  <h3 className="font-extrabold text-gray-900 text-sm truncate group-hover:text-primary transition">
                    {s.public_name}
                  </h3>
                  <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                    <Users size={11} /> {s.followers_count} {t('home.followers')}
                  </p>
                </div>
                <ChevronLeft size={16} className="text-gray-300 shrink-0 group-hover:text-primary transition" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
