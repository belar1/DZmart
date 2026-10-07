import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ShoppingCart, Store, Truck, ShieldCheck, Package, ChevronRight, Check, Minus, Plus, MapPin, User, FileText, CheckCircle } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import { ALGERIA_CITIES } from '../../lib/algeria_cities'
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

  // نموذج الطلب المباشر — منفصل تماماً عن مسار السلة
  const [step, setStep] = useState<'view' | 'success'>('view')
  const [placing, setPlacing] = useState(false)
  const [phoneError, setPhoneError] = useState('')
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [orderForm, setOrderForm] = useState({
    first_name: '', last_name: '', phone: '',
    wilaya: '', city: '', delivery_type: 'home', address: '', notes: '',
  })

  useEffect(() => {
    setProduct(null)
    setNotFound(false)
    setSelectedImage(0)
    setQty(1)
    setStep('view')
    api.get(`/products/${id}/`)
      .then(res => setProduct(res.data))
      .catch(() => setNotFound(true))
  }, [id])

  // تسعير التوصيل — حسب الولاية فقط (الشركات تجلب التعريفة للولاية)
  useEffect(() => {
    if (!product || !orderForm.wilaya) {
      setDeliveryFee(null)
      return
    }
    const offerNow = product.suppliers_available[0]
    if (!offerNow) return
    let cancelled = false
    setQuoting(true)
    api.get('/delivery/shipping-cost/', {
      params: { wilaya: orderForm.wilaya, delivery_type: orderForm.delivery_type, supplier_id: offerNow.supplier_id },
    })
      .then(res => {
        const offers = Array.isArray(res.data) ? res.data : []
        const priced = offers.find((o: { cost?: number | null }) => o.cost !== null && o.cost !== undefined && Number(o.cost) > 0)
        if (!cancelled) setDeliveryFee(priced ? Number(priced.cost) : 0)
      })
      .catch(() => { if (!cancelled) setDeliveryFee(0) })
      .finally(() => { if (!cancelled) setQuoting(false) })
    return () => { cancelled = true }
  }, [product, orderForm.wilaya, orderForm.delivery_type])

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
  const productTotal = price * qty

  const handleAddToCart = () => {
    if (!offer) return
    addItem({ id: product.id, name: product.name, price, quantity: qty, image: gallery[0], vendor_name: offer.supplier_name, supplier_id: offer.supplier_id })
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    // صيغة شركات التوصيل: 10 أرقام محلية تبدأ بـ 05/06/07
    if (!/^0[5-7]\d{8}$/.test(orderForm.phone)) {
      setPhoneError('رقم غير صحيح — أدخل 10 أرقام تبدأ بـ 05 أو 06 أو 07')
      return
    }
    if (!offer) return
    setPhoneError('')
    setPlacing(true)
    try {
      await api.post('/orders/', {
        shipping_address: orderForm.delivery_type === 'desk' ? `استلام من مكتب — ${orderForm.city}` : orderForm.address,
        shipping_city: orderForm.city,
        shipping_wilaya: orderForm.wilaya,
        shipping_phone: orderForm.phone,
        delivery_type: orderForm.delivery_type,
        customer_notes: orderForm.notes,
        lines: [{ product_id: product.id, supplier_id: offer.supplier_id, quantity: qty }],
      })
      setStep('success')
      window.scrollTo(0, 0)
    } catch (err) {
      console.error('Order failed:', err)
      const d = (err as { response?: { data?: unknown } })?.response?.data
      let msg = ''
      if (typeof d === 'string') msg = d
      else if (d && typeof d === 'object') {
        msg = Object.entries(d as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('، ') : v}`)
          .join(' | ')
      }
      alert('تعذر إرسال الطلب' + (msg ? ':\n' + msg : ' — حاول مرة أخرى'))
    } finally {
      setPlacing(false)
    }
  }

  if (step === 'success') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" dir="rtl">
        <div className="bg-white rounded-3xl shadow-xl p-10 max-w-md w-full text-center">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle size={52} className="text-green-500" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 mb-3">تم إرسال طلبك! 🎉</h1>
          <p className="text-gray-500 text-lg mb-2">شكراً لطلب {product.name}</p>
          <p className="text-gray-400 text-sm mb-8">
            الكمية: {qty} — الدفع عند الاستلام
          </p>
          <div className="bg-gray-50 rounded-2xl p-4 mb-8 text-sm text-gray-600">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle size={16} className="text-primary" />
              <span>سنتصل بك على: <strong>{orderForm.phone}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={16} className="text-primary" />
              <span>{orderForm.wilaya} — {orderForm.city}</span>
            </div>
          </div>
          <div className="flex gap-3">
            <Link to="/" className="flex-1 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:border-primary hover:text-primary transition text-center">
              الرئيسية
            </Link>
            <Link to="/products" className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition text-center">
              مواصلة التسوق
            </Link>
          </div>
        </div>
      </div>
    )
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          {/* Images — يمين */}
          <div>
            <div className="sticky top-24">
              <div className="aspect-square max-w-[400px] mx-auto rounded-2xl overflow-hidden bg-gray-100 mb-4 border border-gray-200 flex items-center justify-center">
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

              {/* Trust badges */}
              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  { icon: Truck, text: 'توصيل لكل الجزائر' },
                  { icon: ShieldCheck, text: 'دفع عند الاستلام' },
                  { icon: Package, text: 'إرجاع مجاني' },
                ].map(({ icon: Icon, text }) => (
                  <div key={text} className="flex flex-col items-center text-center p-3 bg-white rounded-xl border border-gray-100">
                    <Icon size={22} className="text-primary mb-2" />
                    <span className="text-xs text-gray-600 font-medium">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Info + نموذج الطلب المباشر — يسار */}
          <div>
            {product.category && (
              <div className="text-xs text-primary font-semibold bg-primary/10 inline-block px-3 py-1 rounded-full mb-3">{product.category.name}</div>
            )}
            <h1 className="text-3xl font-extrabold text-gray-900 mb-3 leading-tight">{product.name}</h1>

            {/* التوفر والبائع */}
            {offer ? (
              <>
                <div className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full mb-3 ${offer.stock_status === 'low' ? 'bg-orange-50 text-orange-600' : 'bg-green-50 text-green-600'}`}>
                  <span className={`w-2 h-2 rounded-full ${offer.stock_status === 'low' ? 'bg-orange-500' : 'bg-green-500'}`} />
                  {offer.stock_status === 'low' ? `مخزون محدود — ${offer.stock} قطع` : 'متوفر'}
                </div>
                <div className="flex items-center gap-2 mb-4">
                  <Store size={16} className="text-gray-400" />
                  <span className="text-sm text-gray-600">البائع: <span className="font-semibold text-gray-800">{offer.supplier_name}</span></span>
                </div>
              </>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full mb-4 bg-red-50 text-red-500">
                غير متوفر حالياً
              </div>
            )}

            <div className="text-4xl font-extrabold text-primary mb-5">
              {offer ? `${price.toLocaleString('ar-DZ')} دج` : '—'}
            </div>

            {/* خصائص المنتج */}
            {product.attributes && Object.keys(product.attributes).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-5">
                {Object.entries(product.attributes).map(([k, v]) => (
                  <span key={k} className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-700">
                    <span className="text-gray-400">{k}:</span> <span className="font-semibold">{v as string}</span>
                  </span>
                ))}
              </div>
            )}

            {/* ═══ نموذج الطلب المباشر ═══ */}
            <form id="order-form" onSubmit={handleOrder}
              className="bg-white rounded-2xl border-2 border-primary/20 p-6 space-y-4 shadow-sm">
              <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                <User size={20} className="text-primary" /> اطلب الآن — الدفع عند الاستلام
              </h2>

              {/* الكمية — داخل الإطار */}
              <div className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-xl px-4 py-3">
                <span className="text-sm font-semibold text-gray-700">الكمية:</span>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl p-1 bg-white">
                  <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                    <Minus size={16} />
                  </button>
                  <span className="w-10 text-center font-bold text-lg">{qty}</span>
                  <button type="button" onClick={() => setQty(qty + 1)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">الاسم</label>
                  <input required value={orderForm.first_name} onChange={e => setOrderForm({ ...orderForm, first_name: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm" placeholder="الاسم الأول" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">اللقب</label>
                  <input required value={orderForm.last_name} onChange={e => setOrderForm({ ...orderForm, last_name: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm" placeholder="اللقب" />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">رقم الهاتف</label>
                <input required type="tel" inputMode="numeric" value={orderForm.phone}
                  onChange={e => setOrderForm({ ...orderForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  className={`w-full border rounded-xl px-4 py-3 outline-none focus:ring-2 transition text-sm ${phoneError ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-gray-200 focus:border-primary focus:ring-primary/20'}`}
                  placeholder="0662123456" />
                {phoneError ? (
                  <p className="text-xs text-red-600 mt-1">{phoneError}</p>
                ) : (
                  <p className="text-xs text-gray-400 mt-1">10 أرقام تبدأ بـ 0 — بدون +213</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">الولاية</label>
                  <select required value={orderForm.wilaya} onChange={e => setOrderForm({ ...orderForm, wilaya: e.target.value, city: '' })}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm bg-white">
                    <option value="">اختر الولاية</option>
                    {Object.keys(ALGERIA_CITIES).map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">المدينة / البلدية</label>
                  <select required value={orderForm.city} onChange={e => setOrderForm({ ...orderForm, city: e.target.value })} disabled={!orderForm.wilaya}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm bg-white disabled:bg-gray-50 disabled:text-gray-400">
                    <option value="">اختر البلدية</option>
                    {orderForm.wilaya && ALGERIA_CITIES[orderForm.wilaya]?.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">نوع التوصيل</label>
                <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-1 bg-gray-50">
                  <label className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold cursor-pointer transition ${orderForm.delivery_type === 'home' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}>
                    <input type="radio" name="delivery_type" value="home" className="hidden" checked={orderForm.delivery_type === 'home'} onChange={(e) => setOrderForm({ ...orderForm, delivery_type: e.target.value })} />
                    <Truck size={18} /> للمنزل
                  </label>
                  <label className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold cursor-pointer transition ${orderForm.delivery_type === 'desk' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}>
                    <input type="radio" name="delivery_type" value="desk" className="hidden" checked={orderForm.delivery_type === 'desk'} onChange={(e) => setOrderForm({ ...orderForm, delivery_type: e.target.value })} />
                    <MapPin size={18} /> مكتب
                  </label>
                </div>
              </div>

              {orderForm.delivery_type === 'home' && (
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">العنوان التفصيلي</label>
                  <textarea required rows={2} value={orderForm.address} onChange={e => setOrderForm({ ...orderForm, address: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm resize-none" placeholder="رقم الشارع، الحي، المبنى..." />
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">ملاحظات (اختياري)</label>
                <textarea rows={2} value={orderForm.notes} onChange={e => setOrderForm({ ...orderForm, notes: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm resize-none" placeholder="أي ملاحظات خاصة بطلبك..." />
              </div>

              {/* ملخص مصغر */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm border border-gray-100">
                <div className="flex justify-between">
                  <span className="text-gray-500">{product.name} × {qty}</span>
                  <span className="font-semibold text-gray-800">{productTotal.toLocaleString('ar-DZ')} دج</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">التوصيل ({orderForm.delivery_type === 'desk' ? 'للمكتب' : 'للمنزل'})</span>
                  {quoting ? (
                    <span className="text-gray-400">جارٍ الحساب…</span>
                  ) : !orderForm.wilaya ? (
                    <span className="text-gray-400">اختر الولاية</span>
                  ) : deliveryFee !== null && deliveryFee > 0 ? (
                    <span className="font-semibold text-gray-800">{deliveryFee.toLocaleString('ar-DZ')} دج</span>
                  ) : (
                    <span className="text-green-600 font-semibold">مجاني</span>
                  )}
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2">
                  <span className="font-bold text-gray-900">الإجمالي</span>
                  <span className="font-extrabold text-xl text-primary">
                    {(productTotal + (deliveryFee ?? 0)).toLocaleString('ar-DZ')} دج
                  </span>
                </div>
              </div>

              <button type="submit" disabled={placing || !offer}
                className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-2xl text-lg font-bold shadow-lg transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2">
                {placing ? (
                  <div className="flex items-center gap-2"><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> جاري الإرسال...</div>
                ) : (
                  <><CheckCircle size={22} /> تأكيد الطلب</>
                )}
              </button>

              <button type="button" onClick={handleAddToCart} disabled={!offer}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border-2 border-gray-200 text-gray-700 font-bold hover:border-primary hover:text-primary transition disabled:opacity-50">
                {addedToCart ? <><Check size={20} /> تمت الإضافة للسلة!</> : <><ShoppingCart size={20} /> أو أضف إلى السلة</>}
              </button>
            </form>
          </div>
        </div>

        {/* Description */}
        <div className="mt-8 bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <FileText size={20} className="text-primary" /> وصف المنتج
          </h2>
          <p className="text-gray-600 leading-relaxed whitespace-pre-line">
            {product.description || product.short_description || 'لا يوجد وصف لهذا المنتج بعد.'}
          </p>
        </div>
      </div>
    </div>
  )
}
