import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Store, ChevronLeft, Star, Truck, ShieldCheck, Headphones, ArrowRight } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import api from '../../lib/api'
import MobileAutoSlider from '../../components/ui/MobileAutoSlider'
import AdSlider from '../../components/layouts/AdSlider'

interface CategoryItem {
  id: number
  name: string
  image_url?: string | null
}

const FEATURED_PRODUCTS = [
  { id: 1, name: 'سماعة بلوتوث Pro Max', price: 4500, category: 'إلكترونيات', rating: 4.8, reviews: 128, vendor: 'متجر التقنية', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80', supplier_id: 1 },
  { id: 2, name: 'حذاء رياضي النخبة', price: 3200, category: 'أحذية', rating: 4.5, reviews: 95, vendor: 'عالم الرياضة', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80', supplier_id: 2 },
  { id: 3, name: 'نظارات شمسية فاخرة', price: 1800, category: 'إكسسوارات', rating: 4.6, reviews: 62, vendor: 'الجمال العصري', stock: 'low', image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400&q=80', supplier_id: 3 },
  { id: 4, name: 'ساعة ذكية Pro', price: 6800, category: 'إلكترونيات', rating: 4.9, reviews: 210, vendor: 'متجر التقنية', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80', supplier_id: 1 },
  { id: 5, name: 'حقيبة جلد أصلي', price: 5500, category: 'حقائب', rating: 4.7, reviews: 77, vendor: 'الجمال العصري', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400&q=80', supplier_id: 3 },
  { id: 6, name: 'عطر فرنسي فاخر', price: 3900, category: 'جمال', rating: 4.4, reviews: 156, vendor: 'عطور الجزائر', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1541643600914-78b084683702?w=400&q=80', supplier_id: 4 },
  { id: 7, name: 'كاميرا ديجيتال 4K', price: 18000, category: 'إلكترونيات', rating: 4.7, reviews: 43, vendor: 'متجر التقنية', stock: 'low', image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400&q=80', supplier_id: 1 },
  { id: 8, name: 'قميص رجالي كلاسيك', price: 1200, category: 'أزياء', rating: 4.3, reviews: 88, vendor: 'أزياء الجزائر', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&q=80', supplier_id: 5 },
]

export default function HomePage() {
  const { addItem } = useCart()
  const navigate = useNavigate()
  const [categories, setCategories] = useState<CategoryItem[]>([])

  useEffect(() => {
    let mounted = true
    api
      .get('/categories/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (mounted && Array.isArray(list)) setCategories(list)
      })
      .catch(() => {})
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
            {/* سلايدر الإعلانات — مدمج داخل البطاقة */}
            <AdSlider />

            <div className="text-center max-w-2xl mx-auto space-y-2 md:space-y-4">
              <h1 className="text-xl sm:text-2xl md:text-5xl font-extrabold leading-snug tracking-tight">
                تسوق ذكي، <span className="text-yellow-300">ادفع عند الاستلام</span>
              </h1>
              <p className="text-blue-100 text-xs sm:text-sm md:text-lg">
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
                  <div className="w-7 h-7 md:w-10 md:h-10 rounded-full bg-yellow-300/20 flex items-center justify-center shrink-0">
                    <Icon size={13} className="md:hidden text-yellow-300" />
                    <Icon size={18} className="hidden md:block text-yellow-300" />
                  </div>
                  <div className="text-center md:text-right">
                    <div className="font-bold text-[10px] md:text-sm leading-tight">{title}</div>
                    <div className="hidden md:block text-blue-100 text-xs mt-0.5">{desc}</div>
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
                <h2 className="text-xl md:text-2xl font-extrabold text-gray-900">تسوق حسب القسم</h2>
                <p className="text-gray-500 mt-1 text-xs md:text-sm">اختر القسم الذي يناسبك</p>
              </div>
              <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:underline">
                عرض الكل <ChevronLeft size={16} />
              </Link>
            </div>
            <MobileAutoSlider desktopSlider intervalMs={2400} className="gap-3 md:gap-4 -mx-4 px-4 md:mx-0 md:px-0 pb-1">
              {categories.map((cat) => (
                <Link key={cat.id} to={`/products?category=${encodeURIComponent(cat.name)}`}
                  className="snap-start shrink-0 w-[30%] sm:w-[22%] md:w-[calc((100%-5rem)/6)] flex flex-col items-center justify-center p-3 md:p-5 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-md hover:scale-105 transition-all cursor-pointer gap-2 md:gap-3">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-primary/10 flex items-center justify-center overflow-hidden shrink-0">
                    {cat.image_url ? (
                      <img src={cat.image_url} alt={cat.name} className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <span className="text-primary font-extrabold text-lg">{cat.name.charAt(0)}</span>
                    )}
                  </div>
                  <span className="font-bold text-xs md:text-sm text-gray-800 dark:text-gray-200 text-center leading-tight">{cat.name}</span>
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
              <h2 className="text-2xl font-extrabold text-gray-900">🔥 منتجات مميزة</h2>
              <p className="text-gray-500 mt-1 text-sm">اختيارات حصرية من أفضل بائعينا</p>
            </div>
            <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:underline">
              عرض الكل <ChevronLeft size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
            {FEATURED_PRODUCTS.map((product) => (
              <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 group flex flex-col">
                <Link to={`/products/${product.id}`} className="relative overflow-hidden aspect-square block">
                  <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  {product.stock === 'low' && (
                    <div className="absolute top-2 right-2 bg-orange-500 text-white text-[10px] px-2 py-1 rounded-md font-bold">مخزون محدود</div>
                  )}
                  <div className="absolute top-2 left-2 bg-white/90 backdrop-blur text-xs px-2 py-1 rounded-md text-gray-600 font-medium">{product.category}</div>
                </Link>
                <div className="p-4 flex flex-col flex-1">
                  <Link to={`/shops/${product.supplier_id}`} className="text-xs text-gray-400 mb-1 flex items-center gap-1 hover:text-primary transition">
                    <Store size={11} /> {product.vendor}
                  </Link>
                  <Link to={`/products/${product.id}`}>
                    <h3 className="font-bold text-gray-800 line-clamp-2 text-sm leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                  </Link>
                  <div className="flex items-center gap-1 mb-3">
                    <Star size={12} className="text-yellow-400 fill-yellow-400" />
                    <span className="text-xs font-medium text-gray-700">{product.rating}</span>
                    <span className="text-xs text-gray-400">({product.reviews})</span>
                  </div>
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-lg font-extrabold text-primary">{product.price.toLocaleString('ar-DZ')} دج</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => navigate(`/products/${product.id}#order-form`)}
                        className="px-3 py-2 bg-primary hover:bg-primary/90 text-white rounded-full text-xs font-bold transition shadow-sm whitespace-nowrap"
                      >
                        اطلب الآن
                      </button>
                      <button
                        onClick={() => addItem({ id: product.id, name: product.name, price: product.price, quantity: 1, image: product.image, vendor_name: product.vendor, supplier_id: product.supplier_id })}
                        className="p-2 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition shadow-sm"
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