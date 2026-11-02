import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Store, ChevronLeft, Star, Truck, ShieldCheck, Headphones, ArrowRight } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import api from '../../lib/api'
import MobileAutoSlider from '../../components/ui/MobileAutoSlider'
import AdHeroCarousel from '../../components/ads/AdHeroCarousel'
import { type AdData } from '../../components/ads/AdBanners'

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
  vendor?: string
  category?: string
  price: number
  supplier_id?: number
}

export default function HomePage() {
  const { addItem } = useCart()
  const navigate = useNavigate()
  const [categories, setCategories] = useState<CategoryItem[]>([])
  // إعلانات الإدارة — سلايدر أفقي واحد داخل بطاقة الـHero
  const [ads, setAds] = useState<AdData[]>([])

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
      {/* Hero Section — بطاقة تحتوي سلايدر الإعلانات في أعلاها */}
      <section className="container mx-auto px-4 mt-4 md:mt-6">
        <div className="relative overflow-hidden bg-gradient-to-br from-primary via-blue-600 to-indigo-700 text-white rounded-3xl shadow-sm p-4 sm:p-6 md:p-10">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1600&q=60')] bg-cover bg-center opacity-10"></div>
          {/* توهّج زخرفي يمنح عمقاً للبطاقة */}
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-yellow-300/20 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-28 -right-16 w-80 h-80 bg-cyan-300/10 rounded-full blur-3xl"></div>

          <div className="relative z-10 space-y-3 md:space-y-6">

            {/* سلايدر الإعلانات — فوق العنوان مباشرة، شرائح أفقية */}
            {ads.length > 0 && (
              <div className="relative z-10">
                <AdHeroCarousel ads={ads} />
              </div>
            )}

            <div className="text-center max-w-2xl mx-auto space-y-2 md:space-y-4">
              <h1 className="text-xl sm:text-2xl md:text-5xl font-extrabold leading-snug tracking-tight">
                تسوق ذكي، <span className="text-yellow-300">ادفع عند الاستلام</span>
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm md:text-lg">
                آلاف المنتجات من بائعين محليين موثوقين، بأسعار مناسبة ورحلة تسوق آمنة 100%.
              </p>
              <div className="flex items-stretch justify-center gap-2.5 md:gap-3">
                <Link to="/products" className="flex-1 sm:flex-none justify-center bg-white text-primary hover:bg-yellow-300 hover:text-gray-900 px-4 py-2.5 md:px-8 md:py-3.5 rounded-full font-bold text-xs md:text-lg shadow-xl transition-all hover:-translate-y-1 flex items-center gap-2">
                  تسوق الآن <ArrowRight size={16} />
                </Link>
                <Link to="/vendor/register" className="flex-1 sm:flex-none justify-center border-2 border-white/50 hover:border-white text-white px-4 py-2.5 md:px-8 md:py-3.5 rounded-full font-bold text-xs md:text-lg transition-all hover:-translate-y-1 flex items-center gap-2">
                  <Store size={16} /> افتح متجرك
                </Link>
              </div>
            </div>

            {/* شريط المميزات — صفّ واحد مدمج داخل البطاقة */}
            <div className="grid grid-cols-4 gap-1.5 md:gap-3">
              {[
                { icon: Truck, title: 'توصيل سريع', desc: 'لجميع ولايات الجزائر' },
                { icon: ShieldCheck, title: 'دفع آمن', desc: 'ادفع عند الاستلام' },
                { icon: Star, title: 'بائعون موثوقون', desc: 'تم التحقق منهم' },
                { icon: Headphones, title: 'دعم 24/7', desc: 'نحن هنا لمساعدتك' },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-3 bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl md:rounded-2xl px-1 py-2.5 md:px-4 md:py-3.5 transition-colors hover:bg-white/15">
                  <div className="w-7 h-7 md:w-10 md:h-10 rounded-full bg-[#FFB25A]/15 flex items-center justify-center shrink-0">
                    <Icon size={13} className="md:hidden text-[#FFB25A]" />
                    <Icon size={18} className="hidden md:block text-[#FFB25A]" />
                  </div>
                  <div className="text-center md:text-right">
                    <div className="font-bold text-[10px] md:text-sm leading-tight">{title}</div>
                    <div className="hidden md:block text-slate-300 text-xs mt-0.5">{desc}</div>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </section>

      {/* Features Bar — نُقل داخل بطاقة الـ Hero أعلاه */}

      {/* Categories — من لوحة الإدارة، سلايدر تلقائي على جميع المقاسات */}
      {categories.length > 0 && (
        <section className="pt-8 md:pt-12 pb-5 md:pb-8 bg-white overflow-hidden">
          <div className="container mx-auto px-4">
            <div className="flex items-center justify-between mb-6 md:mb-8">
              <div>
                <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 flex items-center gap-2.5">
                  <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-blue-600 to-blue-400" />
                  تسوق حسب القسم</h2>
                <p className="text-gray-500 mt-1 text-xs md:text-sm">اختر القسم الذي يناسبك</p>
              </div>
              <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:text-[#FFB25A] transition-colors">
                عرض الكل <ChevronLeft size={16} />
              </Link>
            </div>
            <MobileAutoSlider desktopSlider intervalMs={2400} className="gap-3 md:gap-4 -mx-4 px-4 md:mx-0 md:px-0 pb-1">
              {categories.map((cat) => (
                <Link key={cat.id} to={`/products?category=${encodeURIComponent(cat.name)}`}
                  className="snap-start shrink-0 w-[30%] sm:w-[22%] md:w-[calc((100%-5rem)/6)] group flex flex-col items-center justify-center p-3 md:p-5 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-lg hover:shadow-primary/10 hover:-translate-y-1 hover:border-primary/30 transition-all duration-300 cursor-pointer gap-2 md:gap-3">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-primary/10 group-hover:bg-primary/15 flex items-center justify-center overflow-hidden shrink-0 transition-all duration-300 group-hover:scale-110">
                    {cat.image_url ? (
                      <img src={cat.image_url} alt={cat.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" loading="lazy" decoding="async" />
                    ) : (
                      <span className="text-primary font-extrabold text-lg group-hover:scale-110 transition-transform duration-300">{cat.name.charAt(0)}</span>
                    )}
                  </div>
                  <span className="font-bold text-xs md:text-sm text-gray-800 text-center leading-tight group-hover:text-primary transition-colors">{cat.name}</span>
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
              منتجات مميزة</h2>
              <p className="text-gray-500 mt-1 text-sm">اختيارات حصرية من أفضل بائعينا</p>
            </div>
            <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:text-[#FFB25A] transition-colors">
              عرض الكل <ChevronLeft size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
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
                  <img src={product.image} alt={product.name} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  {product.category && (
                    <div className="absolute top-2 left-2 bg-white/90 backdrop-blur text-[11px] px-2 py-1 rounded-lg text-gray-700 font-semibold ring-1 ring-black/5">{product.category}</div>
                  )}
                </Link>
                <div className="p-4 flex flex-col flex-1">
                  <Link to={`/shops/${product.supplier_id}`} className="text-xs text-gray-400 mb-1 flex items-center gap-1 hover:text-primary transition">
                    <Store size={11} /> {product.vendor || 'بائع إيباز'}
                  </Link>
                  <Link to={`/products/${product.slug}`}>
                    <h3 className="font-bold text-gray-800 line-clamp-2 text-sm leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                  </Link>
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 mt-auto">
                    <span className="text-lg font-extrabold text-gray-900 text-center sm:text-right">{product.price.toLocaleString('fr-DZ')} دج</span>
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => navigate(`/products/${product.slug}#order-form`)}
                        aria-label={`اطلب ${product.name} الآن`}
                        className="flex-1 px-2 py-2 bg-primary hover:bg-primary/90 text-white rounded-full text-xs font-bold transition hover:shadow-md hover:shadow-primary/25 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
                      >
                        اطلب الآن
                      </button>
                      <button
                        onClick={() => addItem({ id: product.id, name: product.name, price: product.price, quantity: 1, image: product.image || '', vendor_name: product.vendor || 'بائع إيباز', supplier_id: product.supplier_id ?? 0 })}
                        aria-label={`أضف ${product.name} إلى السلة`}
                        className="p-2.5 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition hover:shadow-md hover:shadow-primary/25 active:scale-90 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none w-10 h-10 flex items-center justify-center shrink-0"
                        title="أضف للسلة">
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

      {/* CTA Banner */}
      <section className="py-8 md:py-16 bg-gradient-to-r from-primary to-indigo-600">
        <div className="container mx-auto px-4 text-center text-white">
          <h2 className="text-xl sm:text-2xl md:text-4xl font-extrabold mb-2.5 md:mb-4">هل أنت بائع؟ انضم إلينا اليوم!</h2>
          <p className="text-blue-100 text-sm md:text-lg mb-5 md:mb-8 max-w-xl mx-auto">
            ابدأ رحلتك التجارية مجاناً. أضف منتجاتك وتواصل مع آلاف العملاء عبر الجزائر.
          </p>
          <Link to="/vendor/register" className="inline-flex items-center gap-2 bg-white text-primary hover:bg-yellow-300 hover:text-gray-900 px-6 py-3 md:px-10 md:py-4 rounded-full font-extrabold text-sm md:text-lg shadow-2xl transition-all hover:-translate-y-1">
            <Store size={18} /> سجّل كبائع مجاناً
          </Link>
        </div>
      </section>
    </div>
  )
}