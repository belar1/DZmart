import { useState } from 'react'
import { ShoppingBag, Package, ChevronLeft, Calendar, CreditCard, X } from 'lucide-react'
import { Card, CardContent } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'
import { useTranslation } from 'react-i18next'

const MOCK_ORDERS = [
  { id: '#EB-9872', date: '2024-05-01', total: 12500, status: 'delivered', items: 3 },
  { id: '#EB-9841', date: '2024-04-15', total: 4200, status: 'processing', items: 1 },
  { id: '#EB-9710', date: '2024-03-22', total: 8500, status: 'cancelled', items: 2 },
]

const STATUS_MAP: Record<string, { key: string; variant: 'default' | 'secondary' | 'destructive' | 'success' | 'outline' }> = {
  processing: { key: 'processing', variant: 'secondary' },
  delivered: { key: 'delivered', variant: 'success' },
  cancelled: { key: 'cancelled', variant: 'destructive' },
  shipped: { key: 'shipped', variant: 'default' },
}

export default function CustomerOrdersPage() {
  const { t } = useTranslation()
  const [selectedOrder, setSelectedOrder] = useState<typeof MOCK_ORDERS[0] | null>(null)

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-foreground">{t('profile.myOrders')}</h1>
        <p className="text-muted-foreground mt-1">{t('orders.sub')}</p>
      </div>

      {MOCK_ORDERS.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={ShoppingBag}
              title={t('orders.emptyTitle')}
              description={t('orders.emptySub')}
              action={{ label: t('orders.browseProducts'), href: '/products' }}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {MOCK_ORDERS.map((order) => (
            <Card key={order.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-muted rounded-xl flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition">
                      <Package size={24} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="font-bold text-foreground">{order.id}</span>
                        <Badge variant={STATUS_MAP[order.status].variant}>
                          {t(`statuses.${STATUS_MAP[order.status].key}`)}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Calendar size={12} /> {order.date}</span>
                        <span className="flex items-center gap-1"><ShoppingBag size={12} /> {t('orders.itemsCount', { n: order.items })}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-6 border-t md:border-t-0 pt-4 md:pt-0">
                    <div className="text-left md:text-right">
                      <div className="text-xs text-muted-foreground mb-0.5">{t('orders.total')}</div>
                      <div className="font-extrabold text-primary">{order.total.toLocaleString('fr-DZ')} {t('common.dz')}</div>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() => setSelectedOrder(order)}
                      className="gap-1 text-foreground hover:text-primary"
                    >
                      {t('orders.details')} <ChevronLeft size={16} />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <Card className="w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-foreground">{t('orders.orderDetails', { id: selectedOrder.id })}</h3>
                <p className="text-xs text-muted-foreground mt-1">{t('orders.orderDate')} {selectedOrder.date}</p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => setSelectedOrder(null)}>
                <X size={20} />
              </Button>
            </div>
            <CardContent className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
              {[1, 2].map(i => (
                <div key={i} className="flex gap-4">
                  <div className="w-16 h-16 bg-muted rounded-xl"></div>
                  <div className="flex-1">
                    <div className="font-bold text-sm text-foreground">{t('orders.demoProduct')} {i}</div>
                    <div className="text-xs text-muted-foreground">{t('orders.qty')}</div>
                    <div className="text-sm font-bold text-primary mt-1">4,200 {t('common.dz')}</div>
                  </div>
                </div>
              ))}

              <div className="pt-6 border-t border-border space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t('orders.subtotal')}</span>
                  <span className="font-medium">8,400 {t('common.dz')}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t('cart.delivery')}</span>
                  <span className="text-emerald-600 font-bold">{t('orders.free')}</span>
                </div>
                <div className="flex justify-between text-lg font-extrabold pt-2 border-t border-border">
                  <span>{t('orders.total')}</span>
                  <span className="text-primary">{selectedOrder.total.toLocaleString('fr-DZ')} {t('common.dz')}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border bg-muted/30 flex items-center gap-3">
                <Package size={20} className="text-primary" />
                <div className="text-sm font-bold">{t('orders.statusNow')} {t(`statuses.${STATUS_MAP[selectedOrder.status].key}`)}</div>
              </div>
            </CardContent>
            <div className="p-6 bg-muted/50 flex gap-3">
              <Button variant="outline" onClick={() => setSelectedOrder(null)} className="flex-1">{t('orders.close')}</Button>
              <Button className="flex-1">{t('orders.trackShipment')}</Button>
            </div>
          </Card>
        </div>
      )}

      <Card className="mt-8 border-blue-200 bg-blue-50">
        <CardContent className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-blue-200">
            <CreditCard size={24} />
          </div>
          <div>
            <h4 className="font-bold text-blue-900">{t('orders.problemTitle')}</h4>
            <p className="text-sm text-blue-700 mt-0.5">{t('orders.problemSub')}</p>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
