import { useState, useEffect } from 'react'
import { useParams, Link, useLocation } from 'react-router-dom'
import { ShoppingCart, Store, Truck, Package, ChevronRight, Check, Minus, Plus, MapPin, FileText, CheckCircle, User, Phone, StickyNote, BadgeCheck, ShieldCheck, Zap, RotateCcw } from 'lucide-react'
import { categoryLabel } from '../../lib/categories'
import { useCart } from '../../store/cartStore'
import { ALGERIA_CITIES } from '../../lib/algeria_cities'
import { useGeoLabel } from '../../lib/geo'
import { useAbandonTracking } from '../../lib/abandonment'
import { resolveLineTotal, perPiecePrice } from '../../lib/pricing'
import SearchSelect from '../../components/ui/search-select'
import api from '../../lib/api'
import { useTranslation } from 'react-i18next'

// عرض البائع كما يرجعه ProductDetailSerializer — مرتب من الأرخص
interface QuantityTier {
  quantity: number
  price: string
  is_most_popular: boolean
  savings: string
}

interface SupplierOffer {
  supplier_id: number
  supplier_name: string
  price: string
  stock: number
  stock_status: string
  quantity_tiers?: QuantityTier[]
}

interface DetailProduct {
  id: number
  name: string
  sku: string
  description: string
  description_format?: 'text' | 'html'
  short_description: string
  category: { id: number; name: string } | null
  attributes: Record<string, string> | null
  images: { image_url: string | null }[]
  min_price: string | null
  suppliers_available: SupplierOffer[]
}

