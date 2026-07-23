import { useState } from 'react'
import { CheckCircle, Clock, Package, XCircle, Eye, ChevronDown } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'

const ORDERS = [
  { id: 101, customer: 'أحمد بلقاسم', phone: '0551234567', wilaya: 'الجزائر', city: 'حيدرة', product: 'سماعة بلوتوث Pro', qty: 1, price: 4500, status: 'pending', date: '2026-04-27 14:32' },
  { id: 102, customer: 'فاطمة بن علي', phone: '0662345678', wilaya: 'وهران', city: 'سيدي مبروك', product: 'ساعة ذكية Pro', qty: 2, price: 13600, status: 'confirmed', date: '2026-04-26 09:15' },
  { id: 103, customer: 'محمد عيساوي', phone: '0773456789', wilaya: 'قسنطينة', city: 'ساقية سيدي يوسف', product: 'حقيبة جلد', qty: 1, price: 5500, status: 'shipped', date: '2026-04-25 16:44' },
  { id: 104, customer: 'سارة قاسمي', phone: '0664567890', wilaya: 'بجاية', city: 'أقبو', product: 'نظارات شمسية', qty: 1, price: 1800, status: 'delivered', date: '2026-04-24 11:20' },
  { id: 105, customer: 'يوسف مرابط', phone: '0555678901', wilaya: 'سطيف', city: 'سطيف', product: 'كاميرا ديجيتال 4K', qty: 1, price: 18000, status: 'pending', date: '2026-04-27 19:05' },
  { id: 106, customer: 'أمينة حمادي', phone: '0776789012', wilaya: 'تيزي وزو', city: 'ذراع بن خدة', product: 'عطر فرنسي', qty: 2, price: 7800, status: 'cancelled', date: '2026-04-23 08:30' },
]

const STATUS_MAP = {
  pending: { label: 'في الانتظار', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Clock },
  confirmed: { label: 'مؤكد', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: CheckCircle },
  shipped: { label: 'تم الشحن', color: 'bg-purple-100 text-purple-700 border-purple-200', icon: Package },
  delivered: { label: 'تم التسليم', color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle },
  cancelled: { label: 'ملغي', color: 'bg-red-100 text-red-700 border-red-200', icon: XCircle },
}

const TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
}

export default function VendorOrdersPage() {
  const [orders, setOrders] = useState(ORDERS)
  const [activeFilter, setActiveFilter] = useState('all')
  const [detailOrder, setDetailOrder] = useState<(typeof ORDERS)[0] | null>(null)

  const filtered = activeFilter === 'all' ? orders : orders.filter(o => o.status === activeFilter)

  const changeStatus = (id: number, newStatus: string) => {
    setOrders(orders.map(o => o.id === id ? { ...o, status: newStatus } : o))
    if (detailOrder?.id === id) setDetailOrder({ ...detailOrder, status: newStatus })
  }

  return (
    <VendorLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">الطلبات</h1>
        <p className="text-gray-500 text-sm mt-1">{orders.length} طلب إجمالي</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { key: 'all', label: 'الكل' },
          { key: 'pending', label: 'في الانتظار' },
          { key: 'confirmed', label: 'مؤكد' },
          { key: 'shipped', label: 'تم الشحن' },
          { key: 'delivered', label: 'تم التسليم' },
          { key: 'cancelled', label: 'ملغي' },
        ].map(f => (
          <button key={f.key} onClick={() => setActiveFilter(f.key)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition ${activeFilter === f.key ? 'bg-primary text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200 hover:border-primary hover:text-primary'}`}>
            {f.label} ({f.key === 'all' ? orders.length : orders.filter(o => o.status === f.key).length})
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">#</th>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">العميل</th>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">المنتج</th>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">الإجمالي</th>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">الحالة</th>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">التاريخ</th>
                <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(order => {
                const s = STATUS_MAP[order.status as keyof typeof STATUS_MAP]
                const transitions = TRANSITIONS[order.status]
                return (
                  <tr key={order.id} className="hover:bg-gray-50/50 transition">
                    <td className="px-5 py-4 text-gray-400 font-mono">#{order.id}</td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-gray-800">{order.customer}</div>
                      <div className="text-gray-400 text-xs">{order.wilaya} — {order.phone}</div>
                    </td>
                    <td className="px-5 py-4 text-gray-600 max-w-[160px]">
                      <div className="line-clamp-1">{order.product}</div>
                      <div className="text-xs text-gray-400">الكمية: {order.qty}</div>
                    </td>
                    <td className="px-5 py-4 font-bold text-primary">{order.price.toLocaleString('ar-DZ')} دج</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${s.color}`}>
                        {s.label}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-gray-400 text-xs">{order.date}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setDetailOrder(order)} className="p-1.5 hover:bg-primary/10 text-primary rounded-lg transition" title="تفاصيل">
                          <Eye size={16} />
                        </button>
                        {transitions.length > 0 && (
                          <div className="relative group">
                            <button className="flex items-center gap-1 px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg text-xs font-medium transition">
                              تغيير <ChevronDown size={12} />
                            </button>
                            <div className="absolute left-0 mt-1 bg-white rounded-xl shadow-xl border border-gray-100 z-10 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all min-w-[130px]">
                              {transitions.map(t => {
                                const ts = STATUS_MAP[t as keyof typeof STATUS_MAP]
                                return (
                                  <button key={t} onClick={() => changeStatus(order.id, t)} className={`block w-full text-right px-3 py-2 text-xs font-medium hover:bg-gray-50 transition ${ts.color.split(' ')[1]}`}>
                                    {ts.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <Package size={48} className="mx-auto mb-3 opacity-30" />
              <p>لا توجد طلبات</p>
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {detailOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setDetailOrder(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" dir="rtl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">تفاصيل الطلب #{detailOrder.id}</h2>
              <button onClick={() => setDetailOrder(null)} className="p-2 hover:bg-gray-100 rounded-xl">✕</button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['العميل', detailOrder.customer], ['الهاتف', detailOrder.phone],
                  ['الولاية', detailOrder.wilaya], ['المدينة', detailOrder.city],
                  ['المنتج', detailOrder.product], ['الكمية', String(detailOrder.qty)],
                  ['الإجمالي', `${detailOrder.price.toLocaleString('ar-DZ')} دج`], ['التاريخ', detailOrder.date],
                ].map(([k, v]) => (
                  <div key={k}><div className="text-gray-400 text-xs">{k}</div><div className="font-semibold text-gray-800 mt-0.5">{v}</div></div>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-2">
                <span className="text-gray-400">الحالة:</span>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_MAP[detailOrder.status as keyof typeof STATUS_MAP].color}`}>
                  {STATUS_MAP[detailOrder.status as keyof typeof STATUS_MAP].label}
                </span>
              </div>
              {TRANSITIONS[detailOrder.status].length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                  <span className="text-xs text-gray-500 w-full">تغيير الحالة إلى:</span>
                  {TRANSITIONS[detailOrder.status].map(t => {
                    const ts = STATUS_MAP[t as keyof typeof STATUS_MAP]
                    return (
                      <button key={t} onClick={() => changeStatus(detailOrder.id, t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition hover:opacity-80 ${ts.color}`}>
                        {ts.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </VendorLayout>
  )
}
