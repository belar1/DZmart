import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Store, MapPin, ChevronLeft } from 'lucide-react'
import api from '../../lib/api'

interface Shop {
  id: number
  name: string
  public_name: string
  description: string
  logo?: string
}

export default function ShopsPage() {
  const [shops, setShops] = useState<Shop[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/shops/').then(res => {
      setShops(res.data.results || res.data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  return (
    <div className="bg-gray-50 min-h-screen py-12">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-4">متاجر إيباز</h1>
          <p className="text-gray-500 max-w-2xl mx-auto">اكتشف أفضل البائعين والماركات الجزائرية في مكان واحد</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            Array(6).fill(0).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl h-64 animate-pulse"></div>
            ))
          ) : shops.map(shop => (
            <Link key={shop.id} to={`/shops/${shop.id}`} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 hover:shadow-xl transition group">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center text-primary">
                  <Store size={32} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 group-hover:text-primary transition">{shop.public_name || shop.name}</h2>
                  <div className="flex items-center gap-1 text-xs text-gray-400 mt-1">
                    <MapPin size={12} /> الجزائر
                  </div>
                </div>
              </div>
              <p className="text-gray-500 text-sm line-clamp-2 mb-6 h-10">{shop.description || 'لا يوجد وصف متاح لهذا المتجر حالياً.'}</p>
              <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                <span className="text-xs font-bold text-primary bg-primary/5 px-3 py-1.5 rounded-full">بائع موثوق</span>
                <span className="text-primary flex items-center gap-1 text-sm font-bold">
                  زيارة المتجر <ChevronLeft size={16} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
