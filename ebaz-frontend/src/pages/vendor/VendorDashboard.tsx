import { Package, ShoppingBag, TrendingUp, AlertCircle, Eye, CheckCircle, Clock, XCircle } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import { useAuth } from '../../store/authStore'

const STATS = [
  { label: 'إجمالي المنتجات', value: '24', icon: Package, color: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-600' },
  { label: 'الطلبات اليوم', value: '7', icon: ShoppingBag, color: 'bg-green-500', light: 'bg-green-50', text: 'text-green-600' },
  { label: 'الطلبات الشهر', value: '142', icon: TrendingUp, color: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-600' },
  { label: 'مخزون منخفض', value: '3', icon: AlertCircle, color: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-600' },
]

const RECENT_ORDERS = [
  { id: 1, customer: 'أحمد بلقاسم', wilaya: 'الجزائر', product: 'سماعة بلوتوث Pro', price: 4500, status: 'pending', date: '2026-04-27' },
  { id: 2, customer: 'فاطمة بن علي', wilaya: 'وهران', product: 'ساعة ذكية Pro', price: 6800, status: 'confirmed', date: '2026-04-26' },
  { id: 3, customer: 'محمد عيساوي', wilaya: 'قسنطينة', product: 'حقيبة جلد', price: 5500, status: 'shipped', date: '2026-04-25' },
  { id: 4, customer: 'سارة قاسمي', wilaya: 'بجاية', product: 'نظارات شمسية', price: 1800, status: 'delivered', date: '2026-04-24' },
  { id: 5, customer: 'يوسف مرابط', wilaya: 'سطيف', product: 'عطر فرنسي', price: 3900, status: 'pending', date: '2026-04-27' },
]

const STATUS_MAP = {
  pending: { label: 'في الانتظار', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  confirmed: { label: 'مؤكد', color: 'bg-blue-100 text-blue-700', icon: CheckCircle },
  shipped: { label: 'تم الشحن', color: 'bg-purple-100 text-purple-700', icon: Package },
  delivered: { label: 'تم التسليم', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  cancelled: { label: 'ملغي', color: 'bg-red-100 text-red-700', icon: XCircle },
}

const LOW_STOCK = [
  { id: 1, name: 'كاميرا ديجيتال 4K', stock: 2, alert: 5 },
  { id: 2, name: 'نظارات شمسية فاخرة', stock: 4, alert: 5 },
  { id: 3, name: 'ساعة ذكية Pro', stock: 3, alert: 5 },
]

export default function VendorDashboard() {
  const { user } = useAuth()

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

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {STATS.map(({ label, value, icon: Icon, light, text }) => (
          <div key={label} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className={`w-12 h-12 ${light} rounded-xl flex items-center justify-center mb-3`}>
              <Icon size={24} className={text} />
            </div>
            <div className="text-3xl font-extrabold text-gray-900">{value}</div>
            <div className="text-sm text-gray-500 mt-1">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-gray-100">
            <h2 className="font-bold text-gray-900 flex items-center gap-2"><ShoppingBag size={18} className="text-primary" /> آخر الطلبات</h2>
            <a href="/vendor/orders" className="text-sm text-primary hover:underline flex items-center gap-1">عرض الكل <Eye size={14} /></a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-right px-5 py-3 text-gray-500 font-medium">#</th>
                  <th className="text-right px-5 py-3 text-gray-500 font-medium">العميل</th>
                  <th className="text-right px-5 py-3 text-gray-500 font-medium">المنتج</th>
                  <th className="text-right px-5 py-3 text-gray-500 font-medium">السعر</th>
                  <th className="text-right px-5 py-3 text-gray-500 font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {RECENT_ORDERS.map(order => {
                  const s = STATUS_MAP[order.status as keyof typeof STATUS_MAP]
                  return (
                    <tr key={order.id} className="hover:bg-gray-50/50 transition">
                      <td className="px-5 py-3 text-gray-400">#{order.id}</td>
                      <td className="px-5 py-3">
                        <div className="font-semibold text-gray-800">{order.customer}</div>
                        <div className="text-gray-400 text-xs">{order.wilaya}</div>
                      </td>
                      <td className="px-5 py-3 text-gray-600 max-w-[150px] truncate">{order.product}</td>
                      <td className="px-5 py-3 font-bold text-primary">{order.price.toLocaleString('ar-DZ')} دج</td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${s.color}`}>
                          {s.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Alert */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-gray-100">
            <h2 className="font-bold text-gray-900 flex items-center gap-2 text-orange-600"><AlertCircle size={18} /> مخزون منخفض</h2>
          </div>
          <div className="p-4 space-y-3">
            {LOW_STOCK.map(item => (
              <div key={item.id} className="bg-orange-50 border border-orange-100 rounded-xl p-4">
                <div className="font-semibold text-gray-800 text-sm mb-2">{item.name}</div>
                <div className="flex items-center justify-between">
                  <div className="text-xs text-gray-500">المخزون المتبقي</div>
                  <div className="font-bold text-orange-600">{item.stock} قطعة</div>
                </div>
                <div className="w-full bg-orange-100 rounded-full h-2 mt-2">
                  <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${(item.stock / item.alert) * 100}%` }}></div>
                </div>
              </div>
            ))}
            <a href="/vendor/inventory" className="block text-center text-sm text-primary hover:underline mt-2">إدارة المخزون ←</a>
          </div>
        </div>
      </div>
    </VendorLayout>
  )
}
