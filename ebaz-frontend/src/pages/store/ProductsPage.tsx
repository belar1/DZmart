import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ShoppingCart, Search, Store, SlidersHorizontal, X, ChevronDown, Check, Package } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import ProductCardImage from '../../components/store/ProductCardImage'
import api from '../../lib/api'
import { useTranslation } from 'react-i18next'
import { categoryLabel } from '../../lib/categories'

// عرض بائع متاح كما يرجعه ProductListSerializer
interface SupplierOffer {
  supplier_id: number
  shop_id?: number | null
  supplier_name: string
  price: string
  stock: number
  stock_status: string
}

// شكل المنتج القادم من /api/products/ — مرتب من الأرخص بائعاً
interface StoreProduct {
  id: number
  slug: string
  name: string
  short_description: string
  category_name: string | null
  primary_image: { image_url: string } | null
  images_preview?: { image_url: string }[]
  min_price: string | null
  suppliers_available: SupplierOffer[]
}

const SORT_OPTIONS = [
  { value: 'newest', key: 'products.sortNewest' },
  { value: 'price_asc', key: 'products.sortPriceAsc' },
  { value: 'price_desc', key: 'products.sortPriceDesc' },
]

export default function ProductsPage() {
  const [searchParams] = useSearchParams()
  const ALL = '__all__'   // قيمة ثابتة — لا تتأثر بالترجمة
  const { t } = useTranslation()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || ALL)
  const [sortBy, setSortBy] = useState('newest')
  const [priceRange, setPriceRange] = useState([0, 100000])
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  // الأقسام من لوحة الإدارة — 'الكل' ثابتة في الأعلى
  const [categories, setCategories] = useState<string[]>([ALL])
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const { addItem } = useCart()
  const navigate = useNavigate()

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || ALL);
  }, [searchParams]);

  useEffect(() => {
    api.get('/categories/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (Array.isArray(list)) {
          setCategories([ALL, ...list.map((c: { name: string }) => c.name)])
        }
      })
      .catch(() => {})
  }, [])

  // المنتجات الحقيقية من الخادم
  useEffect(() => {
    api.get('/products/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (Array.isArray(list)) setProducts(list)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const priceOf = (p: StoreProduct) => Number(p.min_price ?? NaN)

  let filtered = products
    .filter(p => p.min_price !== null) // متوفر لدى بائع واحد على الأقل
    .filter(p => selectedCategory === ALL || p.category_name === selectedCategory)
    .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()) || (p.category_name || '').includes(search))
    .filter(p => { const pr = priceOf(p); return !isNaN(pr) && pr >= priceRange[0] && pr <= priceRange[1] })

  if (sortBy === 'price_asc') filtered = [...filtered].sort((a, b) => priceOf(a) - priceOf(b))
  if (sortBy === 'price_desc') filtered = [...filtered].sort((a, b) => priceOf(b) - priceOf(a))

  // عناصر التصفية المشتركة بين الشريط الجانبي (حاسوب) واللوحة السفلية (هاتف)
  const filterControls = (
    <>
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">{t('products.categories')}</h4>
        <div className="space-y-1">
          {categories.map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)}
              className={`w-full text-right px-3 py-2 rounded-lg text-sm transition ${selectedCategory === cat ? 'bg-primary text-white font-semibold' : 'text-gray-600 hover:bg-gray-50'}`}>
              {cat === ALL ? t('products.all') : categoryLabel(cat, t)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">{t('products.priceRange')}</h4>
        <div className="text-xs text-gray-500 mb-2 flex justify-between">
          <span>{priceRange[0].toLocaleString('fr-DZ')} {t('common.dz')}</span>
          <span>{priceRange[1].toLocaleString('fr-DZ')} {t('common.dz')}</span>
        </div>
        <input type="range" min={0} max={100000} step={500} value={priceRange[1]}
          onChange={e => setPriceRange([priceRange[0], +e.target.value])}
          className="w-full accent-primary" />
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-6">
        <div className="container mx-auto px-4">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-4">{t('products.title')}</h1>
          {/* Search bar */}
            <div className="relative max-w-xl">
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t('common.searchPlaceholder')}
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
            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><SlidersHorizontal size={18} /> {t('products.filter')}</h3>
            {filterControls}
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1">
          {/* Sort & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6 bg-white p-3 md:p-4 rounded-xl border border-gray-100 shadow-sm">
            <span className="text-sm text-gray-500 shrink-0">{filtered.length} {t('products.count')}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setFiltersOpen(true)} className="md:hidden relative flex items-center gap-1.5 text-sm font-medium text-gray-700 bg-gray-100 active:bg-gray-200 px-4 py-2 rounded-full transition">
                <SlidersHorizontal size={15} /> {t('products.filter')}
                {selectedCategory !== ALL && <span className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-primary rounded-full" title={selectedCategory} />}
              </button>
              <div className="relative">
                <button type="button" onClick={() => setSortOpen(!sortOpen)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-gray-700 transition ${sortOpen ? 'bg-gray-200' : 'bg-gray-100 hover:bg-gray-200'}`}>
                  <span className="text-gray-500 hidden md:inline">{t('products.sortLabel')}</span>
                  {t(SORT_OPTIONS.find(o => o.value === sortBy)?.key || '')}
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
                          {t(opt.key)}
                          {sortBy === opt.value && <Check size={15} className="text-primary" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {Array(8).fill(0).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-pulse">
                  <div className="aspect-square bg-gray-100" />
                  <div className="p-3 sm:p-4 space-y-2">
                    <div className="h-3 bg-gray-100 rounded w-1/2" />
                    <div className="h-3 bg-gray-100 rounded w-full" />
                    <div className="h-5 bg-gray-100 rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-24 text-gray-400">
              <Search size={48} className="mx-auto mb-4 opacity-30" />
              <p className="text-xl font-medium">{t('products.noResults')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filtered.map(product => {
                const offer = product.suppliers_available[0]
                const price = priceOf(product)
                return (
                <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 group flex flex-col">
                  <Link to={`/products/${product.slug}`} className="relative overflow-hidden aspect-square block bg-gray-50">
                    {(product.primary_image?.image_url || (product.images_preview?.length ?? 0) > 0) ? (
                      <ProductCardImage
                        urls={[product.primary_image?.image_url, ...(product.images_preview || []).map(i => i.image_url)]}
                        alt={product.name}
                      />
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
                    <Link to={`/shops/${offer?.shop_id ?? offer?.supplier_id}`} className="text-xs text-gray-400 mb-1 flex items-center gap-1 hover:text-primary transition min-w-0">
                      <Store size={11} className="shrink-0" /> <span className="truncate">{offer?.supplier_name || '—'}</span>
                    </Link>
                    <Link to={`/products/${product.slug}`}>
                      <h3 className="font-bold text-gray-800 text-sm line-clamp-2 leading-tight mb-2 hover:text-primary transition">{product.name}</h3>
                    </Link>
                    {product.short_description && (
                      <p className="hidden sm:block text-xs text-gray-400 line-clamp-1 mb-2">{product.short_description}</p>
                    )}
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
                          onClick={() => offer && addItem({ id: product.id, name: product.name, price, quantity: 1, image: product.primary_image?.image_url, vendor_name: offer.supplier_name, supplier_id: offer.supplier_id })}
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
                <SlidersHorizontal size={18} /> {t('products.filterBtn')}
              </h3>
              <button onClick={() => setFiltersOpen(false)} aria-label={t('components.close')}
                className="p-2 hover:bg-gray-100 rounded-xl transition">
                <X size={20} />
              </button>
            </div>
            <div className="p-5">{filterControls}</div>
            <div className="sticky bottom-0 bg-white p-4 border-t border-gray-100">
              <button onClick={() => setFiltersOpen(false)}
                className="w-full bg-primary text-white py-3 rounded-xl font-bold text-sm transition active:scale-[0.98]">
                {t('products.results', { n: filtered.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}