export default function ProductDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const [product, setProduct] = useState<DetailProduct | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [selectedImage, setSelectedImage] = useState(0)
  const [qty, setQty] = useState(1)
  const [addedToCart, setAddedToCart] = useState(false)
  const { addItem } = useCart()
  const { t } = useTranslation()
  const geoLabel = useGeoLabel()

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

  // تتبع الطلب المباشر المهجور — يلتقط النموذج بعد 3 ثوانٍ من اكتمال الاسم والهاتف
  const { scheduleCapture, markComplete } = useAbandonTracking(() => {
    if (!product || !offer) return null
    return {
      customer_name: `${orderForm.first_name} ${orderForm.last_name}`.trim(),
      phone: orderForm.phone,
      wilaya: orderForm.wilaya,
      commune: orderForm.city,
      address: orderForm.address,
      delivery_type: orderForm.delivery_type as 'home' | 'desk',
      items: [{ product_id: product.id, supplier_id: offer.supplier_id, quantity: qty }],
    }
  })

  useEffect(() => { scheduleCapture() }, [orderForm, qty, scheduleCapture])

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

  // القفز التلقائي إلى نموذج الطلب عند قدوم الرابط بـ #order-form
  useEffect(() => {
    if (!product || location.hash !== '#order-form') return
    const t = setTimeout(() => {
      document.getElementById('order-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 100)
    return () => clearTimeout(t)
  }, [product, location.hash])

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
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <Package size={64} className="mx-auto mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-gray-600 mb-2">{t('detail.notFound')}</h2>
        <Link to="/products" className="text-primary hover:underline">{t('detail.backToProducts')}</Link>
      </div>
    </div>
  )

  if (!product) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-full h-64 max-w-md animate-pulse bg-white rounded-2xl border border-gray-100" />
    </div>
  )

  const gallery = product.images.map(i => i.image_url).filter((u): u is string => !!u)
  // أرخص بائع متاح (يرتبه الخادم تصاعدياً)
  const offer = product.suppliers_available[0]
  const price = offer ? Number(offer.price) : 0
  // باك العروض: التفكيك الذكي — نفس خوارزمية الخادم
  const productTotal = resolveLineTotal(price, offer?.quantity_tiers, qty)
  const grandTotal = productTotal + (deliveryFee ?? 0)

  const handleAddToCart = () => {
    if (!offer) return
    addItem({ id: product.id, name: product.name, price, quantity: qty, image: gallery[0], vendor_name: offer.supplier_name, supplier_id: offer.supplier_id, quantity_tiers: offer.quantity_tiers })
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  const scrollToForm = () => {
    document.getElementById('order-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    // صيغة شركات التوصيل: 10 أرقام محلية تبدأ بـ 05/06/07
    if (!/^0[5-7]\d{8}$/.test(orderForm.phone)) {
      setPhoneError(t('detail.phoneErr'))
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
      markComplete()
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
      alert(t('detail.orderErr') + (msg ? ':\n' + msg : ''))
    } finally {
      setPlacing(false)
    }
  }

  const inputCls = 'w-full rounded-xl ps-11 pe-4 py-3.5 bg-gray-100/80 border border-transparent outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all duration-200 text-sm text-gray-900 placeholder:text-gray-500 disabled:bg-gray-100 disabled:text-gray-400'

  if (step === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary/5 via-gray-50 to-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl shadow-gray-200 p-10 max-w-md w-full text-center animate-in zoom-in-95 duration-300">
          <div className="w-24 h-24 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-200">
            <Check size={48} className="text-white" strokeWidth={3} />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 mb-3">{t('detail.successTitle')}</h1>
          <p className="text-gray-500 text-lg mb-2">{t('detail.thanks')} {product.name}</p>
          <p className="text-gray-400 text-sm mb-8">{t('detail.codNote')} {qty} — {t('detail.codPay')}</p>
          <div className="bg-gray-50 rounded-2xl p-4 mb-8 text-sm text-gray-600 space-y-2">
            <div className="flex items-center gap-2">
              <Phone size={16} className="text-primary" />
              <span>{t('detail.callConfirm')} <strong dir="ltr">{orderForm.phone}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={16} className="text-primary" />
              <span>{orderForm.wilaya} — {orderForm.city}</span>
            </div>
          </div>
          <div className="flex gap-3">
            <Link to="/" className="flex-1 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:border-primary hover:text-primary transition text-center">
              {t('detail.home')}
            </Link>
            <Link to="/products" className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition text-center shadow-lg shadow-primary/25">
              {t('detail.continueShopping')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 relative">
      {/* تدرج علوي ناعم */}
      <div className="absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/[0.06] to-transparent pointer-events-none" />

      <div className="container mx-auto px-4 py-6 max-w-6xl relative pb-28 lg:pb-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link to="/" className="hover:text-primary transition">{t('detail.home')}</Link>
          <ChevronRight size={14} className="rotate-180" />
          <Link to="/products" className="hover:text-primary transition">{t('detail.products')}</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span className="text-gray-800 font-medium truncate max-w-[200px]">{product.name}</span>
        </nav>

        <div className="md:grid md:grid-cols-5 gap-6">

          {/* ═══ الصور — يمين ═══ */}
          <div className="lg:sticky lg:top-24 md:col-span-2 space-y-4">
            <div className="relative bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-200/60 p-3 overflow-hidden group">
              <div className="aspect-square rounded-2xl overflow-hidden bg-gray-50 flex items-center justify-center">
                {gallery.length > 0 ? (
                  <img src={gallery[selectedImage]} alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                ) : (
                  <Package size={72} className="text-gray-300" />
                )}
              </div>
              {offer?.stock_status === 'low' && (
                <div className="absolute top-6 right-6 bg-orange-500 text-white text-xs px-3 py-1.5 rounded-full font-bold shadow-lg flex items-center gap-1.5">
                  <Zap size={13} /> {t('detail.lowStockLeft')} {offer.stock} {t('detail.lowStockRight')}
                </div>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1 px-1">
                {gallery.map((img, i) => (
                  <button key={i} onClick={() => setSelectedImage(i)}
                    className={`w-20 h-20 shrink-0 rounded-xl overflow-hidden transition-all duration-200 ${i === selectedImage
                      ? 'ring-2 ring-primary ring-offset-2 shadow-md scale-105'
                      : 'ring-1 ring-gray-200 hover:ring-gray-300 opacity-70 hover:opacity-100'}`}>
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* شارات الثقة — ديسكتوب فقط */}
            <div className="hidden lg:grid grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl border border-gray-100 p-4 text-center shadow-sm">
                <BadgeCheck size={22} className="text-primary mx-auto mb-2" />
                <div className="text-xs font-bold text-gray-700">{t('detail.cod')}</div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 p-4 text-center shadow-sm">
                <Truck size={22} className="text-primary mx-auto mb-2" />
                <div className="text-xs font-bold text-gray-700">{t('detail.fastDelivery')}</div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 p-4 text-center shadow-sm">
                <RotateCcw size={22} className="text-primary mx-auto mb-2" />
                <div className="text-xs font-bold text-gray-700">{t('detail.phoneConfirm')}</div>
              </div>
            </div>
          </div>

          {/* ═══ البطاقة الموحدة: معلومات المنتج + نموذج الطلب ═══ */}
          <div id="order-form" className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-200/60 overflow-hidden scroll-mt-24 md:col-span-3">

            {/* ─── القسم الأول: معلومات المنتج ─── */}
            <div className="p-6 md:p-7 pb-6">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {product.category && (
                  <span className="text-[11px] text-primary font-bold bg-primary/10 px-3 py-1 rounded-full">{categoryLabel(product.category.name, t)}</span>
                )}
                {offer && (
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full ${offer.stock_status === 'low' ? 'bg-orange-50 text-orange-600' : 'bg-emerald-50 text-emerald-600'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${offer.stock_status === 'low' ? 'bg-orange-500' : 'bg-emerald-500'}`} />
                    {offer.stock_status === 'low' ? t('detail.lowStock') : t('detail.inStock')}
                  </span>
                )}
                {!offer && (
                  <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-red-50 text-red-500">{t('detail.outOfStock')}</span>
                )}
              </div>

              <h1 className="text-2xl md:text-[28px] font-extrabold text-gray-900 leading-snug mb-2">{product.name}</h1>

              {offer && (
                <div className="flex items-center gap-1.5 text-sm text-gray-400 mb-5">
                  <Store size={14} />
                  <span>{t('detail.soldBy')} <span className="font-semibold text-gray-600">{offer.supplier_name}</span></span>
                </div>
              )}

              {/* خصائص المنتج */}
              {product.attributes && Object.keys(product.attributes).length > 0 && (
                <div className="flex flex-wrap gap-2 mt-5">
                  {Object.entries(product.attributes).map(([k, v]) => (
                    <span key={k} className="px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-100 text-[13px] text-gray-700">
                      <span className="text-gray-400">{k}:</span> <span className="font-bold text-gray-900">{v as string}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* ─── شريط فاصل متدرج: اطلب الآن ─── */}
            <div className="bg-gradient-to-l from-primary to-primary/80 px-6 md:px-7 py-4 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold flex items-center gap-2">
                    <Zap size={19} /> {t('detail.orderNow')}
                  </h2>
                  <p className="text-white/80 text-xs mt-0.5">{t('detail.orderBarSub')}</p>
                </div>
                <ShieldCheck size={32} className="text-white/40" />
              </div>
            </div>

            {/* السعر + الكمية */}
            <div className="px-6 md:px-7">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div>
                  <div className="text-xs text-gray-400 mb-1">{t('detail.price')}</div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-primary tracking-tight">
                      {offer ? price.toLocaleString('fr-DZ') : '—'}
                    </span>
                    <span className="text-lg font-bold text-primary/70">{t('common.dz')}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 mb-1 text-center">{t('detail.qty')}</div>
                  <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-full p-1 shadow-sm">
                    <button type="button" onClick={() => setQty(qty + 1)}
                      className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-primary hover:text-white transition text-gray-600">
                      <Plus size={16} />
                    </button>
                    <span className="w-10 text-center font-extrabold text-lg text-gray-900">{qty}</span>
                    <button type="button" onClick={() => setQty(Math.max(1, qty - 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 transition text-gray-600">
                      <Minus size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ─── القسم الثاني: نموذج الطلب ─── */}
            <form onSubmit={handleOrder} className="p-6 md:p-7 space-y-6">

              {/* العرض — بطاقات عروض الكمية (باك العروض) */}
              {(offer?.quantity_tiers?.length ?? 0) > 0 && (
                <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-100 shadow-sm shadow-gray-200/50 p-5 md:p-6 space-y-3">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-sm">⚡</span>
                    <h3 className="font-extrabold text-gray-800 text-sm">{t('detail.offerTitle')}</h3>
                    <div className="flex-1 h-px bg-gray-100" />
                  </div>
                  {offer!.quantity_tiers!.map(tier => {
                    const selected = qty === tier.quantity
                    const oldTotal = Number(offer!.price) * tier.quantity
                    const savings = Number(tier.savings)
                    const label = tier.quantity === 1 ? t('detail.onePiece')
                      : tier.quantity === 2 ? t('detail.twoPieces')
                      : `${tier.quantity} ${t('detail.pieces')}`
                    return (
                      <label key={tier.quantity}
                        className={`flex items-center gap-3 py-3.5 px-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${selected
                          ? 'border-primary bg-primary/[0.05] shadow-md shadow-primary/10'
                          : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                        <input type="radio" name="qty_tier" className="hidden"
                          checked={selected} onChange={() => setQty(tier.quantity)} />
                        {/* دائرة الراديو — يمين كما في المرجع */}
                        <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${selected ? 'border-primary bg-primary' : 'border-gray-300 bg-white'}`}>
                          {selected && <span className="w-2 h-2 bg-white rounded-full" />}
                        </span>
                        <span className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
                          <span className="font-extrabold text-sm text-gray-900">{label}</span>
                          {tier.is_most_popular && (
                            <span className="bg-primary text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-sm">{t('detail.mostPopular')}</span>
                          )}
                          {savings > 0 && (
                            <span className="bg-primary/10 text-primary text-[10px] font-extrabold px-2.5 py-1 rounded-full" dir="ltr">
                              {t('detail.save')} {savings.toLocaleString('fr-DZ')} {t('common.dz')}
                            </span>
                          )}
                        </span>
                        <span className="text-left shrink-0">
                          {savings > 0 && (
                            <span className="block text-xs text-gray-400 line-through leading-none mb-1" dir="ltr">
                              {oldTotal.toLocaleString('fr-DZ')} {t('common.dz')}
                            </span>
                          )}
                          <span className="font-extrabold text-base text-gray-900" dir="ltr">
                            {Number(tier.price).toLocaleString('fr-DZ')} {t('common.dz')}
                          </span>
                          <span className="block text-[10px] text-gray-400 mt-0.5" dir="ltr">
                            ≈ {perPiecePrice(Number(tier.price), tier.quantity).toLocaleString('fr-DZ')} {t('common.dz')} {t('detail.perPiece')}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}

              {/* 1: بيانات التواصل */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-100 shadow-sm shadow-gray-200/50 p-5 md:p-6 space-y-5">
                <div className="flex items-center gap-2.5 mb-1">
                  <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-sm">1</span>
                  <h3 className="font-extrabold text-gray-800 text-sm">{t('detail.contactInfo')}</h3>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <User size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input required value={orderForm.first_name} onChange={e => setOrderForm({ ...orderForm, first_name: e.target.value })}
                      className={inputCls} placeholder={t('detail.firstName')} />
                  </div>
                  <div className="relative">
                    <User size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input required value={orderForm.last_name} onChange={e => setOrderForm({ ...orderForm, last_name: e.target.value })}
                      className={inputCls} placeholder={t('detail.lastName')} />
                  </div>
                </div>

                <div>
                  <div className="relative">
                    <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input required type="tel" inputMode="numeric" dir="ltr" value={orderForm.phone}
                      onChange={e => setOrderForm({ ...orderForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                      className={`${inputCls} !pe-4 !ps-11 text-left font-mono tracking-[0.15em] ${phoneError ? '!border-red-400 !ring-red-100 bg-red-50/50' : ''}`}
                      placeholder="06 62 12 34 56" />
                  </div>
                  {phoneError ? (
                    <p className="text-xs text-red-600 mt-1.5 font-bold flex items-center gap-1">
                      <span className="w-1 h-1 rounded-full bg-red-500" /> {phoneError}
                    </p>
                  ) : (
                    <p className="text-[11px] text-gray-400 mt-1.5">{t('detail.phoneHint')}</p>
                  )}
                </div>
              </div>

              {/* 2: عنوان التسليم */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-100 shadow-sm shadow-gray-200/50 p-5 md:p-6 space-y-5">
                <div className="flex items-center gap-2.5 mb-1">
                  <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-sm">2</span>
                  <h3 className="font-extrabold text-gray-800 text-sm">{t('detail.deliveryAddress')}</h3>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>

                {/* الولاية والبلدية — قوائم مخصصة تنسدل للأسفل بنص أسود واضح */}
                <div className="grid grid-cols-2 gap-3">
                  <SearchSelect
                    value={orderForm.wilaya}
                    onChange={w => setOrderForm({ ...orderForm, wilaya: w, city: '' })}
                    options={Object.keys(ALGERIA_CITIES)}
                    labelOf={geoLabel}
                    placeholder={t('detail.wilaya')}
                  />
                  <SearchSelect
                    value={orderForm.city}
                    onChange={c => setOrderForm({ ...orderForm, city: c })}
                    options={orderForm.wilaya ? ALGERIA_CITIES[orderForm.wilaya] ?? [] : []}
                    labelOf={geoLabel}
                    placeholder={t('detail.city')}
                    disabled={!orderForm.wilaya}
                  />
                </div>
                {/* حقول إلزامية مخفية للتحقق من المتصفح */}
                <input type="text" required value={orderForm.wilaya} onChange={() => {}} className="sr-only" tabIndex={-1} aria-hidden="true" />
                <input type="text" required value={orderForm.city} onChange={() => {}} className="sr-only" tabIndex={-1} aria-hidden="true" />

                {/* نوع التوصيل */}
                <div className="grid grid-cols-2 gap-3">
                  <label className={`relative flex flex-col items-center gap-1.5 py-4 px-3 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${orderForm.delivery_type === 'home'
                    ? 'border-primary bg-primary/[0.06] shadow-md shadow-primary/10'
                    : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50/50'}`}>
                    <input type="radio" name="delivery_type" value="home" className="hidden" checked={orderForm.delivery_type === 'home'} onChange={(e) => setOrderForm({ ...orderForm, delivery_type: e.target.value })} />
                    {orderForm.delivery_type === 'home' && (
                      <span className="absolute top-2 left-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow-sm">
                        <Check size={12} className="text-white" strokeWidth={3} />
                      </span>
                    )}
                    <Truck size={22} className={orderForm.delivery_type === 'home' ? 'text-primary' : 'text-gray-400'} />
                    <span className={`text-sm font-extrabold ${orderForm.delivery_type === 'home' ? 'text-primary' : 'text-gray-600'}`}>{t('detail.toHome')}</span>
                    <span className="text-[11px] text-gray-400">{t('detail.toHomeSub')}</span>
                  </label>
                  <label className={`relative flex flex-col items-center gap-1.5 py-4 px-3 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${orderForm.delivery_type === 'desk'
                    ? 'border-primary bg-primary/[0.06] shadow-md shadow-primary/10'
                    : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50/50'}`}>
                    <input type="radio" name="delivery_type" value="desk" className="hidden" checked={orderForm.delivery_type === 'desk'} onChange={(e) => setOrderForm({ ...orderForm, delivery_type: e.target.value })} />
                    {orderForm.delivery_type === 'desk' && (
                      <span className="absolute top-2 left-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow-sm">
                        <Check size={12} className="text-white" strokeWidth={3} />
                      </span>
                    )}
                    <Store size={22} className={orderForm.delivery_type === 'desk' ? 'text-primary' : 'text-gray-400'} />
                    <span className={`text-sm font-extrabold ${orderForm.delivery_type === 'desk' ? 'text-primary' : 'text-gray-600'}`}>{t('detail.toDesk')}</span>
                    <span className="text-[11px] text-gray-400">{t('detail.toDeskSub')}</span>
                  </label>
                </div>

                {orderForm.delivery_type === 'home' && (
                  <div className="relative animate-in slide-in-from-top-2 duration-200">
                    <MapPin size={16} className="absolute start-4 top-4 text-gray-400 pointer-events-none" />
                    <textarea required rows={2} value={orderForm.address} onChange={e => setOrderForm({ ...orderForm, address: e.target.value })}
                      className={`${inputCls} resize-none`} placeholder={t('checkout.addressPh')} />
                  </div>
                )}
              </div>

              {/* 3: ملاحظات */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-100 shadow-sm shadow-gray-200/50 p-5 md:p-6 space-y-4">
                <div className="flex items-center gap-2.5 mb-1">
                  <span className="w-6 h-6 rounded-full bg-gray-200 text-gray-500 text-xs font-extrabold flex items-center justify-center shrink-0">3</span>
                  <h3 className="font-extrabold text-gray-800 text-sm">{t('detail.notes')} <span className="text-gray-500 font-normal text-xs">{t('detail.optional')}</span></h3>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>
                <div className="relative">
                  <StickyNote size={16} className="absolute start-4 top-4 text-gray-400 pointer-events-none" />
                  <textarea rows={2} value={orderForm.notes} onChange={e => setOrderForm({ ...orderForm, notes: e.target.value })}
                    className={`${inputCls} resize-none`} placeholder={t('detail.notesPh')} />
                </div>
              </div>

              {/* ملخص الطلب — إيصال */}
              <div className="border-2 border-dashed border-gray-200 rounded-2xl p-5 md:p-6 space-y-4 bg-gradient-to-br from-gray-50/50 to-white/80">
                <div className="text-xs font-extrabold text-gray-400 tracking-wide mb-1 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center">
                    <FileText size={12} className="text-gray-400" />
                  </span>
                  {t('detail.summary')}
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 line-clamp-1 ml-2">{product.name} × {qty}</span>
                  <span className="font-bold text-gray-900 shrink-0">{productTotal.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('detail.delivery')} — {orderForm.delivery_type === 'desk' ? t('detail.desk') : t('detail.homeDelivery')}</span>
                  {quoting ? (
                    <span className="text-gray-400 text-xs flex items-center gap-1.5">
                      <span className="w-3 h-3 border-2 border-gray-300 border-t-primary rounded-full animate-spin" /> {t('detail.calculating')}
                    </span>
                  ) : !orderForm.wilaya ? (
                    <span className="text-gray-400 text-xs">{t('detail.chooseWilayaFirst')}</span>
                  ) : deliveryFee !== null && deliveryFee > 0 ? (
                    <span className="font-bold text-gray-900">{deliveryFee.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                  ) : (
                    <span className="text-emerald-600 font-extrabold">{t('detail.free')}</span>
                  )}
                </div>
                <div className="border-t-2 border-dashed border-gray-200 pt-4 flex justify-between items-center">
                  <span className="font-extrabold text-gray-900">{t('detail.grandTotal')}</span>
                  <span className="font-extrabold text-2xl text-gray-900 tracking-tight">
                    {grandTotal.toLocaleString('fr-DZ')} <span className="text-sm">{t('common.dz')}</span>
                  </span>
                </div>
              </div>

              {/* زر التأكيد */}
              <button type="submit" disabled={placing || !offer}
                className="w-full bg-gradient-to-l from-primary to-primary/85 hover:to-primary disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-2xl text-lg font-extrabold shadow-xl shadow-primary/30 transition-all hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/40 active:translate-y-0 flex items-center justify-center gap-2.5 focus:ring-2 focus:ring-primary/30 focus:outline-none">
                {placing ? (
                  <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {t('detail.submitting')}</>
                ) : (
                  <><CheckCircle size={22} /> {t('detail.submit')}</>
                )}
              </button>

              <button type="button" onClick={handleAddToCart} disabled={!offer}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-gray-500 font-bold hover:bg-gray-50 transition disabled:opacity-50 text-sm border border-transparent hover:border-gray-200 focus:ring-2 focus:ring-gray-300 focus:outline-none">
                {addedToCart ? <><Check size={18} className="text-emerald-500" /> {t('detail.addedToCart')}</> : <><ShoppingCart size={18} /> {t('detail.addToCart')}</>}
              </button>
            </form>
          </div>
        </div>

        {/* الوصف */}
        <div className="mt-10 bg-white rounded-3xl p-6 md:p-8 shadow-xl shadow-gray-200/60 border border-gray-100 md:col-span-5">
          <h2 className="text-xl font-extrabold text-gray-900 mb-5 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <FileText size={18} className="text-primary" />
            </span>
            {t('detail.descTitle')}
          </h2>
          {product.description_format === 'html' && product.description ? (
            <div
              className="rich-description text-gray-600 leading-loose"
             
              dangerouslySetInnerHTML={{ __html: product.description }}
            />
          ) : (
            <p className="text-gray-600 leading-loose whitespace-pre-line">
              {product.description || product.short_description || t('detail.noDesc')}
            </p>
          )}
        </div>
      </div>

      {/* شريط الطلب الثابت — للهاتف فقط */}
      <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="shrink-0">
            <div className="text-[11px] text-gray-400">{t('detail.total')}</div>
            <div className="font-extrabold text-gray-900 text-lg leading-tight">{grandTotal.toLocaleString('fr-DZ')} {t('common.dz')}</div>
          </div>
          <button onClick={scrollToForm} disabled={!offer}
            className="flex-1 bg-gradient-to-l from-primary to-primary/85 text-white py-3.5 rounded-xl font-extrabold shadow-lg shadow-primary/30 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition">
            <Zap size={18} /> {t('detail.orderNow')}
          </button>
        </div>
      </div>
    </div>
  )
}
