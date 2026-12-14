import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle, MapPin, Phone, User, ShoppingBag, ChevronRight, Truck, Check, Store, StickyNote, FileText, ShieldCheck } from 'lucide-react'
import { useCart, lineTotal } from '../../store/cartStore'
import { perPiecePrice } from '../../lib/pricing'
import { ALGERIA_CITIES } from '../../lib/algeria_cities'
import { useGeoLabel } from '../../lib/geo'
import { useAbandonTracking } from '../../lib/abandonment'
import SearchSelect from '../../components/ui/search-select'
import api from '../../lib/api'
import { useTranslation } from 'react-i18next'

export default function CheckoutPage() {
  const { items, total, clear, hydrateTiers } = useCart()
  const { t } = useTranslation()
  const geoLabel = useGeoLabel()
  const [step, setStep] = useState<'form' | 'success'>('form')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    first_name: '', last_name: '', phone: '', email: '',
    address: '', wilaya: '', city: '', notes: '', delivery_type: 'home'
  })
  const [phoneError, setPhoneError] = useState('')
  // سعر التوصيل الحقيقي من شركة البائع — null يعني لم تُحدد الولاية بعد
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [orderNumber, setOrderNumber] = useState('')

  // بطاقة حقل رمادية بلا إطار — مثل نموذج COD المرجعي
  const inputCls = 'w-full rounded-xl px-4 py-3.5 bg-gray-100/80 border border-transparent outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all duration-200 text-sm text-gray-900 placeholder:text-gray-500 disabled:bg-gray-100 disabled:text-gray-400 cursor-text'
  // نسخة بحجز مساحة للأيقونة اليمنى (RTL) — تمنع تداخل الأيقونة مع النص
  const inputClsIcon = inputCls.replace('px-4 py-3.5', 'ps-11 pe-4 py-3.5')

  const supplierIds = [...new Set(items.map(i => i.supplier_id))]

  // تتبع السلة المهجورة — يلتقط النموذج بعد 3 ثوانٍ من اكتمال الاسم والهاتف
  const { scheduleCapture, markComplete } = useAbandonTracking(() => {
    if (items.length === 0) return null
    return {
      customer_name: `${form.first_name} ${form.last_name}`.trim(),
      phone: form.phone,
      wilaya: form.wilaya,
      commune: form.city,
      address: form.address,
      delivery_type: form.delivery_type as 'home' | 'desk',
      items: items.map(i => ({
        product_id: i.id, supplier_id: i.supplier_id, quantity: i.quantity,
      })),
    }
  })

  useEffect(() => { scheduleCapture() }, [form, items, scheduleCapture])

  // إجماليات سلة قديمة أو مضافة من بطاقات بلا درجات — نجيبها فوراً
  useEffect(() => { hydrateTiers() }, [])

  // جلب تعريفة التوصيل عند تغيّر الولاية أو نوع التوصيل
  useEffect(() => {
    if (!form.wilaya || supplierIds.length === 0) {
      setDeliveryFee(null)
      return
    }
    let cancelled = false
    setQuoting(true)
    Promise.all(supplierIds.map(sid =>
      api.get('/delivery/shipping-cost/', { params: { wilaya: form.wilaya, delivery_type: form.delivery_type, supplier_id: sid } })
        .then(res => {
          const offers = Array.isArray(res.data) ? res.data : []
          const priced = offers.find((o: { cost?: number | null }) => o.cost !== null && o.cost !== undefined && Number(o.cost) > 0)
          return priced ? Number(priced.cost) : 0
        })
        .catch(() => 0)
    )).then(list => {
      if (cancelled) return
      setDeliveryFee(list.reduce((a: number, b: number) => a + b, 0))
      setQuoting(false)
    })
    return () => { cancelled = true }
  }, [form.wilaya, form.delivery_type, items])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // صيغة شركات التوصيل (Ecotrack / Procolis): 10 أرقام محلية تبدأ بـ 05/06/07 — بدون +213
    if (!/^0[5-7]\d{8}$/.test(form.phone)) {
      setPhoneError(t('checkout.phoneErr'))
      return
    }
    setPhoneError('')
    setLoading(true)
    try {
      // إرسال الطلب الحقيقي — الباكند يخزنه ويخصم المخزون ويربطه بالبائع
      const res = await api.post('/orders/', {
        shipping_address: form.delivery_type === 'desk' ? `استلام من مكتب — ${form.city}` : form.address,
        shipping_city: form.city,
        shipping_wilaya: form.wilaya,
        shipping_phone: form.phone,
        delivery_type: form.delivery_type,
        customer_notes: form.notes,
        lines: items.map(i => ({
          product_id: i.id,
          supplier_id: i.supplier_id,
          quantity: i.quantity,
        })),
      })
      clear()
      markComplete()
      setOrderNumber(res.data?.order_number || '')
      setStep('success')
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
      alert(t('checkout.orderErr') + (msg ? ':\n' + msg : ''))
    } finally {
      setLoading(false)
    }
  }

  if (step === 'success') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white/[0.06] backdrop-blur-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/12 p-10 max-w-md w-full text-center">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle size={52} className="text-green-500" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 mb-3">{t('checkout.successTitle')} 🎉</h1>
          {orderNumber && (
            <div className="inline-block bg-primary/10 text-primary font-extrabold text-lg px-5 py-2 rounded-xl mb-3 tracking-wide" dir="ltr">
              {orderNumber}
            </div>
          )}
          <p className="text-gray-500 text-lg mb-2">{t('checkout.thanks')}</p>
          <p className="text-gray-400 text-sm mb-8">
            {t('checkout.thanksSub')}
            {t('checkout.thanksSub2')}
          </p>
          <div className="bg-gray-50 rounded-2xl p-4 mb-8 text-sm text-gray-600">
            <div className="flex items-center gap-2 mb-2">
              <Phone size={16} className="text-primary" />
              <span>{t('checkout.callConfirm')} <strong>{form.phone || '+213 ...'}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={16} className="text-primary" />
              <span>{form.wilaya || t('checkout.yourWilaya')} — {form.city || t('checkout.yourCity')}</span>
            </div>
          </div>
          <div className="flex gap-3">
            <Link to="/" className="flex-1 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:border-primary hover:text-primary transition text-center">
              {t('checkout.home')}
            </Link>
            <Link to="/products" className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition text-center">
              {t('checkout.continueShopping')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-5xl">
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link to="/" className="hover:text-primary">{t('checkout.breadcrumbHome')}</Link>
          <ChevronRight size={14} className="rotate-180" />
          <Link to="/cart" className="hover:text-primary">{t('checkout.breadcrumbCart')}</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span className="text-gray-800 font-medium">{t('checkout.breadcrumbCheckout')}</span>
        </nav>

        <h1 className="text-2xl font-extrabold text-gray-900 mb-8 flex items-center gap-2">
          <ShoppingBag className="text-primary" /> {t('checkout.title')}
        </h1>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* يمين — صور منتجات السلة */}
            <div className="lg:col-span-2">
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-100 shadow-sm shadow-gray-200/50 p-5 md:p-6 sticky top-24">
                <h2 className="font-bold text-gray-900 mb-4 pb-4 border-b border-gray-100 flex items-center gap-2">
                  <ShoppingBag className="text-primary" /> {t('checkout.cartProducts')}
                </h2>
                <div className="space-y-5 mb-4 max-h-[28rem] overflow-y-auto">
                  {items.map(item => (
                    <div key={item.id} className="flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-24 h-24 rounded-2xl object-cover border border-gray-200 shrink-0 bg-gray-50"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 line-clamp-2 leading-snug">{item.name}</p>
                        {item.vendor_name && <p className="text-xs text-gray-400 mt-0.5">{item.vendor_name}</p>}
                        <p className="text-xs text-gray-500 mt-1">{t('checkout.qty')} {item.quantity}</p>
                      </div>
                      <span className="text-sm font-bold shrink-0 text-gray-800">{lineTotal(item).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-100 pt-4">
                  <div className="flex justify-between items-center mb-2 text-sm">
                    <span className="text-gray-500">{t('checkout.productsTotal')}</span>
                    <span className="text-gray-800 font-semibold">{total().toLocaleString('fr-DZ')} {t('common.dz')}</span>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                    <div className="font-bold mb-0.5">{t('checkout.codOnly')}</div>
                    <div className="text-amber-600">{t('checkout.codOnlySub')}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* يسار — البطاقة الكبيرة (نمط COD المرجعي) */}
            <div className="lg:col-span-3">
              <div className="rounded-3xl bg-white shadow-2xl shadow-blue-900/10 border border-gray-100 overflow-hidden">
                {/* الشريط العلوي الأزرق */}
                <div className="bg-gradient-to-l from-primary to-primary/80 text-white px-5 md:px-7 py-4 flex items-center justify-between">
                  <span className="flex items-center gap-2 font-extrabold text-sm">
                    <ShieldCheck size={18} /> {t('checkout.secure')}
                  </span>
                  <span className="flex items-center gap-2 font-extrabold text-sm">
                    {t('checkout.codTruck')} <Truck size={18} />
                  </span>
                </div>

                <div className="p-5 md:p-7 space-y-6">
                  <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 text-center">{t('checkout.formTitle')}</h2>

                  {/* 1: بيانات التواصل */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-sm">1</span>
                      <h3 className="font-extrabold text-gray-800 text-sm">{t('detail.contactInfo')}</h3>
                      <div className="flex-1 h-px bg-gray-100" />
                    </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="relative">
                      <User size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input required value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})}
                        className={inputClsIcon} placeholder={t('detail.firstName')} />
                    </div>
                    <div className="relative">
                      <User size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input required value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})}
                        className={inputClsIcon} placeholder={t('detail.lastName')} />
                    </div>
                  </div>

                  <div>
                    <div className="relative">
                      <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input required type="tel" inputMode="numeric" dir="ltr" value={form.phone}
                        onChange={e => setForm({...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10)})}
                        className={`${inputCls} !pr-4 !pl-11 text-left font-mono tracking-[0.15em] ${phoneError ? '!border-red-400 !ring-red-100 bg-red-50/50' : ''}`}
                        placeholder="0662123456" />
                    </div>
                    {phoneError ? (
                      <p className="text-xs text-red-600 mt-1.5 font-bold flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-red-500" /> {phoneError}
                      </p>
                    ) : (
                      <p className="text-[11px] text-gray-400 mt-1.5">{t('checkout.phoneHint')}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">{t('checkout.emailOptional')}</label>
                    <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                      className={inputCls} placeholder="example@email.com" />
                  </div>
                </div>

                  {/* 2: عنوان التسليم */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-sm">2</span>
                    <h3 className="font-extrabold text-gray-800 text-sm">{t('checkout.deliveryAddress')}</h3>
                    <div className="flex-1 h-px bg-gray-100" />
                  </div>

                  {/* الولاية والبلدية — قوائم تنسدل للأسفل دائماً مع بحث */}
                  <div className="grid grid-cols-2 gap-3">
                    <SearchSelect
                      value={form.wilaya}
                      onChange={w => setForm({...form, wilaya: w, city: ''})}
                      options={Object.keys(ALGERIA_CITIES)}
                      labelOf={geoLabel}
                      placeholder={t('checkout.wilaya')}
                    />
                    <SearchSelect
                      value={form.city}
                      onChange={c => setForm({...form, city: c})}
                      options={form.wilaya ? ALGERIA_CITIES[form.wilaya] ?? [] : []}
                      labelOf={geoLabel}
                      placeholder={t('checkout.city')}
                      disabled={!form.wilaya}
                    />
                  </div>
                  {/* حقول إلزامية مخفية للتحقق من المتصفح */}
                  <input type="text" required value={form.wilaya} onChange={() => {}} className="sr-only" tabIndex={-1} aria-hidden="true" />
                  <input type="text" required value={form.city} onChange={() => {}} className="sr-only" tabIndex={-1} aria-hidden="true" />

                  {/* نوع التوصيل */}
                  <div className="grid grid-cols-2 gap-3">
                    <label className={`relative flex flex-col items-center gap-1.5 py-4 px-3 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${form.delivery_type === 'home'
                      ? 'border-primary bg-primary/[0.06] shadow-md shadow-primary/10'
                      : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50/50'}`}>
                      <input type="radio" name="delivery_type" value="home" className="hidden" checked={form.delivery_type === 'home'} onChange={(e) => setForm({...form, delivery_type: e.target.value})} />
                      {form.delivery_type === 'home' && (
                        <span className="absolute top-2 left-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow-sm">
                          <Check size={12} className="text-white" strokeWidth={3} />
                        </span>
                      )}
                      <Truck size={22} className={form.delivery_type === 'home' ? 'text-primary' : 'text-gray-400'} />
                      <span className={`text-sm font-extrabold ${form.delivery_type === 'home' ? 'text-primary' : 'text-gray-600'}`}>{t('checkout.toHome')}</span>
                      <span className="text-[11px] text-gray-400">{t('checkout.toHomeSub')}</span>
                    </label>
                    <label className={`relative flex flex-col items-center gap-1.5 py-4 px-3 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${form.delivery_type === 'desk'
                      ? 'border-primary bg-primary/[0.06] shadow-md shadow-primary/10'
                      : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50/50'}`}>
                      <input type="radio" name="delivery_type" value="desk" className="hidden" checked={form.delivery_type === 'desk'} onChange={(e) => setForm({...form, delivery_type: e.target.value})} />
                      {form.delivery_type === 'desk' && (
                        <span className="absolute top-2 left-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow-sm">
                          <Check size={12} className="text-white" strokeWidth={3} />
                        </span>
                      )}
                      <Store size={22} className={form.delivery_type === 'desk' ? 'text-primary' : 'text-gray-400'} />
                      <span className={`text-sm font-extrabold ${form.delivery_type === 'desk' ? 'text-primary' : 'text-gray-600'}`}>{t('checkout.toDesk')}</span>
                      <span className="text-[11px] text-gray-400">{t('checkout.toDeskSub')}</span>
                    </label>
                  </div>

                  {form.delivery_type === 'home' && (
                    <div className="relative animate-in slide-in-from-top-2 duration-200">
                      <MapPin size={16} className="absolute start-4 top-4 text-gray-400 pointer-events-none" />
                      <textarea required rows={2} value={form.address} onChange={e => setForm({...form, address: e.target.value})}
                        className={`${inputClsIcon} resize-none`} placeholder={t('checkout.addressPh')} />
                    </div>
                  )}
                </div>

                  {/* 3: ملاحظات */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-gray-200 text-gray-500 text-xs font-extrabold flex items-center justify-center shrink-0">3</span>
                  <h3 className="font-extrabold text-gray-800 text-sm">{t('detail.notes')} <span className="text-gray-500 font-normal text-xs">{t('detail.optional')}</span></h3>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>
                <div className="relative">
                  <StickyNote size={16} className="absolute start-4 top-4 text-gray-400 pointer-events-none" />
                  <textarea rows={2} value={form.notes} onChange={e => setForm({...form, notes: e.target.value})}
                    className={`${inputClsIcon} resize-none`} placeholder={t('detail.notesPh')} />
                </div>
              </div>

              {/* ملخص الطلب — إيصال */}
              <div className="border-2 border-dashed border-gray-200 rounded-2xl p-5 md:p-6 space-y-3 bg-gradient-to-br from-gray-50/50 to-white/80">
                <div className="text-xs font-extrabold text-gray-400 tracking-wide mb-1 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center">
                    <FileText size={12} className="text-gray-400" />
                  </span>
                  {t('detail.summary')}
                </div>
                {/* كل منتج في سطر مع كميته: حذاء × 2 */}
                {items.map(i => (
                  <div key={i.id} className="flex justify-between text-sm">
                    <span className="text-gray-600 line-clamp-1 ml-2">
                      {i.name} <span className="font-extrabold text-gray-900" dir="ltr">× {i.quantity}</span>
                    </span>
                    <span className="text-left shrink-0">
                      <span className="block font-bold text-gray-900">{lineTotal(i).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                      <span className="block text-[10px] text-gray-400" dir="ltr">≈ {perPiecePrice(lineTotal(i), i.quantity).toLocaleString('fr-DZ')} {t('common.dz')} {t('detail.perPiece')}</span>
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('detail.delivery')} — {form.delivery_type === 'desk' ? t('detail.desk') : t('detail.homeDelivery')}</span>
                  {quoting ? (
                    <span className="text-gray-400 text-xs flex items-center gap-1.5">
                      <span className="w-3 h-3 border-2 border-gray-300 border-t-primary rounded-full animate-spin" /> {t('detail.calculating')}
                    </span>
                  ) : !form.wilaya ? (
                    <span className="text-gray-400 text-xs">{t('detail.chooseWilayaFirst')}</span>
                  ) : deliveryFee !== null && deliveryFee > 0 ? (
                    <span className="font-bold text-gray-900">{deliveryFee.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                  ) : (
                    <span className="text-emerald-600 font-extrabold">{t('detail.free')}</span>
                  )}
                </div>
              </div>

              {/* السعر الإجمالي — قبل زر التأكيد */}
              <div className="bg-primary/5 border border-primary/10 rounded-2xl px-5 md:px-6 py-4 flex justify-between items-center">
                <span className="font-extrabold text-gray-900">{t('checkout.grandTotal')}</span>
                <span className="font-extrabold text-2xl text-gray-900 tracking-tight">
                  {(total() + (deliveryFee ?? 0)).toLocaleString('fr-DZ')} <span className="text-sm">{t('common.dz')}</span>
                </span>
              </div>

                <button type="submit" disabled={loading || items.length === 0}
                  className="w-full bg-gradient-to-l from-primary to-primary/85 hover:to-primary disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-2xl text-lg font-extrabold shadow-xl shadow-primary/30 transition-all hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/40 active:translate-y-0 flex items-center justify-center gap-2.5 focus:ring-2 focus:ring-primary/30 focus:outline-none">
                  {loading ? (
                    <div className="flex items-center gap-2"><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {t('checkout.submitting')}</div>
                  ) : (
                    <><CheckCircle size={22} /> {t('checkout.submit')}</>
                  )}
                </button>
                </div>
              </div>
            </div>

          </div>
        </form>
      </div>
    </div>
  )
}
