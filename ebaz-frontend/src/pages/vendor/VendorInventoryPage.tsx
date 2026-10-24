import { useState, useEffect } from 'react'
import { Package, Search, AlertCircle, RefreshCcw, Boxes, AlertTriangle, XCircle } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { StatCard } from '../../components/ui/stat-card'
import { Card, CardContent } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'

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

  const totalPieces = items.reduce((acc, item) => acc + (item.physical_count || 0), 0)
  const lowStockCount = items.filter(item => (item.physical_count || 0) <= (item.alert_limit || 0)).length
  const outOfStockCount = items.filter(item => (item.physical_count || 0) === 0).length

  return (
    <VendorLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">إدارة المخزون</h1>
          <p className="text-gray-500 text-sm mt-1">تتبع كميات المنتجات المتوفرة في مستودعاتك</p>
        </div>
        <Button variant="outline" onClick={fetchInventory} className="gap-2">
          <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} /> تحديث
        </Button>
      </div>

      {/* Stats — شادكن StatCard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          icon={Boxes}
          label="إجمالي القطع"
          value={totalPieces.toLocaleString('fr-DZ')}
          color="blue"
        />
        <StatCard
          icon={AlertTriangle}
          label="منتجات منخفضة المخزون"
          value={lowStockCount}
          color="orange"
        />
        <StatCard
          icon={XCircle}
          label="نفذت من المخزون"
          value={outOfStockCount}
          color="orange"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50/50">
          <div className="relative max-w-md">
            <Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث عن منتج أو SKU..."
              className="pr-10 bg-white"
            />
          </div>
        </div>

        <CardContent className="p-0">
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
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <EmptyState
                        icon={Package}
                        title="لا توجد بيانات مخزون متوفرة"
                        description="ستظهر هنا المنتجات المضافة إلى متجرك"
                      />
                    </td>
                  </tr>
                ) : (
                  filtered.map(item => (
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
                          <Badge variant="outline" className="gap-1.5 border-orange-200 bg-orange-50 text-orange-600">
                            <AlertCircle size={14} /> مخزون منخفض
                          </Badge>
                        ) : (
                          <Badge variant="success">متوفر</Badge>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </VendorLayout>
  )
}
