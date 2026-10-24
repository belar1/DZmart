import { useEffect, useState } from 'react'
import { Package, ShoppingBag, TrendingUp, AlertCircle, Eye, Loader2, Inbox } from 'lucide-react'
import { Link } from 'react-router-dom'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { useAuth } from '../../store/authStore'
import { StatCard } from '../../components/ui/stat-card'
import { Card, CardContent, CardHeader } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'

interface Stats {
  total_products: number
  today_orders: number
  month_orders: number
  low_stock_count: number
  low_stock: { id: number; name: string; stock: number; alert: number }[]
  recent_orders: { id: number; customer: string; wilaya: string; product: string; price: number; status: string; date: string }[]
}

const STATUS_MAP: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'success' | 'outline' }> = {
  pending: { label: 'في الانتظار', variant: 'outline' },
  confirmed: { label: 'مؤكد', variant: 'secondary' },
  shipped: { label: 'تم الشحن', variant: 'default' },
  delivered: { label: 'تم التسليم', variant: 'success' },
  returned: { label: 'مرتجع', variant: 'outline' },
  cancelled: { label: 'ملغي', variant: 'destructive' },
}

export default function VendorDashboard() {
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
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold text-gray-900">مرحباً، {user?.supplier_name || user?.username} 👋</h1>
        <p className="text-gray-500 mt-1">إليك ملخص نشاطك اليوم</p>
        {!user?.is_approved && (
          <div className="mt-4 bg-orange-50 border border-orange-200 rounded-xl p-4 flex items-center gap-3 text-orange-700">
            <AlertCircle size={20} />
            <div>
              <div className="font-bold text-sm">حسابك في انتظار الموافقة</div>
              <div className="text-xs text-orange-600 mt-0.5">ستتمكن من عرض منتجاتك للعملاء بعد مراجعة حسابك من قبل الإدارة</div>
            </div>
          </div>
        )}
      </div>

      {/* Stats — شادكن StatCard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={Package}
          label="إجمالي المنتجات"
          value={stats?.total_products ?? '—'}
          color="blue"
        />
        <StatCard
          icon={ShoppingBag}
          label="الطلبات اليوم"
          value={stats?.today_orders ?? '—'}
          color="green"
        />
        <StatCard
          icon={TrendingUp}
          label="الطلبات الشهر"
          value={stats?.month_orders ?? '—'}
          color="purple"
        />
        <StatCard
          icon={AlertCircle}
          label="مخزون منخفض"
          value={stats?.low_stock_count ?? '—'}
          color="orange"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders — شادكن Card */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="flex-row items-center justify-between space-y-0 p-6 border-b border-slate-100">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <ShoppingBag size={18} className="text-primary" /> آخر الطلبات
            </h2>
            <Link to="/vendor/orders" className="text-sm text-primary hover:underline flex items-center gap-1 font-medium">
              عرض الكل <Eye size={14} />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-right px-6 py-4 text-slate-500 font-semibold">#</th>
                    <th className="text-right px-6 py-4 text-slate-500 font-semibold">العميل</th>
                    <th className="text-right px-6 py-4 text-slate-500 font-semibold">المنتج</th>
                    <th className="text-right px-6 py-4 text-slate-500 font-semibold">السعر</th>
                    <th className="text-right px-6 py-4 text-slate-500 font-semibold">الحالة</th>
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
                          title="لا توجد طلبات بعد"
                          description="ستظهر الطلبات الجديدة هنا فور وصولها"
                        />
                      </td>
                    </tr>
                  ) : (
                    stats.recent_orders.map(order => {
                      const s = STATUS_MAP[order.status] || STATUS_MAP.pending
                      return (
                        <tr key={order.id} className="hover:bg-slate-50/50 transition">
                          <td className="px-6 py-4 text-slate-400">#{order.id}</td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-800">{order.customer}</div>
                            <div className="text-slate-400 text-xs">{order.wilaya}</div>
                          </td>
                          <td className="px-6 py-4 text-slate-600 max-w-[150px] truncate">{order.product}</td>
                          <td className="px-6 py-4 font-bold text-primary">
                            {Number(order.price).toLocaleString('fr-DZ')} دج
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant={s.variant}>{s.label}</Badge>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alert — شادكن Card */}
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between space-y-0 p-6 border-b border-slate-100">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 text-orange-600">
              <AlertCircle size={18} /> مخزون منخفض
            </h2>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {!stats?.low_stock.length ? (
              <div className="text-center py-10 text-slate-400 text-sm">
                كل منتجاتك متوفرة بكميات جيدة ✓
              </div>
            ) : (
              stats.low_stock.map(item => (
                <div key={item.id} className="bg-orange-50 border border-orange-100 rounded-xl p-5">
                  <div className="font-semibold text-slate-800 text-sm mb-3">{item.name}</div>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-slate-500">المخزون المتبقي</div>
                    <div className="font-bold text-orange-600">{item.stock} قطعة</div>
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
              إدارة المخزون ←
            </Link>
          </CardContent>
        </Card>
      </div>
    </VendorLayout>
  )
}