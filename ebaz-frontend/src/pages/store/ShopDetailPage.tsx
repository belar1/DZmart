import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Store, ShoppingCart, Package, ChevronRight } from 'lucide-react'
import api from '../../lib/api'
import { useCart } from '../../store/cartStore'

interface SupplierOffer {
  supplier_id: number
  supplier_name: string
  shop_id?: number | null
  price: string
  stock: number
  stock_status: string
}

interface ShopProduct {
  slug: string
  id: number
  name: string
  short_description: string
  category_name: string | null
  primary_image: { image_url: string } | null
  min_price: string | null
  suppliers_available: SupplierOffer[]
}

interface ShopInfo {
  id: number
  name: string
  public_name: string
  description: string
  short_description: string
  logo_url: string | null
  is_enabled: boolean
}

export default function ShopDetailPage() {
  const { id } = useParams()
  const [shop, setShop] = useState<ShopInfo | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [products, setProducts] = useState<ShopProduct[]>([])
  const [loading, setLoading] = useState(true)
  const { addItem } = useCart()
  const navigate = useNavigate()

  useEffect(() => {
    setShop(null)
    setProducts([])
    setNotFound(false)
    setLoading(true)
    api.get(`/shops/${id}/`)
      .then(res => {
        setShop(res.data)
        return api.get('/products/', { params: { shop: id } })
      })
      .then(res => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (Array.isArray(list)) setProducts(list)
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))
  }, [id])

  if (notFound) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
      <div className="text-center">
        <Store size={64} className="mx-auto mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-gray-600 mb-2">المتجر غير موجود</h2>
        <Link to="/shops" className="text-primary hover:underline">العودة إلى المتاجر</Link>
      </div>
    </div>
  )

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
      <div className="w-full h-64 max-w-md animate-pulse bg-white rounded-2xl border border-gray-100" />
    </div>
  )

  const priceOf = (p: ShopProduct) => Number(p.min_price ?? NaN)

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="container mx-auto px-4 py-8">
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link to="/" className="hover:text-primary">الرئيسية</Link>
          <ChevronRight size={14} className="rotate-180" />
          <Link to="/shops" className="hover:text-primary">المتاجر</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span className="text-gray-800 font-medium">{shop?.public_name}</span>
        </nav>

        {/* ترويسة المتجر */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-8 flex flex-col md:flex-row items-center gap-8">
          <div className="w-28 h-28 rounded-3xl bg-primary/5 border border-primary/10 flex items-center justify-center overflow-hidden shrink-0">
            {shop?.logo_url ? (
              <img src={shop.logo_url} alt={shop.public_name} className="w-full h-full object-cover" />
            ) : (
              <Store size={52} className="text-primary/40" />
            )}
          </div>
          <div className="flex-1 text-center md:text-right">
            <h1 className="text-2xl font-extrabold text-gray-900">{shop?.public_name}</h1>
            {(shop?.short_description || shop?.description) && (
              <p className="text-gray-500 text-sm mt-2 line-clamp-2">{shop.short_description || shop.description}</p>
            )}
            <div className="flex items-center justify-center md:justify-start gap-4 mt-3 text-sm">
              <span className="inline-flex items-center gap-1.5 text-green-600 font-semibold">
                <span className="w-2 h-2 rounded-full bg-green-500" /> متجر مفعّل
              </span>
              <span className="text-gray-400">{products.length} منتج متوفر</span>
            </div>
          </div>
        </div>

        {/* منتجات المتجر */}
        <h2 className="text-xl font-extrabold text-gray-900 mb-4">منتجات المتجر</h2>
        {products.length === 0 ? (
          <div className="text-center py-20 text-gray-400 bg-white rounded-2xl border border-gray-100">
            <Package size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg">لا توجد منتجات متوفرة في هذا المتجر حالياً</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map(product => {
              const offer = product.suppliers_available[0]
              const price = priceOf(product)
              return (
                <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 group flex flex-col">
                  <Link to={`/products/${product.slug}`} className="relative overflow-hidden aspect-square block bg-gray-50">
                    {product.primary_image?.image_url ? (
                      <img src={product.primary_image.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <Package size={44} />
                      </div>
                    )}
                    {offer?.stock_status === 'low' && (
                      <div className="absolute top-2 right-2 bg-orange-500 text-white text-[10px] px-2 py-1 rounded-md font-bold">مخزون محدود</div>
                    )}
                  </Link>
                  <div className="p-4 flex flex-col flex-1">
                    <Link to={`/products/${product.slug}`}>
                      <h3 className="font-bold text-gray-800 text-sm line-clamp-2 leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                    </Link>
                    <div className="flex items-center justify-between mt-auto">
                      <span className="text-base font-extrabold text-primary">{price.toLocaleString('fr-DZ')} دج</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => navigate(`/products/${product.slug}#order-form`)}
                          className="px-3 py-2 bg-primary hover:bg-primary/90 text-white rounded-full text-xs font-bold transition shadow-sm whitespace-nowrap disabled:opacity-40"
                          disabled={!offer}>
                          اطلب الآن
                        </button>
                        <button
                          onClick={() => {
                            if (!offer) return
                            addItem({ id: product.id, name: product.name, price, quantity: 1, image: product.primary_image?.image_url, vendor_name: offer.supplier_name, supplier_id: offer.supplier_id })
                          }}
                          className="p-2 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition disabled:opacity-40"
                          disabled={!offer}>
                          <ShoppingCart size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      }
    </div>
    </div>
  )
}
