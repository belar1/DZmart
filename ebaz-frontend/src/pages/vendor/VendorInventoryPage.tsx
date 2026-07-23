import { useState, useEffect } from 'react'
import { Package, Search, AlertCircle, RefreshCcw } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'

interface InventoryItem {
  id: number
  product_name: string
  sku: string
  physical_count: number
  logical_count: number
  alert_limit: number
  selling_price: string
}

export default function VendorInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchInventory()
  }, [])

  const fetchInventory = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/supplied-products/')
      setItems(data.results || data)
    } catch (err) {
      console.error('Error fetching inventory:', err)
    } finally {
      setLoading(false)
    }
  }

  const filtered = items.filter(item => 
    item.product_name?.toLowerCase().includes(search.toLowerCase()) || 
    item.sku?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <VendorLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">إدارة المخزون</h1>
          <p className="text-gray-500 text-sm mt-1">تتبع كميات المنتجات المتوفرة في مستودعاتك</p>
        </div>
        <button onClick={fetchInventory} className="flex items-center gap-2 bg-white border border-gray-200 text-gray-600 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition">
          <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} /> تحديث
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 mb-1">إجمالي القطع</div>
          <div className="text-3xl font-extrabold text-gray-900">
            {items.reduce((acc, item) => acc + (item.physical_count || 0), 0)}
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 mb-1">منتجات منخفضة المخزون</div>
          <div className="text-3xl font-extrabold text-orange-500">
            {items.filter(item => (item.physical_count || 0) <= (item.alert_limit || 0)).length}
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 mb-1">نفذت من المخزون</div>
          <div className="text-3xl font-extrabold text-red-500">
            {items.filter(item => (item.physical_count || 0) === 0).length}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50/50">
          <div className="relative max-w-md">
            <input 
              type="text" 
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث عن منتج أو SKU..."
              className="w-full pr-10 pl-4 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-primary transition text-sm" 
            />
            <Search size={18} className="absolute right-3 top-2.5 text-gray-400" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">المنتج</th>
                <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">SKU</th>
                <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">الكمية الفعلية</th>
                <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">الكمية المنطقية</th>
                <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={5} className="px-6 py-4 h-16 bg-gray-50/20"></td>
                  </tr>
                ))
              ) : filtered.map(item => (
                <tr key={item.id} className="hover:bg-gray-50 transition">
                  <td className="px-6 py-4 font-bold text-gray-900">{item.product_name}</td>
                  <td className="px-6 py-4 text-gray-500 font-mono text-xs">{item.sku}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-extrabold">{item.physical_count}</span>
                      <span className="text-gray-400">قطعة</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-500">{item.logical_count}</td>
                  <td className="px-6 py-4">
                    {item.physical_count <= item.alert_limit ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-600 border border-orange-100">
                        <AlertCircle size={14} /> مخزون منخفض
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-green-50 text-green-600 border border-green-100">
                        متوفر
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center text-gray-400">
                    <Package size={48} className="mx-auto mb-3 opacity-20" />
                    لا توجد بيانات مخزون متوفرة
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </VendorLayout>
  )
}
