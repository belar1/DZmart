import { useEffect, useState } from 'react'
import { Package, ShoppingBag, TrendingUp, AlertCircle, Eye, Loader2, Inbox } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { useAuth } from '../../store/authStore'
import { EmptyState } from '../../components/ui/empty-state'

interface Stats {
  total_products: number
  today_orders: number
  month_orders: number
  low_stock_count: number
  low_stock: { id: number; name: string; stock: number; alert: number }[]
  recent_orders: { id: number; customer: string; wilaya: string; product: string; price: number; status: string; date: string }[]
}

const STATUS_PILL: Record<string, { cls: string }> = {
  pending: { cls: 'bg-slate-500/25 text-slate-100 border-slate-300/30' },
  confirmed: { cls: 'bg-sky-500/15 text-sky-300 border-sky-400/30' },
  shipped: { cls: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  delivered: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' },
  returned: { cls: 'bg-orange-500/15 text-orange-300 border-orange-400/30' },
  cancelled: { cls: 'bg-red-500/15 text-red-300 border-red-400/30' },
}

export default function VendorDashboard() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/suppliers/me/stats/')
      .then(res => setStats(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <VendorLayout>
      <div className="bg-gradient-to-b from-[#1B2436] via-[#151D2E] to-[#0F1622] -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-73px)]">
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold text-white">{t('vendorDash.welcome', { name: user?.supplier_name || user?.username })} <span className="inline-block animate-[pulse_2.5s_ease-in-out_infinite] motion-reduce:animate-none">👋</span></h1>
        <p className="text-slate-400 mt-1">{t('vendorDash.welcomeSub')}</p>
        {!user?.is_approved && (
          <div className="mt-4 bg-amber-500/10 border border-amber-400/30 rounded-2xl p-4 flex items-center gap-3 text-amber-300 backdrop-blur-sm">
            <AlertCircle size={20} />
            <div>
              <div className="font-bold text-sm">{t('vendorDash.pendingApproval')}</div>
              <div className="text-xs text-orange-600 mt-0.5">{t('vendorDash.pendingApprovalSub')}</div>
            </div>
          </div>
        )}
      </div>

      {/* Stats — بطاقات زجاجية DZ MART */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { icon: Package, label: t('vendorDash.totalProducts'), value: stats?.total_products ?? '—', animate: 'animate-in fade-in slide-in-from-bottom-3 duration-500' },
          { icon: ShoppingBag, label: t('vendorDash.todayOrders'), value: stats?.today_orders ?? '—', animate: 'animate-in fade-in slide-in-from-bottom-3 duration-500 [animation-delay:80ms]' },
          { icon: TrendingUp, label: t('vendorDash.monthOrders'), value: stats?.month_orders ?? '—', animate: 'animate-in fade-in slide-in-from-bottom-3 duration-500 [animation-delay:160ms]' },
          { icon: AlertCircle, label: t('vendorDash.lowStock'), value: stats?.low_stock_count ?? '—', animate: 'animate-in fade-in slide-in-from-bottom-3 duration-500 [animation-delay:240ms]', alert: true },
        ].map(({ icon: Icon, label, value, animate, alert }) => (
          <div key={label}
            className={`relative overflow-hidden rounded-2xl bg-white/[0.06] ring-1 ring-white/10 backdrop-blur-md p-5 transition-all duration-200 hover:bg-white/[0.09] hover:ring-[#FF5E00]/40 hover:-translate-y-0.5 cursor-default motion-reduce:animate-none ${animate}`}>
            {alert && stats?.low_stock_count ? (
              <span className="absolute top-3 left-3 w-2 h-2 rounded-full bg-[#FFB25A] animate-pulse motion-reduce:animate-none" />
            ) : null}
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${alert ? 'bg-[#FFB25A]/15 text-[#FFB25A]' : 'bg-[#FF5E00]/15 text-[#FFB25A]'}`}>
              <Icon size={22} />
            </div>
            <div className="text-3xl font-extrabold text-white">{value}</div>
            <div className="text-xs text-slate-400 mt-1.5">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders — شادكن Card */}
        <div className="lg:col-span-2 rounded-2xl bg-white/[0.06] ring-1 ring-white/10 backdrop-blur-md overflow-hidden">
          <div className="flex-row items-center justify-between space-y-0 p-6 border-b border-white/10 flex">
            <h2 className="font-bold text-white flex items-center gap-2">
              <ShoppingBag size={18} className="text-[#FFB25A]" /> {t('vendorDash.recentOrders')}
            </h2>
            <Link to="/vendor/orders" className="text-sm text-[#FFB25A] hover:text-white transition-colors flex items-center gap-1 font-medium cursor-pointer">
              {t('vendorDash.viewAll')} <Eye size={14} />
            </Link>
          </div>
          <div className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5">
                  <tr>
                    <th className="text-right px-6 py-4 text-slate-400 font-semibold">#</th>
                    <th className="text-right px-6 py-4 text-slate-400 font-semibold">{t('vendorDash.colCustomer')}</th>
                    <th className="text-right px-6 py-4 text-slate-400 font-semibold">{t('vendorDash.colProduct')}</th>
                    <th className="text-right px-6 py-4 text-slate-400 font-semibold">{t('vendorDash.colPrice')}</th>
                    <th className="text-right px-6 py-4 text-slate-400 font-semibold">{t('vendorDash.colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-gray-400">
                        <Loader2 size={28} className="mx-auto animate-spin" />
                      </td>
                    </tr>
                  ) : !stats?.recent_orders.length ? (
                    <tr>
                      <td colSpan={5} className="p-0">
                        <EmptyState
                          icon={Inbox}
                          title={t('vendorDash.noOrders')}
                          description={t('vendorDash.noOrdersSub')}
                        />
                      </td>
                    </tr>
                  ) : (
                    stats.recent_orders.map(order => {
                      const s = STATUS_PILL[order.status] || STATUS_PILL.pending
                      return (
                        <tr key={order.id} className="hover:bg-white/[0.04] transition">
                          <td className="px-6 py-4 text-slate-500">#{order.id}</td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-200">{order.customer}</div>
                            <div className="text-slate-400 text-xs">{order.wilaya}</div>
                          </td>
                          <td className="px-6 py-4 text-slate-400 max-w-[150px] truncate">{order.product}</td>
                          <td className="px-6 py-4 font-bold text-[#FFB25A]">
                            {Number(order.price).toLocaleString('fr-DZ')} {t('common.dz')}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{t(`statuses.${order.status}`)}</span>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Low Stock Alert — زجاجي */}
        <div className="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 backdrop-blur-md overflow-hidden">
          <div className="flex-row items-center justify-between space-y-0 p-6 border-b border-white/10 flex">
            <h2 className="font-bold flex items-center gap-2 text-[#FFB25A]">
              <AlertCircle size={18} /> {t('vendorDash.lowStock')}
            </h2>
          </div>
          <div className="p-6 space-y-4">
            {!stats?.low_stock.length ? (
              <div className="text-center py-10 text-slate-400 text-sm">
                {t('vendorDash.allGood')}
              </div>
            ) : (
              stats.low_stock.map(item => (
                <div key={item.id} className="bg-orange-50 border border-orange-100 rounded-xl p-5">
                  <div className="font-semibold text-slate-800 text-sm mb-3">{item.name}</div>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-slate-500">{t('vendorDash.stockLeft')}</div>
                    <div className="font-bold text-orange-600">{item.stock} {t('vendorDash.piece')}</div>
                  </div>
                  <div className="w-full bg-orange-100 rounded-full h-2.5 mt-3">
                    <div
                      className="bg-orange-500 h-2.5 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (item.stock / Math.max(item.alert, 1)) * 100)}%` }}
                    ></div>
                  </div>
                </div>
              ))
            )}
            <Link
              to="/vendor/inventory"
              className="block text-center text-sm text-primary hover:underline mt-2"
            >
              {t('vendorDash.manageInventory')}
            </Link>
          </div>
        </div>
      </div>
      </div>
    </VendorLayout>
  )
}