import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle, MapPin, Phone, User, ShoppingBag, ChevronRight, Truck } from 'lucide-react'
import { useCart } from '../../store/cartStore'
import { ALGERIA_CITIES } from '../../lib/algeria_cities'
import { useAbandonTracking } from '../../lib/abandonment'
import api from '../../lib/api'

export default function CheckoutPage() {
  const { items, total, clear } = useCart()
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
      setPhoneError('رقم غير صحيح — أدخل 10 أرقام تبدأ بـ 05 أو 06 أو 07')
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
      alert('تعذر إرسال الطلب' + (msg ? ':\n' + msg : ' — حاول مرة أخرى'))
    } finally {
      setLoading(false)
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
          {orderNumber && (
            <div className="inline-block bg-primary/10 text-primary font-extrabold text-lg px-5 py-2 rounded-xl mb-3 tracking-wide" dir="ltr">
              {orderNumber}
            </div>
          )}
          <p className="text-gray-500 text-lg mb-2">شكراً لتسوقك معنا</p>
          <p className="text-gray-400 text-sm mb-8">
            سيتواصل معك البائع قريباً لتأكيد الطلب وتحديد موعد التوصيل.
            الدفع سيكون عند الاستلام.
          </p>
          <div className="bg-gray-50 rounded-2xl p-4 mb-8 text-sm text-gray-600">
            <div className="flex items-center gap-2 mb-2">
              <Phone size={16} className="text-primary" />
              <span>سنتصل بك على: <strong>{form.phone || '+213 ...'}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={16} className="text-primary" />
              <span>{form.wilaya || 'ولايتك'} — {form.city || 'مدينتك'}</span>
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
    <div className="min-h-screen bg-gray-50 py-8" dir="rtl">
      <div className="container mx-auto px-4 max-w-5xl">
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link to="/" className="hover:text-primary">الرئيسية</Link>
          <ChevronRight size={14} className="rotate-180" />
          <Link to="/cart" className="hover:text-primary">السلة</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span className="text-gray-800 font-medium">إتمام الطلب</span>
        </nav>

        <h1 className="text-2xl font-extrabold text-gray-900 mb-8 flex items-center gap-2">
          <ShoppingBag className="text-primary" /> إتمام الطلب
        </h1>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* يمين — صور منتجات السلة */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 sticky top-24">
                <h2 className="font-bold text-gray-900 mb-4 pb-4 border-b border-gray-100">منتجات السلة</h2>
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
                        <p className="text-xs text-gray-500 mt-1">الكمية: {item.quantity}</p>
                      </div>
                      <span className="text-sm font-bold shrink-0 text-gray-800">{(item.price * item.quantity).toLocaleString('fr-DZ')} دج</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-100 pt-4">
                  <div className="flex justify-between items-center mb-2 text-sm">
                    <span className="text-gray-500">مجموع المنتجات</span>
                    <span className="text-gray-800 font-semibold">{total().toLocaleString('fr-DZ')} دج</span>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                    <div className="font-bold mb-0.5">💵 الدفع عند الاستلام فقط</div>
                    <div className="text-amber-600">لن يُطلب منك الدفع حتى تستلم طلبك</div>
                  </div>
                </div>
              </div>
            </div>

            {/* يسار — بطاقة النموذج الواحدة (مطابقة لصفحة الطلب المباشر) */}
            <div className="lg:col-span-3">
              <div className="bg-white rounded-2xl border-2 border-primary/20 p-6 space-y-5 shadow-sm">
                <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                  <User size={20} className="text-primary" /> إتمام الطلب — الدفع عند الاستلام
                </h2>

                {/* معلومات شخصية */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">الاسم</label>
                    <input required value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm" placeholder="الاسم الأول" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">اللقب</label>
                    <input required value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm" placeholder="اللقب" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">رقم الهاتف</label>
                    <input required type="tel" inputMode="numeric" value={form.phone}
                      onChange={e => setForm({...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10)})}
                      className={`w-full border rounded-xl px-4 py-3 outline-none focus:ring-2 transition text-sm ${phoneError ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-gray-200 focus:border-primary focus:ring-primary/20'}`}
                      placeholder="0662123456" />
                    {phoneError ? (
                      <p className="text-xs text-red-600 mt-1">{phoneError}</p>
                    ) : (
                      <p className="text-xs text-gray-400 mt-1">10 أرقام تبدأ بـ 0 — بدون +213 (شركات التوصيل تقبل الأرقام فقط)</p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">البريد الإلكتروني (اختياري)</label>
                    <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm" placeholder="example@email.com" />
                  </div>
                </div>

                <div className="border-t border-gray-100" />

                {/* عنوان التوصيل */}
                <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2"><MapPin size={20} className="text-primary" /> عنوان التوصيل</h2>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">الولاية</label>
                      <select required value={form.wilaya} onChange={e => setForm({...form, wilaya: e.target.value, city: ''})}
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm bg-white">
                        <option value="">اختر الولاية</option>
                        {Object.keys(ALGERIA_CITIES).map(w => <option key={w} value={w}>{w}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">المدينة / البلدية</label>
                      <select required value={form.city} onChange={e => setForm({...form, city: e.target.value})} disabled={!form.wilaya}
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm bg-white disabled:bg-gray-50 disabled:text-gray-400">
                        <option value="">اختر البلدية</option>
                        {form.wilaya && ALGERIA_CITIES[form.wilaya]?.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">نوع التوصيل</label>
                    <div className="flex items-center gap-4 border border-gray-200 rounded-xl p-1 bg-gray-50">
                      <label className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold cursor-pointer transition ${form.delivery_type === 'home' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}>
                        <input type="radio" name="delivery_type" value="home" className="hidden" checked={form.delivery_type === 'home'} onChange={(e) => setForm({...form, delivery_type: e.target.value})} />
                        <Truck size={18} /> توصيل للمنزل
                      </label>
                      <label className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold cursor-pointer transition ${form.delivery_type === 'desk' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}>
                        <input type="radio" name="delivery_type" value="desk" className="hidden" checked={form.delivery_type === 'desk'} onChange={(e) => setForm({...form, delivery_type: e.target.value})} />
                        <MapPin size={18} /> مكتب التوصيل (Stop Desk)
                      </label>
                    </div>
                  </div>
                  {form.delivery_type === 'home' && (
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">العنوان التفصيلي</label>
                      <textarea required rows={2} value={form.address} onChange={e => setForm({...form, address: e.target.value})}
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm resize-none" placeholder="رقم الشارع، الحي، المبنى..." />
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100" />

                {/* ملاحظات */}
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">ملاحظات (اختياري)</label>
                  <textarea rows={2} value={form.notes} onChange={e => setForm({...form, notes: e.target.value})}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm resize-none" placeholder="أي ملاحظات خاصة بطلبك..." />
                </div>

                {/* الملخص الرمادي + التأكيد — نهاية النموذج كما في المرجع */}
                <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm border border-gray-100">
                  <div className="flex justify-between">
                    <span className="text-gray-500">المنتجات</span>
                    <span className="font-semibold text-gray-800">{total().toLocaleString('fr-DZ')} دج</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">التوصيل ({form.delivery_type === 'desk' ? 'إلى المكتب' : 'للمنزل'})</span>
                    {quoting ? (
                      <span className="text-gray-400">جارٍ الحساب…</span>
                    ) : deliveryFee === null ? (
                      <span className="text-gray-400">اختر الولاية</span>
                    ) : deliveryFee > 0 ? (
                      <span className="font-semibold text-gray-800">{deliveryFee.toLocaleString('fr-DZ')} دج</span>
                    ) : (
                      <span className="text-green-600 font-semibold">مجاني</span>
                    )}
                  </div>
                  <div className="flex justify-between items-center border-t border-gray-200 pt-2">
                    <span className="font-bold text-gray-900">الإجمالي</span>
                    <span className="font-extrabold text-xl text-primary">
                      {(total() + (deliveryFee ?? 0)).toLocaleString('fr-DZ')} دج
                    </span>
                  </div>
                </div>

                <button type="submit" disabled={loading || items.length === 0}
                  className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-2xl font-bold text-lg shadow-lg transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2">
                  {loading ? (
                    <div className="flex items-center gap-2"><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> جاري الإرسال...</div>
                  ) : (
                    <><CheckCircle size={22} /> تأكيد الطلب</>
                  )}
                </button>
              </div>
            </div>

          </div>
        </form>
      </div>
    </div>
  )
}
