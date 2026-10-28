import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight, Package, Zap } from 'lucide-react'
import { useCart, lineTotal } from '../../store/cartStore'
import { perPiecePrice } from '../../lib/pricing'

export default function CartPage() {
  const { items, removeItem, updateQty, total, clear, hydrateTiers } = useCart()

  // سلات قديمة أو منتجات أضيفت من البطاقات — نجيب درجات عروضها
  useEffect(() => { hydrateTiers() }, [])

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
        <div className="text-center max-w-md">
          <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShoppingCart size={64} className="text-gray-300" />
          </div>
          <h2 className="text-2xl font-bold text-gray-700 mb-2">سلتك فارغة!</h2>
          <p className="text-gray-400 mb-8">لم تقم بإضافة أي منتجات بعد. ابدأ التسوق الآن!</p>
          <Link to="/products" className="inline-flex items-center gap-2 bg-primary text-white px-8 py-4 rounded-full font-bold shadow-lg hover:bg-primary/90 transition hover:-translate-y-1">
            <Package size={20} /> تسوق الآن
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8" dir="rtl">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <ShoppingCart className="text-primary" /> سلة التسوق
            <span className="text-sm font-normal text-gray-500 bg-gray-100 px-3 py-1 rounded-full mr-2">
              {items.length} منتج
            </span>
          </h1>
          <button onClick={clear} className="text-sm text-red-500 hover:text-red-700 flex items-center gap-1 transition">
            <Trash2 size={16} /> إفراغ السلة
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items */}
          <div className="lg:col-span-2 space-y-4">
            {items.map(item => (
              <div key={`${item.id}-${item.supplier_id}`} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex gap-4">
                <div className="w-24 h-24 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                  <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <Link to={`/products/${item.id}`} className="font-bold text-gray-800 hover:text-primary transition line-clamp-2 text-lg">
                    {item.name}
                  </Link>
                  <div className="text-xs text-gray-400 mt-1 mb-3">البائع: {item.vendor_name}</div>
                  <div className="flex items-center justify-between">
                    <span className="text-left">
                        <span className="block text-xl font-extrabold text-primary leading-tight">{lineTotal(item).toLocaleString('fr-DZ')} دج</span>
                        <span className="block text-[10px] text-gray-400" dir="ltr">≈ {perPiecePrice(lineTotal(item), item.quantity).toLocaleString('fr-DZ')} دج / القطعة</span>
                      </span>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 border border-gray-200 rounded-xl p-1">
                        <button onClick={() => updateQty(item.id, item.quantity - 1)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                          <Minus size={14} />
                        </button>
                        <span className="w-8 text-center font-bold">{item.quantity}</span>
                        <button onClick={() => updateQty(item.id, item.quantity + 1)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                          <Plus size={14} />
                        </button>
                      </div>
                      <button onClick={() => removeItem(item.id)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full transition">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* عروض الكمية — تحت محدد الكمية مباشرة */}
                  {(item.quantity_tiers?.length ?? 0) > 0 && (
                    <div className="mt-3 pt-3 border-t border-dashed border-gray-100">
                      <div className="text-[11px] font-extrabold text-gray-400 mb-2 flex items-center gap-1">
                        <Zap size={12} className="text-primary" /> عروض الكمية — اختر ووفر:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.quantity_tiers!.map(t => {
                          const active = item.quantity === t.quantity
                          const label = t.quantity === 1 ? 'قطعة' : t.quantity === 2 ? 'قطعتان' : `${t.quantity} قطع`
                          const savings = Number(t.savings)
                          return (
                            <button key={t.quantity} onClick={() => updateQty(item.id, t.quantity)}
                              className={`px-3 py-1.5 rounded-full text-xs font-extrabold border-2 transition-all ${active
                                ? 'border-primary bg-primary text-white shadow-sm'
                                : 'border-gray-200 text-gray-700 bg-white hover:border-primary hover:text-primary'}`}>
                              {label} · <span dir="ltr">{Number(t.price).toLocaleString('fr-DZ')}</span> دج
                              {savings > 0 && !active && (
                                <span className="text-emerald-600"> · وفّر {savings.toLocaleString('fr-DZ')}</span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 sticky top-24">
              <h2 className="text-lg font-bold text-gray-900 mb-6 pb-4 border-b border-gray-100">ملخص الطلب</h2>
              <div className="space-y-3 mb-6">
                {items.map(item => (
                  <div key={item.id} className="flex justify-between text-sm text-gray-600">
                    <span className="line-clamp-1 flex-1 ml-4">{item.name} ×{item.quantity}</span>
                    <span className="font-medium shrink-0">{lineTotal(item).toLocaleString('fr-DZ')} دج</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-100 pt-4 mb-6">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 text-sm">التوصيل</span>
                  <span className="text-gray-400 text-sm">يُحسب حسب الولاية عند إتمام الطلب</span>
                </div>
                <div className="flex justify-between items-center mt-2">
                  <span className="font-bold text-gray-900 text-lg">الإجمالي</span>
                  <span className="font-extrabold text-2xl text-primary">{total().toLocaleString('fr-DZ')} دج</span>
                </div>
              </div>

              <Link to="/checkout" className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white py-4 rounded-xl font-bold text-lg shadow-lg transition-all hover:-translate-y-1">
                إتمام الطلب <ArrowRight size={20} />
              </Link>
              <Link to="/products" className="block text-center mt-3 text-sm text-primary hover:underline">
                ← متابعة التسوق
              </Link>

              {/* Trust */}
              <div className="mt-6 p-4 bg-green-50 border border-green-100 text-green-700 rounded-xl text-center text-sm">
                <div className="font-bold mb-1">🔒 دفع آمن عند الاستلام</div>
                <div className="text-green-600 text-xs">لا تدفع حتى تستلم طلبك بيدك</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
