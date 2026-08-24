import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ShoppingCart, Search, Star, Store, SlidersHorizontal, X, ChevronDown, Check } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import api from '../../lib/api'

const ALL_PRODUCTS = [
  { id: 1, name: 'سماعة بلوتوث Pro Max', price: 4500, category: 'إلكترونيات', rating: 4.8, reviews: 128, vendor: 'متجر التقنية', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80', supplier_id: 1 },
  { id: 2, name: 'حذاء رياضي النخبة', price: 3200, category: 'أزياء', rating: 4.5, reviews: 95, vendor: 'عالم الرياضة', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80', supplier_id: 2 },
  { id: 3, name: 'نظارات شمسية فاخرة', price: 1800, category: 'إكسسوارات', rating: 4.6, reviews: 62, vendor: 'الجمال العصري', stock: 'low', image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400&q=80', supplier_id: 3 },
  { id: 4, name: 'ساعة ذكية Pro', price: 6800, category: 'إلكترونيات', rating: 4.9, reviews: 210, vendor: 'متجر التقنية', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80', supplier_id: 1 },
  { id: 5, name: 'حقيبة جلد أصلي', price: 5500, category: 'حقائب', rating: 4.7, reviews: 77, vendor: 'الجمال العصري', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400&q=80', supplier_id: 3 },
  { id: 6, name: 'عطر فرنسي فاخر', price: 3900, category: 'صحة وجمال', rating: 4.4, reviews: 156, vendor: 'عطور الجزائر', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1541643600914-78b084683702?w=400&q=80', supplier_id: 4 },
  { id: 7, name: 'كاميرا ديجيتال 4K', price: 18000, category: 'إلكترونيات', rating: 4.7, reviews: 43, vendor: 'متجر التقنية', stock: 'low', image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400&q=80', supplier_id: 1 },
  { id: 8, name: 'قميص رجالي كلاسيك', price: 1200, category: 'أزياء', rating: 4.3, reviews: 88, vendor: 'مدا الجزائر', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&q=80', supplier_id: 5 },
  { id: 9, name: 'مكيف هواء 1.5 طن', price: 65000, category: 'منزل وديكور', rating: 4.2, reviews: 34, vendor: 'إلكترو الجزائر', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400&q=80', supplier_id: 6 },
  { id: 10, name: 'دراجة هوائية رياضية', price: 12000, category: 'رياضة', rating: 4.6, reviews: 52, vendor: 'عالم الرياضة', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?w=400&q=80', supplier_id: 2 },
  { id: 11, name: 'طقم أدوات مطبخ', price: 2800, category: 'منزل وديكور', rating: 4.5, reviews: 119, vendor: 'بيت الجزائر', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&q=80', supplier_id: 7 },
  { id: 12, name: 'لعبة تعليمية للأطفال', price: 1500, category: 'ألعاب', rating: 4.8, reviews: 203, vendor: 'عالم الطفولة', stock: 'in_stock', image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80', supplier_id: 8 },
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'price_asc', label: 'الأرخص أولاً' },
  { value: 'price_desc', label: 'الأغلى أولاً' },
  { value: 'rating', label: 'الأعلى تقييماً' },
]

export default function ProductsPage() {
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'الكل')
  const [sortBy, setSortBy] = useState('newest')
  const [priceRange, setPriceRange] = useState([0, 100000])
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  // الأقسام من لوحة الإدارة — 'الكل' ثابتة في الأعلى
  const [categories, setCategories] = useState<string[]>(['الكل'])
  const { addItem } = useCart()

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'الكل');
  }, [searchParams]);

  useEffect(() => {
    api.get('/categories/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (Array.isArray(list)) {
          setCategories(['الكل', ...list.map((c: { name: string }) => c.name)])
        }
      })
      .catch(() => {})
  }, [])

  let filtered = ALL_PRODUCTS
    .filter(p => selectedCategory === 'الكل' || p.category === selectedCategory)
    .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase()))
    .filter(p => p.price >= priceRange[0] && p.price <= priceRange[1])

  if (sortBy === 'price_asc') filtered = [...filtered].sort((a, b) => a.price - b.price)
  if (sortBy === 'price_desc') filtered = [...filtered].sort((a, b) => b.price - a.price)
  if (sortBy === 'rating') filtered = [...filtered].sort((a, b) => b.rating - a.rating)

  // عناصر التصفية المشتركة بين الشريط الجانبي (حاسوب) واللوحة السفلية (هاتف)
  const filterControls = (
    <>
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">الأقسام</h4>
        <div className="space-y-1">
          {categories.map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)}
              className={`w-full text-right px-3 py-2 rounded-lg text-sm transition ${selectedCategory === cat ? 'bg-primary text-white font-semibold' : 'text-gray-600 hover:bg-gray-50'}`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">نطاق السعر</h4>
        <div className="text-xs text-gray-500 mb-2 flex justify-between">
          <span>{priceRange[0].toLocaleString()} دج</span>
          <span>{priceRange[1].toLocaleString()} دج</span>
        </div>
        <input type="range" min={0} max={100000} step={500} value={priceRange[1]}
          onChange={e => setPriceRange([priceRange[0], +e.target.value])}
          className="w-full accent-primary" />
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-6">
        <div className="container mx-auto px-4">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-4">جميع المنتجات</h1>
          {/* Search bar */}
            <div className="relative max-w-xl">
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ابحث عن منتج..."
                className="w-full pr-10 pl-10 py-3 bg-gray-100 rounded-xl border-2 border-transparent focus:border-primary focus:bg-white outline-none transition-all"
              />
              <Search className="absolute right-3 top-3.5 text-gray-400" size={20} />
              {search && <button onClick={() => setSearch('')} className="absolute left-3 top-3 text-gray-400 hover:text-gray-600"><X size={20} /></button>}
            </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 flex gap-8">
        {/* Sidebar */}
        <aside className="hidden md:block w-64 shrink-0">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sticky top-24">
            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><SlidersHorizontal size={18} /> التصفية</h3>
            {filterControls}
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1">
          {/* Sort & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6 bg-white p-3 md:p-4 rounded-xl border border-gray-100 shadow-sm">
            <span className="text-sm text-gray-500 shrink-0">{filtered.length} منتج</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setFiltersOpen(true)} className="md:hidden relative flex items-center gap-1.5 text-sm font-medium text-gray-700 bg-gray-100 active:bg-gray-200 px-4 py-2 rounded-full transition">
                <SlidersHorizontal size={15} /> تصفية
                {selectedCategory !== 'الكل' && <span className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-primary rounded-full" title={selectedCategory} />}
              </button>
              <div className="relative">
                <button type="button" onClick={() => setSortOpen(!sortOpen)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-gray-700 transition ${sortOpen ? 'bg-gray-200' : 'bg-gray-100 hover:bg-gray-200'}`}>
                  <span className="text-gray-500 hidden md:inline">ترتيب:</span>
                  {SORT_OPTIONS.find(o => o.value === sortBy)?.label}
                  <ChevronDown size={14} className={`text-gray-400 transition-transform ${sortOpen ? 'rotate-180' : ''}`} />
                </button>
                {sortOpen && (
                  <>
                    {/* طبقة شفافة تغلق القائمة عند النقر خارجها */}
                    <div className="fixed inset-0 z-40" onClick={() => setSortOpen(false)} />
                    <div className="absolute left-0 top-full mt-2 z-50 min-w-[170px] bg-white border border-gray-100 rounded-2xl shadow-xl overflow-hidden py-1">
                      {SORT_OPTIONS.map(opt => (
                        <button key={opt.value} onClick={() => { setSortBy(opt.value); setSortOpen(false) }}
                          className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-right transition ${
                            sortBy === opt.value ? 'bg-primary/5 text-primary font-bold' : 'text-gray-700 hover:bg-gray-50'
                          }`}>
                          {opt.label}
                          {sortBy === opt.value && <Check size={15} className="text-primary" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-24 text-gray-400">
              <Search size={48} className="mx-auto mb-4 opacity-30" />
              <p className="text-xl font-medium">لا توجد منتجات تطابق بحثك أو القسم المحدد</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filtered.map(product => (
                <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 group flex flex-col">
                  <Link to={`/products/${product.id}`} className="relative overflow-hidden aspect-square block">
                    <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                    {product.stock === 'low' && (
                      <div className="absolute top-2 right-2 bg-orange-500 text-white text-[10px] px-2 py-1 rounded-md font-bold">مخزون محدود</div>
                    )}
                  </Link>
                  <div className="p-4 flex flex-col flex-1">
                    <Link to={`/shops/${product.supplier_id}`} className="text-xs text-gray-400 mb-1 flex items-center gap-1 hover:text-primary transition">
                      <Store size={11} /> {product.vendor}
                    </Link>
                    <Link to={`/products/${product.id}`}>
                      <h3 className="font-bold text-gray-800 text-sm line-clamp-2 leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                    </Link>
                    <div className="flex items-center gap-1 mb-3">
                      <Star size={12} className="text-yellow-400 fill-yellow-400" />
                      <span className="text-xs font-medium">{product.rating}</span>
                      <span className="text-xs text-gray-400">({product.reviews})</span>
                    </div>
                    <div className="flex items-center justify-between mt-auto">
                      <span className="text-base font-extrabold text-primary">{product.price.toLocaleString('ar-DZ')} دج</span>
                      <button
                        onClick={() => addItem({ id: product.id, name: product.name, price: product.price, quantity: 1, image: product.image, vendor_name: product.vendor, supplier_id: product.supplier_id })}
                        className="p-2 bg-primary/10 hover:bg-primary hover:text-white text-primary rounded-full transition">
                        <ShoppingCart size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* لوحة التصفية السفلية — للهاتف فقط */}
      {filtersOpen && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setFiltersOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="absolute bottom-0 inset-x-0 bg-white rounded-t-3xl max-h-[80vh] overflow-y-auto shadow-2xl"
            onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white px-5 pt-4 pb-3 border-b border-gray-100 flex items-center justify-between rounded-t-3xl">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <SlidersHorizontal size={18} /> التصفية
              </h3>
              <button onClick={() => setFiltersOpen(false)} aria-label="إغلاق"
                className="p-2 hover:bg-gray-100 rounded-xl transition">
                <X size={20} />
              </button>
            </div>
            <div className="p-5">{filterControls}</div>
            <div className="sticky bottom-0 bg-white p-4 border-t border-gray-100">
              <button onClick={() => setFiltersOpen(false)}
                className="w-full bg-primary text-white py-3 rounded-xl font-bold text-sm transition active:scale-[0.98]">
                عرض النتائج ({filtered.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}