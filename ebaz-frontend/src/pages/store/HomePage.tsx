import { Link } from 'react-router-dom'
import { ShoppingCart, Store, ChevronLeft, Star, Truck, ShieldCheck, Headphones, ArrowRight } from 'lucide-react'
import { useCart } from '../../store/cartStore'

const CATEGORIES = [
  { name: 'إلكترونيات', icon: '📱', color: 'from-blue-500 to-indigo-600' },
  { name: 'أزياء', icon: '👗', color: 'from-pink-500 to-rose-600' },
  { name: 'منزل وديكور', icon: '🛋️', color: 'from-amber-500 to-orange-600' },
  { name: 'صحة وجمال', icon: '💄', color: 'from-purple-500 to-violet-600' },
  { name: 'رياضة', icon: '⚽', color: 'from-green-500 to-emerald-600' },
  { name: 'ألعاب أطفال', icon: '🧸', color: 'from-yellow-500 to-amber-600' },
]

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

  return (
    <div className="bg-gray-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-blue-600 to-indigo-700 text-white pt-16 pb-24">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1600&q=60')] bg-cover bg-center opacity-10"></div>
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gray-50" style={{ clipPath: 'ellipse(55% 100% at 50% 100%)' }}></div>
        
        <div className="container mx-auto px-4 relative z-10 flex flex-col md:flex-row items-center gap-12">
          <div className="flex-1 space-y-6 text-center md:text-right">
            <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur px-4 py-2 rounded-full text-sm font-medium">
              🇩🇿 المنصة الجزائرية رقم 1 للتجارة الإلكترونية
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold leading-tight tracking-tight">
              تسوق ذكي <br />
              <span className="text-yellow-300">ادفع عند الاستلام</span>
            </h1>
            <p className="text-blue-100 text-lg max-w-lg mx-auto md:mx-0">
              آلاف المنتجات من بائعين محلية موثوقين، بأسعار مناسبة ورحلة تسوق آمنة 100%.
            </p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
              <Link to="/products" className="bg-white text-primary hover:bg-yellow-300 hover:text-gray-900 px-8 py-4 rounded-full font-bold text-lg shadow-xl transition-all hover:-translate-y-1 flex items-center gap-2">
                تسوق الآن <ArrowRight size={20} />
              </Link>
              <Link to="/vendor/register" className="border-2 border-white/50 hover:border-white text-white px-8 py-4 rounded-full font-bold text-lg transition-all hover:-translate-y-1 flex items-center gap-2">
                <Store size={20} /> افتح متجرك
              </Link>
            </div>
            <div className="flex items-center justify-center md:justify-start gap-8 pt-4">
              <div className="text-center"><div className="text-3xl font-extrabold text-yellow-300">+500</div><div className="text-sm text-blue-200">بائع موثوق</div></div>
              <div className="w-px h-12 bg-white/20"></div>
              <div className="text-center"><div className="text-3xl font-extrabold text-yellow-300">+10k</div><div className="text-sm text-blue-200">منتج متنوع</div></div>
              <div className="w-px h-12 bg-white/20"></div>
              <div className="text-center"><div className="text-3xl font-extrabold text-yellow-300">48</div><div className="text-sm text-blue-200">ولاية تُغطى</div></div>
            </div>
          </div>
          <div className="flex-1 flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 bg-yellow-300/20 blur-3xl rounded-full scale-150"></div>
              <img
                src="https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=600&q=80"
                alt="Shopping"
                className="relative z-10 rounded-3xl shadow-2xl border-4 border-white/30 w-full max-w-sm object-cover h-96"
              />
              {/* Floating card */}
              <div className="absolute -bottom-4 -right-4 bg-white text-gray-800 rounded-2xl shadow-xl p-4 flex items-center gap-3 z-20">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">✅</div>
                <div><div className="font-bold text-sm">دفع آمن</div><div className="text-xs text-gray-500">عند الاستلام فقط</div></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Bar */}
      <section className="bg-white border-b border-gray-100 py-6">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { icon: Truck, title: 'توصيل سريع', desc: 'لجميع ولايات الجزائر' },
              { icon: ShieldCheck, title: 'دفع آمن', desc: 'ادفع عند الاستلام' },
              { icon: Star, title: 'بائعون موثوقون', desc: 'تم التحقق منهم' },
              { icon: Headphones, title: 'دعم 24/7', desc: 'نحن هنا لمساعدتك' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                  <Icon size={20} className="text-primary" />
                </div>
                <div><div className="font-semibold text-sm text-gray-800">{title}</div><div className="text-xs text-gray-500">{desc}</div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-14 bg-white">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-extrabold text-gray-900">تسوق حسب القسم</h2>
              <p className="text-gray-500 mt-1 text-sm">اختر القسم الذي يناسبك</p>
            </div>
            <Link to="/products" className="text-primary font-medium flex items-center gap-1 text-sm hover:underline">
              عرض الكل <ChevronLeft size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
            {CATEGORIES.map((cat) => (
              <Link key={cat.name} to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="flex flex-col items-center justify-center p-5 rounded-2xl bg-gradient-to-br hover:scale-105 transition-transform cursor-pointer gap-3 text-white shadow-md"
                style={{ background: `linear-gradient(135deg, var(--tw-gradient-from), var(--tw-gradient-to))` }}>
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${cat.color} flex items-center justify-center text-3xl shadow-lg`}>
                  {cat.icon}
                </div>
                <span className="font-bold text-sm text-gray-800 dark:text-gray-200">{cat.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Shops */}
      <section className="py-14 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-extrabold text-gray-900">🏘️ استكشف المتاجر</h2>
              <p className="text-gray-500 mt-1 text-sm">بائعون محليون موثوقون</p>
            </div>
            <Link to="/shops" className="text-primary font-medium flex items-center gap-1 text-sm hover:underline">
              عرض جميع المتاجر <ChevronLeft size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {[
              { id: 1, name: 'متجر التقنية', desc: 'أفضل الأجهزة الإلكترونية بضمان حقيقي', items: 120 },
              { id: 2, name: 'عالم الرياضة', desc: 'كل ما تحتاجه للنشاط والحيوية', items: 85 },
              { id: 3, name: 'الجمال العصري', desc: 'ماركات عالمية للعناية والجمال', items: 210 },
            ].map(shop => (
              <Link key={shop.id} to={`/shops/${shop.id}`} className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 hover:shadow-md transition">
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-primary"><Store size={24} /></div>
                  <div>
                    <h3 className="font-bold text-gray-900">{shop.name}</h3>
                    <div className="text-xs text-gray-400">{shop.items} منتج</div>
                  </div>
                </div>
                <p className="text-xs text-gray-500 line-clamp-1">{shop.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Products Grid */}
      <section className="py-14 bg-gray-50">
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
                    <button
                      onClick={() => addItem({ id: product.id, name: product.name, price: product.price, quantity: 1, image: product.image, vendor_name: product.vendor, supplier_id: product.supplier_id })}
                      className="p-2 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition shadow-sm"
                      title="أضف للسلة">
                      <ShoppingCart size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="py-16 bg-gradient-to-r from-primary to-indigo-600">
        <div className="container mx-auto px-4 text-center text-white">
          <h2 className="text-3xl md:text-4xl font-extrabold mb-4">هل أنت بائع؟ انضم إلينا اليوم!</h2>
          <p className="text-blue-100 text-lg mb-8 max-w-xl mx-auto">
            ابدأ رحلتك التجارية مجاناً. أضف منتجاتك وتواصل مع آلاف العملاء عبر الجزائر.
          </p>
          <Link to="/vendor/register" className="inline-flex items-center gap-2 bg-white text-primary hover:bg-yellow-300 hover:text-gray-900 px-10 py-4 rounded-full font-extrabold text-lg shadow-2xl transition-all hover:-translate-y-1">
            <Store size={22} /> سجّل كبائع مجاناً
          </Link>
        </div>
      </section>
    </div>
  )
}
