import { useState, useEffect } from 'react'
import { TrendingUp, Loader2, AlertCircle, Coins, BadgePercent, Truck, PiggyBank } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { StatCard } from '../../components/ui/stat-card'

interface KPI {
  sales: number
  orders_count: number
  confirmed_rate: number
  delivery_rate: number
  delivered: number
  returned: number
  net_profit: number
  expected_profit: number
  return_losses: number
  net_after_losses: number
  profit_data_complete: boolean
}
interface TopProduct { name: string; qty: number; sales: number; profit: number; profit_known: boolean }
interface WilayaRow { wilaya: string; orders: number; confirmed: number; delivered: number; returned: number; confirmed_rate: number; delivery_rate: number }
interface TimelineDay { date: string; orders: number; sales: number }

const PERIODS = [
  { key: 'month', labelKey: 'vendorRep.periodMonth' },
  { key: '30d', labelKey: 'vendorRep.period30d' },
  { key: 'year', labelKey: 'vendorRep.periodYear' },
  { key: 'all', labelKey: 'vendorRep.periodAll' },
]

const fmt = (n: number) => Number(n).toLocaleString('fr-DZ')

/** مخطط أعمدة SVG خالص — بلا مكتبات، بتلميح لكل يوم */
function SalesChart({ timeline }: { timeline: TimelineDay[] }) {
  const { t } = useTranslation()
  const W = 900, H = 210
  const max = Math.max(...timeline.map(t => t.sales), 1)
  const bw = W / timeline.length
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52" preserveAspectRatio="none">
      <line x1="0" y1={H - 20} x2={W} y2={H - 20} stroke="currentColor" className="text-gray-200" strokeWidth="1" />
      {timeline.map((d, i) => {
        const h = (d.sales / max) * (H - 44)
        const x = i * bw + 3
        return (
          <g key={d.date}>
            <rect
              x={x} y={H - 20 - Math.max(h, 3)} width={Math.max(bw - 5, 2)} height={Math.max(h, 3)} rx={3}
              className={d.sales > 0 ? 'fill-primary/75 hover:fill-primary transition-colors' : 'fill-gray-200'}
            >
              <title>{t('vendorRep.tooltip', { date: d.date, sales: `${fmt(d.sales)} ${t('common.dz')}`, orders: `${d.orders} ${t('vendorRep.ordersWord')}` })}</title>
            </rect>
            {i % 6 === 0 && (
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="fill-gray-400" style={{ fontSize: 11 }}>
                {d.date.slice(5)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

export default function VendorReportsPage() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState('month')
  const [kpi, setKpi] = useState<KPI | null>(null)
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [wilayas, setWilayas] = useState<WilayaRow[]>([])
  const [timeline, setTimeline] = useState<TimelineDay[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api.get('/vendor/reports/', { params: { period } })
      .then(res => {
        setKpi(res.data.kpi)
        setTopProducts(res.data.top_products || [])
        setWilayas(res.data.wilayas || [])
        setTimeline(res.data.timeline || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [period])

  return (
    <VendorLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="text-primary" /> {t('vendorRep.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t('vendorRep.sub')}
          </p>
        </div>

        {/* فلتر الفترة */}
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map(p => (
            <Button
              key={p.key} onClick={() => setPeriod(p.key)}
              variant={period === p.key ? 'default' : 'outline'} size="sm"
            >
              {t(p.labelKey)}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" size={32} /></div>
        ) : !kpi || kpi.orders_count === 0 ? (
          <Card>
            <CardContent className="p-10 text-center">
              <TrendingUp size={48} className="mx-auto mb-3 text-gray-300" />
              <p className="text-lg font-bold text-gray-600 mb-1">{t('vendorRep.emptyTitle')}</p>
              <p className="text-sm text-gray-400">{t('vendorRep.emptySub')}</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* تنبيه اكتمال بيانات الربح */}
            {!kpi.profit_data_complete && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm bg-amber-50 border border-amber-200 text-amber-700">
                <AlertCircle size={17} />
                {t('vendorRep.costPriceWarn', { strong: t('vendorRep.costPriceWord') })}
              </div>
            )}

            {/* بطاقات المؤشرات */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Coins} label={t('vendorRep.sales')} value={`${fmt(kpi.sales)} ${t('common.dz')}`} color="orange" />
              <StatCard
                icon={PiggyBank} label={t('vendorRep.netProfit')} color="green"
                value={`${fmt(kpi.net_profit)} ${t('common.dz')}`}
              />
              <StatCard icon={BadgePercent} label={t('vendorRep.confirmRate')} value={`${kpi.confirmed_rate}%`} color="blue" />
              <StatCard icon={Truck} label={t('vendorRep.deliveryRate')} value={`${kpi.delivery_rate}%`} color="purple" />
            </div>

            {/* تفاصيل الربح والتسليم */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4 text-sm space-y-1.5">
                  <div className="flex justify-between"><span className="text-slate-500">{t('vendorRep.expectedProfit')}</span><span className="font-bold text-slate-900">{fmt(kpi.expected_profit)} {t('common.dz')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">{t('vendorRep.realizedProfit')}</span><span className="font-bold text-emerald-600">{fmt(kpi.net_profit)} {t('common.dz')}</span></div>
                  {kpi.return_losses > 0 && (
                    <div className="flex justify-between"><span className="text-slate-500">{t('vendorRep.returnLosses')}</span><span className="font-bold text-red-500">− {fmt(kpi.return_losses)} {t('common.dz')}</span></div>
                  )}
                  <div className="flex justify-between border-t border-gray-100 pt-1.5"><span className="font-bold text-slate-800">{t('vendorRep.netAfterLosses')}</span><span className="font-extrabold text-slate-900">{fmt(kpi.net_after_losses)} {t('common.dz')}</span></div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-sm space-y-1.5">
                  <div className="flex justify-between"><span className="text-slate-500">{t('vendorRep.deliveredOrders')}</span><span className="font-bold text-emerald-600">{kpi.delivered} {t('vendorRep.ordersWord')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">{t('vendorRep.returnedOrders')}</span><span className="font-bold text-red-500">{kpi.returned} {t('vendorRep.ordersWord')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">{t('vendorRep.totalOrders')}</span><span className="font-bold text-slate-900">{kpi.orders_count}</span></div>
                </CardContent>
              </Card>
            </div>

            {/* المخطط الزمني */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold">{t('vendorRep.chartTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <SalesChart timeline={timeline} />
                <p className="text-xs text-gray-400 mt-2 text-center">{t('vendorRep.chartHint')}</p>
              </CardContent>
            </Card>

            {/* جدولا التحليل */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base font-bold">{t('vendorRep.topProducts')}</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-gray-500">
                      <tr><th className="text-right px-4 py-2.5 font-semibold">{t('vendorRep.colProduct')}</th><th className="px-3 py-2.5 font-semibold">{t('vendorRep.colQty')}</th><th className="px-3 py-2.5 font-semibold">{t('vendorRep.colSales')}</th><th className="px-3 py-2.5 font-semibold">{t('vendorRep.colProfit')}</th></tr>
                    </thead>
                    <tbody>
                      {topProducts.map(p => (
                        <tr key={p.name} className="border-t border-gray-100">
                          <td className="px-4 py-2.5 font-semibold text-gray-800 truncate max-w-36">{p.name}</td>
                          <td className="px-3 py-2.5 text-center">{p.qty}</td>
                          <td className="px-3 py-2.5 text-center font-bold">{fmt(p.sales)}</td>
                          <td className="px-3 py-2.5 text-center font-bold text-emerald-600">
                            {p.profit_known ? fmt(Math.round(p.profit)) : <span className="text-gray-300">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base font-bold">{t('vendorRep.wilayaPerf')}</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-gray-500">
                      <tr><th className="text-right px-4 py-2.5 font-semibold">{t('vendorRep.colWilaya')}</th><th className="px-2 py-2.5 font-semibold">{t('vendorRep.colOrders')}</th><th className="px-2 py-2.5 font-semibold">{t('vendorRep.colConfirmed')}</th><th className="px-2 py-2.5 font-semibold">{t('vendorRep.colDelivered')}</th><th className="px-2 py-2.5 font-semibold">{t('vendorRep.colReturned')}</th></tr>
                    </thead>
                    <tbody>
                      {wilayas.map(w => (
                        <tr key={w.wilaya} className="border-t border-gray-100">
                          <td className="px-4 py-2.5 font-semibold text-gray-800">{w.wilaya}</td>
                          <td className="px-2 py-2.5 text-center">{w.orders}</td>
                          <td className="px-2 py-2.5 text-center">{w.confirmed_rate}%</td>
                          <td className="px-2 py-2.5 text-center">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              w.delivery_rate >= 70 ? 'bg-emerald-100 text-emerald-700'
                              : w.delivery_rate >= 40 ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-600'
                            }`}>{w.delivery_rate}%</span>
                          </td>
                          <td className="px-2 py-2.5 text-center text-red-500">{w.returned}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </VendorLayout>
  )
}
