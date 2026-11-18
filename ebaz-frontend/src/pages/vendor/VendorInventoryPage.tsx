import { useState, useEffect } from 'react'
import { Package, Search, AlertCircle, RefreshCcw, Boxes, AlertTriangle, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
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
          <h1 className="text-2xl font-extrabold text-gray-900">{t('vendorInv.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('vendorInv.sub')}</p>
        </div>
        <Button variant="outline" onClick={fetchInventory} className="gap-2">
          <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} /> {t('vendorInv.refresh')}
        </Button>
      </div>

      {/* Stats — شادكن StatCard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          icon={Boxes}
          label={t('vendorInv.totalPieces')}
          value={totalPieces.toLocaleString('fr-DZ')}
          color="blue"
        />
        <StatCard
          icon={AlertTriangle}
          label={t('vendorInv.lowStockProducts')}
          value={lowStockCount}
          color="orange"
        />
        <StatCard
          icon={XCircle}
          label={t('vendorInv.outOfStockProducts')}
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
              placeholder={t('vendorInv.searchPh')}
              className="pr-10 bg-white"
            />
          </div>
        </div>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">{t('vendorInv.colProduct')}</th>
                  <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">SKU</th>
                  <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">{t('vendorInv.colPhysical')}</th>
                  <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">{t('vendorInv.colLogical')}</th>
                  <th className="text-right px-6 py-4 text-gray-500 font-semibold uppercase tracking-wider">{t('vendorInv.colStatus')}</th>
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
                        title={t('vendorInv.emptyTitle')}
                        description={t('vendorInv.emptySub')}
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
                          <span className="text-gray-400">{t('vendorInv.piece')}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-500">{item.logical_count}</td>
                      <td className="px-6 py-4">
                        {item.physical_count <= item.alert_limit ? (
                          <Badge variant="outline" className="gap-1.5 border-orange-200 bg-orange-50 text-orange-600">
                            <AlertCircle size={14} /> {t('vendorInv.lowStock')}
                          </Badge>
                        ) : (
                          <Badge variant="success">{t('vendorInv.available')}</Badge>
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
