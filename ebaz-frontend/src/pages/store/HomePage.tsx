import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Store, ChevronLeft, Heart, Sparkles } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import ProductCardImage from '../../components/store/ProductCardImage'
import api from '../../lib/api'
import MobileAutoSlider from '../../components/ui/MobileAutoSlider'
import AdHeroCarousel from '../../components/ads/AdHeroCarousel'
import { type AdData } from '../../components/ads/AdBanners'
import { useAuth } from '../../store/authStore'
import { useTranslation } from 'react-i18next'
import { categoryLabel } from '../../lib/categories'

// بائعو العميل المتبعون + منتجاتهم الجديدة (آخر 14 يوماً) — للمسجلين فقط
interface FollowedShop { id: number; public_name: string; logo_url: string | null; followers_count: number }
interface FeedProduct { id: number; slug: string; name: string; image: string | null; price: number; shop_name: string; supplier_id: number }

interface CategoryItem {
  id: number
  name: string
  image_url?: string | null
}

// أحدث المنتجات الحقيقية من قاعدة البيانات (بدل بيانات وهمية)
interface FeaturedProduct {
  id: number
  slug: string
  name: string
  image?: string
  images_preview?: (string | null)[]
  vendor?: string
  category?: string
  price: number
  supplier_id?: number
}

