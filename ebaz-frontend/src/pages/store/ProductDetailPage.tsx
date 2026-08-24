import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ShoppingCart, Store, Truck, ShieldCheck, Package, ChevronRight, Check, Minus, Plus } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import api from '../../lib/api'

// عرض البائع كما يرجعه ProductDetailSerializer — مرتب من الأرخص
interface SupplierOffer {
  supplier_id: number
  supplier_name: string
  price: string
  stock: number
  stock_status: string
}

interface DetailProduct {
  id: number
  name: string
  sku: string
  description: string
  short_description: string
  category: { id: number; name: string } | null
  attributes: Record<string, string> | null
  images: { image_url: string | null }[]
  min_price: string | null
  suppliers_available: SupplierOffer[]
}

export default function ProductDetailPage() {
  const { id } = useParams()
  const [product, setProduct] = useState<DetailProduct | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [selectedImage, setSelectedImage] = useState(0)
  const [qty, setQty] = useState(1)
  const [addedToCart, setAddedToCart] = useState(false)
  const { addItem } = useCart()

  useEffect(() => {
    setProduct(null)
    setNotFound(false)
    setSelectedImage(0)
    setQty(1)
    api.get(`/products/${id}/`)
      .then(res => setProduct(res.data))
      .catch(() => setNotFound(true))
  }, [id])

  if (notFound) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
      <div className="text-center">
        <Package size={64} className="mx-auto mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-gray-600 mb-2">المنتج غير موجود</h2>
        <Link to="/products" className="text-primary hover:underline">العودة للمنتجات</Link>
      </div>
    </div>
  )

  if (!product) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
      <div className="w-full h-64 max-w-md animate-pulse bg-white rounded-2xl border border-gray-100" />
    </div>
  )

  const gallery = product.images.map(i => i.image_url).filter((u): u is string => !!u)
  // أرخص بائع متاح (يرتبه الخادم تصاعدياً)
  const offer = product.suppliers_available[0]
  const price = offer ? Number(offer.price) : 0

  const handleAddToCart = () => {
    if (!offer) return
    addItem({ id: product.id, name: product.name, price, quantity: qty, image: gallery[0], vendor_name: offer.supplier_name, supplier_id: offer.supplier_id })
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link to="/" className="hover:text-primary">الرئيسية</Link>
          <ChevronRight size={14} className="rotate-180" />
          <Link to="/products" className="hover:text-primary">المنتجات</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span className="text-gray-800 font-medium">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {/* Images */}
          <div>
            <div className="aspect-square rounded-2xl overflow-hidden bg-gray-100 mb-4 border border-gray-200 flex items-center justify-center">
              {gallery.length > 0 ? (
                <img src={gallery[selectedImage]} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <Package size={72} className="text-gray-300" />
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-3">
                {gallery.map((img, i) => (
                  <button key={i} onClick={() => setSelectedImage(i)}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition ${i === selectedImage ? 'border-primary shadow-md' : 'border-gray-200 hover:border-gray-300'}`}>
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div>
            {product.category && (
              <div className="text-xs text-primary font-semibold bg-primary/10 inline-block px-3 py-1 rounded-full mb-3">{product.category.name}</div>
            )}
            <h1 className="text-3xl font-extrabold text-gray-900 mb-3 leading-tight">{product.name}</h1>

            {/* التوفر والبائع */}
            {offer ? (
              <>
                <div className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full mb-4 ${offer.stock_status === 'low' ? 'bg-orange-50 text-orange-600' : 'bg-green-50 text-green-600'}`}>
                  <span className={`w-2 h-2 rounded-full ${offer.stock_status === 'low' ? 'bg-orange-500' : 'bg-green-500'}`} />
                  {offer.stock_status === 'low' ? `مخزون محدود — ${offer.stock} قطع` : 'متوفر'}
                </div>
                <div className="flex items-center gap-2 mb-6">
                  <Store size={16} className="text-gray-400" />
                  <span className="text-sm text-gray-600">البائع: <span className="font-semibold text-gray-800">{offer.supplier_name}</span></span>
                </div>
              </>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full mb-4 bg-red-50 text-red-500">
                غير متوفر حالياً
              </div>
            )}

            <div className="text-4xl font-extrabold text-primary mb-6">
              {offer ? `${price.toLocaleString('ar-DZ')} دج` : '—'}
            </div>

            {/* خصائص المنتج */}
            {product.attributes && Object.keys(product.attributes).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {Object.entries(product.attributes).map(([k, v]) => (
                  <span key={k} className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-700">
                    <span className="text-gray-400">{k}:</span> <span className="font-semibold">{v as string}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Quantity */}
            <div className="flex items-center gap-4 mb-6">
              <span className="text-sm font-semibold text-gray-700">الكمية:</span>
              <div className="flex items-center gap-2 border border-gray-200 rounded-xl p-1">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                  <Minus size={16} />
                </button>
                <span className="w-10 text-center font-bold text-lg">{qty}</span>
                <button onClick={() => setQty(qty + 1)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Add to Cart */}
            <button onClick={handleAddToCart} disabled={!offer}
              className={`w-full flex items-center justify-center gap-3 py-4 rounded-2xl text-lg font-bold shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed ${addedToCart ? 'bg-green-500 text-white' : 'bg-primary hover:bg-primary/90 text-white hover:-translate-y-1'}`}>
              {addedToCart ? <><Check size={22} /> تمت الإضافة!</> : <><ShoppingCart size={22} /> أضف إلى السلة</>}
            </button>

            <Link to="/cart" className="block w-full text-center mt-3 py-3 border-2 border-primary text-primary hover:bg-primary hover:text-white rounded-2xl font-bold transition">
              اشترِ الآن
            </Link>

            {/* Trust badges */}
            <div className="mt-6 grid grid-cols-3 gap-3 pt-6 border-t border-gray-100">
              {[
                { icon: Truck, text: 'توصيل لكل الجزائر' },
                { icon: ShieldCheck, text: 'دفع عند الاستلام' },
                { icon: Package, text: 'إرجاع مجاني' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex flex-col items-center text-center p-3 bg-gray-50 rounded-xl">
                  <Icon size={22} className="text-primary mb-2" />
                  <span className="text-xs text-gray-600 font-medium">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="mt-8 bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
          <h2 className="text-xl font-bold text-gray-900 mb-4">وصف المنتج</h2>
          <p className="text-gray-600 leading-relaxed whitespace-pre-line">
            {product.description || product.short_description || 'لا يوجد وصف لهذا المنتج بعد.'}
          </p>
        </div>
      </div>
    </div>
  )
}
