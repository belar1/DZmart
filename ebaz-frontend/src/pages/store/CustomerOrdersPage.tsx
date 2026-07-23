import { useState } from 'react'
import { ShoppingBag, Package, ChevronLeft, Calendar, CreditCard } from 'lucide-react'
import UserLayout from '../../components/layouts/UserLayout'

const MOCK_ORDERS = [
  { id: '#EB-9872', date: '2024-05-01', total: 12500, status: 'delivered', items: 3 },
  { id: '#EB-9841', date: '2024-04-15', total: 4200, status: 'processing', items: 1 },
  { id: '#EB-9710', date: '2024-03-22', total: 8500, status: 'cancelled', items: 2 },
]

const STATUS_MAP: Record<string, { label: string, color: string }> = {
  processing: { label: 'قيد التنفيذ', color: 'bg-blue-50 text-blue-600 border-blue-100' },
  delivered: { label: 'تم التسليم', color: 'bg-green-50 text-green-600 border-green-100' },
  cancelled: { label: 'ملغي', color: 'bg-red-50 text-red-600 border-red-100' },
  shipped: { label: 'تم الشحن', color: 'bg-orange-50 text-orange-600 border-orange-100' },
}

export default function CustomerOrdersPage() {
  const [selectedOrder, setSelectedOrder] = useState<any>(null)

  return (
    <UserLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">طلباتي</h1>
        <p className="text-gray-500 mt-1">تابع حالة مشترياتك وتاريخ طلباتك</p>
      </div>

      <div className="space-y-4">
        {MOCK_ORDERS.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
            <ShoppingBag size={48} className="mx-auto text-gray-200 mb-4" />
            <h3 className="text-lg font-bold text-gray-400">لا توجد طلبات بعد</h3>
            <button className="mt-4 text-primary font-bold hover:underline">ابدأ التسوق الآن</button>
          </div>
        ) : (
          MOCK_ORDERS.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition group">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 group-hover:bg-primary/5 group-hover:text-primary transition">
                    <Package size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-gray-900">{order.id}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_MAP[order.status].color}`}>
                        {STATUS_MAP[order.status].label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                      <span className="flex items-center gap-1"><Calendar size={12} /> {order.date}</span>
                      <span className="flex items-center gap-1"><ShoppingBag size={12} /> {order.items} منتجات</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-6 border-t md:border-t-0 pt-4 md:pt-0">
                  <div className="text-left md:text-right">
                    <div className="text-xs text-gray-400 mb-0.5">الإجمالي</div>
                    <div className="font-extrabold text-primary">{order.total.toLocaleString()} دج</div>
                  </div>
                  <button onClick={() => setSelectedOrder(order)} className="flex items-center gap-1 text-sm font-bold text-gray-700 hover:text-primary transition">
                    التفاصيل <ChevronLeft size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900">تفاصيل الطلب {selectedOrder.id}</h3>
                <p className="text-xs text-gray-400 mt-1">تاريخ الطلب: {selectedOrder.date}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="p-2 hover:bg-gray-100 rounded-full transition">
                <ChevronLeft size={24} className="rotate-180" />
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto">
              <div className="space-y-4">
                {[1, 2].map(i => (
                  <div key={i} className="flex gap-4">
                    <div className="w-16 h-16 bg-gray-100 rounded-xl"></div>
                    <div className="flex-1">
                      <div className="font-bold text-sm text-gray-900">اسم المنتج التجريبي {i}</div>
                      <div className="text-xs text-gray-400">الكمية: 1</div>
                      <div className="text-sm font-bold text-primary mt-1">4,200 دج</div>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-8 pt-6 border-t border-gray-100 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">المجموع الفرعي</span>
                  <span className="font-medium">8,400 دج</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">التوصيل</span>
                  <span className="text-green-600 font-bold">مجاني</span>
                </div>
                <div className="flex justify-between text-lg font-extrabold pt-2 border-t border-gray-50">
                  <span>الإجمالي</span>
                  <span className="text-primary">{selectedOrder.total.toLocaleString()} دج</span>
                </div>
              </div>

              <div className={`mt-6 p-4 rounded-2xl border flex items-center gap-3 ${STATUS_MAP[selectedOrder.status].color}`}>
                <Package size={20} />
                <div className="text-sm font-bold">حالة الطلب الآن: {STATUS_MAP[selectedOrder.status].label}</div>
              </div>
            </div>
            <div className="p-6 bg-gray-50 flex gap-3">
              <button onClick={() => setSelectedOrder(null)} className="flex-1 bg-white border border-gray-200 py-3 rounded-xl font-bold text-gray-700 hover:bg-gray-100 transition">إغلاق</button>
              <button className="flex-1 bg-primary text-white py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition">تتبع الشحنة</button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 bg-blue-50 rounded-2xl p-6 border border-blue-100 flex items-center gap-4">
        <div className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-blue-200">
          <CreditCard size={24} />
        </div>
        <div>
          <h4 className="font-bold text-blue-900">هل تواجه مشكلة في طلبك؟</h4>
          <p className="text-sm text-blue-700 mt-0.5">يمكنك دائماً التواصل مع خدمة العملاء أو البائع مباشرة للاستفسار عن حالة التوصيل.</p>
        </div>
      </div>
    </UserLayout>
  )
}