export default function HomePage() {
  const { addItem } = useCart()
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()
  const { t } = useTranslation()
  const [feed, setFeed] = useState<{ shops: FollowedShop[]; new_products: FeedProduct[] } | null>(null)
  const [categories, setCategories] = useState<CategoryItem[]>([])
  // إعلانات الإدارة — سلايدر أفقي واحد داخل بطاقة الـHero
  const [ads, setAds] = useState<AdData[]>([])

  // تغذية المتابعة — للمسجلين فقط (الزائر لا يرى العمودين إطلاقاً)
  useEffect(() => {
    if (!isLoggedIn()) return
    api.get('/customer/following-feed/')
      .then(res => setFeed(res.data))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    api.get('/ads/')
      .then(res => {
        const list: AdData[] = (res.data || []).filter((a: AdData & { is_active?: boolean }) =>
          a.image_url || a.headline)
        setAds(list)
      })
      .catch(() => {})
  }, [])
  const [featured, setFeatured] = useState<FeaturedProduct[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)

  useEffect(() => {
    let mounted = true
    api
      .get('/categories/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (mounted && Array.isArray(list)) setCategories(list)
      })
      .catch(() => {})
    api
      .get('/products/', { params: { ordering: '-created_on' } })
      .then((res) => {
        const list = (Array.isArray(res.data) ? res.data : res.data?.results) || []
        const mapped = list.slice(0, 8).map((p: any) => ({
          id: p.id,
          slug: p.slug || String(p.id),
          name: p.name,
          image: p.primary_image?.image_url,
          images_preview: (p.images_preview || []).map((i: any) => i.image_url),
          vendor: p.suppliers_available?.[0]?.supplier_name,
          supplier_id: p.suppliers_available?.[0]?.supplier_id,
          category: p.category_name,
          price: Number(p.min_price || 0),
        }))
        if (mounted) setFeatured(mapped)
      })
      .catch(() => {})
      .finally(() => { if (mounted) setLoadingProducts(false) })
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div className="bg-gray-50">
      {/* Hero — سلايدر الإعلانات وحده (نمط Ozon) */}
      <section className="container mx-auto px-4 mt-4 md:mt-6">
        {ads.length > 0 && <AdHeroCarousel ads={ads} />}
      </section>

      {/* بائعون تتابعهم — للمسجلين فقط، ويظهر إن وُجدت متابعات */}
      {feed && feed.shops.length > 0 && (
        <section className="container mx-auto px-4 pt-6">
          <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 flex items-center gap-2.5 mb-5">
            <span className="w-1.5 h-7 rounded-full bg-gradient-to-b from-primary to-[#FFB25A]" />
            <Heart size={22} className="text-primary" /> {t('home.followedTitle')}
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {feed.shops.map(s => (
              <Link key={s.id} to={`/shops/${s.id}`} className="shrink-0 w-36 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all p-3 text-center group">
                <div className="w-16 h-16 mx-auto rounded-full overflow-hidden bg-gray-50 ring-2 ring-white shadow flex items-center justify-center mb-2">
                  {s.logo_url ? <img src={s.logo_url} alt={s.public_name} className="w-full h-full object-cover" /> : <Store size={26} className="text-gray-300" />}
                </div>
                <h3 className="text-sm font-bold text-gray-800 truncate group-hover:text-primary transition">{s.public_name}</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">{s.followers_count} {t('home.followers')}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* جديد بائعيك المفضلين — منتجات آخر 14 يوماً من متاجر المتابعة */}
      {feed && feed.new_products.length > 0 && (
        <section className="container mx-auto px-4 pt-8">
          <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 flex items-center gap-2.5 mb-6">
            <span className="w-1.5 h-7 rounded-full bg-gradient-to-b from-blue-600 to-blue-400" />
            <Sparkles size={22} className="text-primary" /> {t('home.newFromFollowedTitle')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {feed.new_products.map(product => (
              <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-gray-100 group flex flex-col">
                <Link to={`/products/${product.slug}`} className="relative overflow-hidden aspect-square block">
                  <ProductCardImage urls={[product.image]} alt={product.name} />
                  <div className="absolute top-2 left-2 bg-primary text-white text-[10px] px-2 py-1 rounded-lg font-bold">{t('common.new')}</div>
                </Link>
                <div className="p-3 sm:p-4 flex flex-col flex-1">
                  <Link to={`/shops/${product.supplier_id}`} className="text-xs text-gray-400 mb-1 flex items-center gap-1 hover:text-primary transition min-w-0">
                    <Store size={11} className="shrink-0" /> <span className="truncate">{product.shop_name}</span>
                  </Link>
                  <Link to={`/products/${product.slug}`}>
                    <h3 className="font-bold text-gray-800 line-clamp-2 text-sm leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                  </Link>
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 mt-auto">
                    <span className="text-lg font-extrabold text-gray-900 text-center sm:text-right">{product.price.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => navigate(`/products/${product.slug}#order-form`)}
                        aria-label={t('home.orderAria', { name: product.name })}
                        className="flex-1 px-2 py-2 bg-primary hover:bg-primary/90 text-white rounded-full text-xs font-bold transition hover:shadow-md active:scale-95 cursor-pointer"
                      >
                        {t('card.order')}
                      </button>
                      <button
                        onClick={() => addItem({ id: product.id, name: product.name, price: product.price, quantity: 1, image: product.image || '', vendor_name: product.shop_name, supplier_id: product.supplier_id })}
                        aria-label={t('home.addCartAria', { name: product.name })}
                        className="p-2.5 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition hover:shadow-md active:scale-90 cursor-pointer w-10 h-10 flex items-center justify-center shrink-0"
                        title={t('common.addToCart')}>
                        <ShoppingCart size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Categories — من لوحة الإدارة، سلايدر تلقائي على جميع المقاسات */}
      {categories.length > 0 && (
        <section className="pt-8 md:pt-12 pb-5 md:pb-8 bg-white overflow-hidden">
          <div className="container mx-auto px-4">
            <div className="flex items-center justify-between mb-6 md:mb-8">
              <div>
                <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 flex items-center gap-2.5">
                  <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-blue-600 to-blue-400" />
                  {t('home.shopByCategory')}</h2>
                <p className="text-gray-500 mt-1 text-xs md:text-sm">{t('home.shopByCategorySub')}</p>
              </div>
              <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:text-[#FFB25A] transition-colors">
                {t('common.viewAll')} <ChevronLeft size={16} />
              </Link>
            </div>
            <MobileAutoSlider desktopSlider intervalMs={2400} className="gap-3 md:gap-4 -mx-4 px-4 md:mx-0 md:px-0 pb-1">
              {categories.map((cat) => (
                <Link key={cat.id} to={`/products?category=${encodeURIComponent(cat.name)}`}
                  className="snap-start shrink-0 w-[30%] sm:w-[22%] md:w-[calc((100%-5rem)/6)] group flex flex-col items-center justify-center p-3 md:p-5 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-lg hover:shadow-primary/10 hover:-translate-y-1 hover:border-primary/30 transition-all duration-300 cursor-pointer gap-2 md:gap-3">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-primary/10 group-hover:bg-primary/15 flex items-center justify-center overflow-hidden shrink-0 transition-all duration-300 group-hover:scale-110">
                    {cat.image_url ? (
                      <img src={cat.image_url} alt={categoryLabel(cat.name, t)} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" loading="lazy" decoding="async" />
                    ) : (
                      <span className="text-primary font-extrabold text-lg group-hover:scale-110 transition-transform duration-300">{categoryLabel(cat.name, t).charAt(0)}</span>
                    )}
                  </div>
                  <span className="font-bold text-xs md:text-sm text-gray-800 text-center leading-tight group-hover:text-primary transition-colors">{categoryLabel(cat.name, t)}</span>
                </Link>
              ))}
            </MobileAutoSlider>
          </div>
        </section>
      )}

      {/* Featured Shops — حُذف القسم؛ المتاجر متاحة عبر رابط "المتاجر" في الهيدر وصفحة /shops */}

      {/* Products Grid */}
      <section className="pt-6 md:pt-8 pb-12 md:py-14 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2.5">
              <span className="w-1.5 h-7 rounded-full bg-gradient-to-b from-blue-600 to-blue-400" />
              {t('home.latestTitle')}</h2>
              <p className="text-gray-500 mt-1 text-sm">{t('home.latestSub')}</p>
            </div>
            <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:text-[#FFB25A] transition-colors">
              {t('common.viewAll')} <ChevronLeft size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {loadingProducts && featured.length === 0
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl overflow-hidden border border-gray-100 animate-pulse motion-reduce:animate-none">
                    <div className="aspect-square bg-gray-200/70" />
                    <div className="p-4 space-y-2">
                      <div className="h-3 bg-gray-200/70 rounded w-1/2" />
                      <div className="h-3.5 bg-gray-200/70 rounded w-full" />
                      <div className="h-5 bg-gray-200/70 rounded w-2/3 mt-3" />
                    </div>
                  </div>
                ))
              : featured.map((product) => (
              <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-gray-100 group flex flex-col">
                <Link to={`/products/${product.slug}`} className="relative overflow-hidden aspect-square block">
                  <ProductCardImage
                    urls={[product.image, ...(product.images_preview || [])]}
                    alt={product.name}
                  />
                  {product.category && (
                    <div className="absolute top-2 left-2 bg-white/90 backdrop-blur text-[11px] px-2 py-1 rounded-lg text-gray-700 font-semibold ring-1 ring-black/5">{categoryLabel(product.category, t)}</div>
                  )}
                </Link>
                <div className="p-3 sm:p-4 flex flex-col flex-1">
                  <Link to={`/shops/${product.supplier_id}`} className="text-xs text-gray-400 mb-1 flex items-center gap-1 hover:text-primary transition min-w-0">
                    <Store size={11} /> {product.vendor || t('home.defaultVendor')}
                  </Link>
                  <Link to={`/products/${product.slug}`}>
                    <h3 className="font-bold text-gray-800 line-clamp-2 text-sm leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                  </Link>
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 mt-auto">
                    <span className="text-lg font-extrabold text-gray-900 text-center sm:text-right">{product.price.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => navigate(`/products/${product.slug}#order-form`)}
                        aria-label={t('home.orderAria', { name: product.name })}
                        className="flex-1 px-2 py-2 bg-primary hover:bg-primary/90 text-white rounded-full text-xs font-bold transition hover:shadow-md hover:shadow-primary/25 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
                      >
                        {t('card.order')}
                      </button>
                      <button
                        onClick={() => addItem({ id: product.id, name: product.name, price: product.price, quantity: 1, image: product.image || '', vendor_name: product.vendor || t('home.defaultVendor'), supplier_id: product.supplier_id ?? 0 })}
                        aria-label={t('home.addCartAria', { name: product.name })}
                        className="p-2.5 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition hover:shadow-md hover:shadow-primary/25 active:scale-90 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none w-10 h-10 flex items-center justify-center shrink-0"
                        title={t('common.addToCart')}>
                        <ShoppingCart size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  )
}