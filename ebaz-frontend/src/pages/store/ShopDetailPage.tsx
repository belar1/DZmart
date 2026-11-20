import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Store, ShoppingCart, Package, Plus, Check, Share2, Link2, MessageCircle, Facebook, Send } from 'lucide-react'
import api from '../../lib/api'
import { useCart } from '../../store/cartStore'
import { useAuth } from '../../store/authStore'
import { useTranslation } from 'react-i18next'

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
  cover_image_url?: string | null
  is_enabled: boolean
  followers_count?: number
  is_following?: boolean
  approved?: boolean
}

export default function ShopDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const [shop, setShop] = useState<ShopInfo | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [products, setProducts] = useState<ShopProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [following, setFollowing] = useState(false)
  const [followers, setFollowers] = useState(0)
  const [followLoading, setFollowLoading] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const { addItem } = useCart()
  const { isLoggedIn } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    setShop(null)
    setProducts([])
    setNotFound(false)
    setLoading(true)
    api.get(`/shops/${id}/`)
      .then(res => {
        setShop(res.data)
        setFollowing(!!res.data.is_following)
        setFollowers(res.data.followers_count ?? 0)
        return api.get('/products/', { params: { shop: id } })
      })
      .then(res => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (Array.isArray(list)) setProducts(list)
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))
  }, [id])

  // متابعة البائع — الضيف يوجَّه لتسجيل الدخول، والمسجل يتبدل بنقرة واحدة
  const toggleFollow = () => {
    if (!isLoggedIn()) {
      // return-path: بعد الدخول يعود إلى هذه الصفحة ليُكمل المتابعة
      navigate('/login', { state: { from: window.location.pathname } })
      return
    }
    setFollowLoading(true)
    api.post(`/shops/${id}/follow/`)
      .then(res => {
        setFollowing(!!res.data.following)
        setFollowers(res.data.followers_count ?? 0)
      })
      .catch(() => {})
      .finally(() => setFollowLoading(false))
  }

  // نسخ رابط المتجر — خيار المشاركة الأول
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* المتصفح منع النسخ */ }
  }

  const shareUrl = encodeURIComponent(window.location.href)
  const shareText = encodeURIComponent(t('shopDetail.shareText', { name: shop?.public_name ?? '' }))

  if (notFound) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <Store size={64} className="mx-auto mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-gray-600 mb-2">{t('shopDetail.notFoundTitle')}</h2>
        <Link to="/shops" className="text-primary hover:underline">{t('shopDetail.backToShops')}</Link>
      </div>
    </div>
  )

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-full h-64 max-w-md animate-pulse bg-white rounded-2xl border border-gray-100" />
    </div>
  )

  const priceOf = (p: ShopProduct) => Number(p.min_price ?? NaN)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* الغلاف — من الحافة إلى الحافة، ملتصق بالهيدر مباشرة */}
      <div className="relative h-40 md:h-56 w-full overflow-hidden">
        {shop?.cover_image_url ? (
          <img src={shop.cover_image_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-l from-blue-900 via-slate-800 to-blue-950" />
        )}
      </div>

      <div className="container mx-auto px-4">
        {/* صف الهوية — الدائرة أول عنصر = يمين في RTL ويسار تلقائياً في واجهة فرنسية مستقبلاً */}
        <div className="px-3 md:px-6 -mt-11 md:-mt-14 relative flex flex-col sm:flex-row items-start sm:items-end gap-4">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-white ring-4 ring-white shadow-lg overflow-hidden shrink-0 flex items-center justify-center">
              {shop?.logo_url ? (
                <img src={shop.logo_url} alt={shop.public_name} className="w-full h-full object-cover" />
              ) : (
                <Store size={44} className="text-gray-300" />
              )}
            </div>
            <div className="flex-1 min-w-0 sm:pb-1">
              <h1 className="text-2xl font-extrabold text-gray-900">
                <span className="inline-flex items-center bg-white border border-gray-200 shadow-sm rounded-full px-4 py-1 text-xl">
                  {shop?.public_name}
                </span>
              </h1>
              {(shop?.short_description || shop?.description) && (
                <p className="text-gray-500 text-sm mt-1 line-clamp-1">{shop.short_description || shop.description}</p>
              )}
              <div className="flex items-center gap-3 mt-1.5 text-sm text-gray-500">
                <span className="font-bold text-gray-800">{followers.toLocaleString('fr-DZ')} {t('home.followers')}</span>
                <span className="text-gray-300">·</span>
                <span>{t('shopDetail.productsAvailable', { n: products.length })}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 sm:pb-2">
              {/* مشاركة — قائمة كاملة: نسخ + واتساب + فيسبوك + تلغرام */}
              <div className="relative">
                <button
                  onClick={() => setShareOpen(!shareOpen)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-gray-200 bg-white text-gray-700 text-sm font-bold hover:border-primary hover:text-primary transition"
                >
                  <Share2 size={16} /> {t('shopDetail.share')}
                </button>
                {shareOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShareOpen(false)} />
                    <div className="absolute top-full mt-2 end-0 z-50 w-44 bg-white rounded-xl shadow-xl border border-gray-100 py-1">
                      <button
                        onClick={copyLink}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                      >
                        {copied ? <Check size={16} className="text-emerald-600" /> : <Link2 size={16} />}
                        {copied ? t('shopDetail.copied') : t('shopDetail.copyLink')}
                      </button>
                      <a
                        href={`https://wa.me/?text=${shareText}%20${shareUrl}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                      >
                        <MessageCircle size={16} className="text-emerald-600" /> {t('shopDetail.whatsapp')}
                      </a>
                      <a
                        href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                      >
                        <Facebook size={16} className="text-blue-600" /> {t('shopDetail.facebook')}
                      </a>
                      <a
                        href={`https://t.me/share/url?url=${shareUrl}&text=${shareText}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                      >
                        <Send size={16} className="text-sky-500" /> {t('shopDetail.telegram')}
                      </a>
                    </div>
                  </>
                )}
              </div>
              <button
                onClick={toggleFollow}
                disabled={followLoading}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-bold transition shadow-sm ${
                  following
                    ? 'bg-white border border-gray-300 text-gray-700 hover:border-gray-400'
                    : 'bg-primary hover:bg-primary/90 text-white'
                }`}
              >
                {following ? <><Check size={16} /> {t('shopDetail.followedBtn')}</> : <><Plus size={16} /> {t('shopDetail.followBtn')}</>}
              </button>
            </div>
          </div>
      </div>

      <div className="container mx-auto px-4 py-8 pt-4">
        {/* منتجات المتجر */}
        <h2 className="text-xl font-extrabold text-gray-900 mb-4">{t('shopDetail.productsTitle')}</h2>
        {products.length === 0 ? (
          <div className="text-center py-20 text-gray-400 bg-white rounded-2xl border border-gray-100">
            <Package size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg">{t('shopDetail.emptyProducts')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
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
                      <div className="absolute top-2 right-2 bg-orange-500 text-white text-[10px] px-2 py-1 rounded-md font-bold">{t('detail.lowStock')}</div>
                    )}
                  </Link>
                  <div className="p-3 sm:p-4 flex flex-col flex-1">
                    <Link to={`/products/${product.slug}`}>
                      <h3 className="font-bold text-gray-800 text-sm line-clamp-2 leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                    </Link>
                    <div className="mt-auto pt-2.5 border-t border-gray-100 sm:border-t-0 sm:pt-0 sm:flex sm:items-center sm:justify-between sm:gap-2">
                      <span className="block text-base sm:text-lg font-extrabold text-primary whitespace-nowrap">{price.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                      <div className="flex items-center gap-1.5 mt-2 sm:mt-0">
                        <button
                          onClick={() => navigate(`/products/${product.slug}#order-form`)}
                          className="flex-1 sm:flex-none px-3 py-2 bg-primary hover:bg-primary/90 text-white rounded-full text-xs font-bold transition shadow-sm whitespace-nowrap disabled:opacity-40"
                          disabled={!offer}>
                          {t('card.order')}
                        </button>
                        <button
                          onClick={() => {
                            if (!offer) return
                            addItem({ id: product.id, name: product.name, price, quantity: 1, image: product.primary_image?.image_url, vendor_name: offer.supplier_name, supplier_id: offer.supplier_id })
                          }}
                          className="shrink-0 p-2 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition disabled:opacity-40"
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
