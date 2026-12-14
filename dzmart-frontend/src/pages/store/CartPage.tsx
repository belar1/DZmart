import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight, Package, Zap, ShieldCheck, MapPin } from 'lucide-react'
import { useCart, lineTotal } from '../../store/cartStore'
import { perPiecePrice } from '../../lib/pricing'
import { useTranslation } from 'react-i18next'

export default function CartPage() {
  const { items, removeItem, updateQty, total, clear, hydrateTiers } = useCart()
  const { t } = useTranslation()

  // سلات قديمة أو منتجات أضيفت من البطاقات — نجيب درجات عروضها
  useEffect(() => { hydrateTiers() }, [])

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="w-32 h-32 bg-gradient-to-br from-primary/15 to-primary/5 rounded-full flex items-center justify-center mx-auto mb-6 ring-8 ring-primary/5">
            <ShoppingCart size={56} className="text-primary" />
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">{t('cart.emptyTitle')}</h2>
          <p className="text-gray-500 mb-8 leading-relaxed">{t('cart.emptySub')}<br />{t('cart.emptySub2')}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/products" className="inline-flex items-center justify-center gap-2 bg-primary text-white px-8 py-3.5 rounded-2xl font-bold shadow-lg shadow-primary/25 hover:bg-primary/90 hover:-translate-y-0.5 transition-all">
              <Package size={20} /> {t('cart.shopNow')}
            </Link>
            <Link to="/shops" className="inline-flex items-center justify-center gap-2 bg-white text-gray-700 px-8 py-3.5 rounded-2xl font-bold border-2 border-gray-200 hover:border-primary hover:text-primary transition-all">
              {t('cart.browseShops')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <ShoppingCart className="text-primary" /> {t('cart.title')}
            <span className="text-sm font-normal text-gray-500 bg-gray-100 px-3 py-1 rounded-full mr-2">
              {items.length} {t('cart.items')}
            </span>
          </h1>
          <button onClick={clear} className="text-sm text-red-500 hover:text-red-700 flex items-center gap-1 transition">
            <Trash2 size={16} /> {t('cart.clear')}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items */}
          <div className="lg:col-span-2 space-y-4">
            {items.map(item => (
              <div key={`${item.id}-${item.supplier_id}`} className="group bg-white rounded-2xl p-5 shadow-sm border border-gray-100 hover:shadow-md hover:border-gray-200 hover:-translate-y-0.5 transition-all duration-200 flex gap-4">
                <Link to={`/products/${item.id}`} className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-gray-100 shrink-0 ring-1 ring-gray-200/60">
                  <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/products/${item.id}`} className="font-bold text-gray-900 hover:text-primary transition line-clamp-2 text-base sm:text-lg leading-snug">
                      {item.name}
                    </Link>
                    <button onClick={() => removeItem(item.id)} aria-label={t('cart.remove')}
                      className="shrink-0 w-9 h-9 flex items-center justify-center text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full transition cursor-pointer">
                      <Trash2 size={17} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-1 mb-3 flex-wrap">
                    <span className="text-xs text-gray-500">{t('cart.vendor')} {item.vendor_name}</span>
                    {item.quantity > 1 && (
                      <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full" dir="ltr">× {item.quantity}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-left">
                      <span className="block text-xl font-extrabold text-gray-900 leading-tight">{lineTotal(item).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                      <span className="block text-[10px] text-gray-400" dir="ltr">≈ {perPiecePrice(lineTotal(item), item.quantity).toLocaleString('fr-DZ')} {t('common.dz')} {t('detail.perPiece')}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 border border-gray-200 rounded-full p-1 bg-gray-50/50">
                        <button onClick={() => updateQty(item.id, item.quantity - 1)} aria-label={t('cart.decrease')}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-primary hover:text-white active:scale-90 transition-all cursor-pointer">
                          <Minus size={15} />
                        </button>
                        <span className="w-9 text-center font-extrabold text-gray-900">{item.quantity}</span>
                        <button onClick={() => updateQty(item.id, item.quantity + 1)} aria-label={t('cart.increase')}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-primary hover:text-white active:scale-90 transition-all cursor-pointer">
                          <Plus size={15} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* عروض الكمية — تحت محدد الكمية مباشرة */}
                  {(item.quantity_tiers?.length ?? 0) > 0 && (
                    <div className="mt-3 pt-3 border-t border-dashed border-gray-100">
                      <div className="text-[11px] font-extrabold text-gray-400 mb-2 flex items-center gap-1">
                        <Zap size={12} className="text-primary" /> {t('cart.tiersTitle')}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.quantity_tiers!.map(t2v => {
                          const active = item.quantity === t2v.quantity
                          const label = t2v.quantity === 1 ? t('cart.piece') : t2v.quantity === 2 ? t('cart.twoPieces') : `${t2v.quantity} ${t('cart.pieces')}`
                          const savings = Number(t2v.savings)
                          return (
                            <button key={t2v.quantity} onClick={() => updateQty(item.id, t2v.quantity)}
                              className={`px-3 py-1.5 rounded-full text-xs font-extrabold border-2 transition-all ${active
                                ? 'border-primary bg-primary text-white shadow-sm'
                                : 'border-gray-200 text-gray-700 bg-white hover:border-primary hover:text-primary'}`}>
                              {label} · <span dir="ltr">{Number(t2v.price).toLocaleString('fr-DZ')}</span> {t('common.dz')}
                              {savings > 0 && !active && (
                                <span className="text-emerald-600"> · {t('cart.save')} {savings.toLocaleString('fr-DZ')}</span>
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
              <h2 className="text-lg font-bold text-gray-900 mb-6 pb-4 border-b border-gray-100 flex items-center gap-2">
                <ShoppingCart size={18} className="text-primary" /> {t('cart.summary')}
              </h2>
              <div className="space-y-3 mb-6">
                {items.map(item => (
                  <div key={item.id} className="flex justify-between text-sm text-gray-600">
                    <span className="line-clamp-1 flex-1 ml-4">{item.name} ×{item.quantity}</span>
                    <span className="font-medium shrink-0">{lineTotal(item).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-100 pt-4 mb-6 space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 flex items-center gap-1.5"><MapPin size={14} /> {t('cart.delivery')}</span>
                  <span className="text-gray-400 text-xs">{t('cart.deliveryNote')}</span>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="font-bold text-gray-900 text-lg">{t('cart.total')}</span>
                  <span className="font-extrabold text-2xl text-gray-900 tracking-tight">{total().toLocaleString('fr-DZ')} <span className="text-sm">{t('common.dz')}</span></span>
                </div>
              </div>

              <Link to="/checkout" className="w-full flex items-center justify-center gap-2 bg-gradient-to-l from-primary to-primary/85 hover:to-primary text-white py-4 rounded-2xl font-extrabold text-lg shadow-xl shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/30 active:translate-y-0">
                {t('cart.checkout')} <ArrowRight size={20} />
              </Link>
              <Link to="/products" className="block text-center mt-3 text-sm text-gray-500 hover:text-primary transition cursor-pointer">
                {t('cart.continueShopping')}
              </Link>

              {/* Trust */}
              <div className="mt-6 p-4 bg-emerald-50/70 border border-emerald-100 text-emerald-700 rounded-2xl text-sm">
                <div className="font-bold mb-1 flex items-center justify-center gap-1.5"><ShieldCheck size={16} /> {t('cart.codTitle')}</div>
                <div className="text-emerald-600 text-xs">{t('cart.codSub')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
