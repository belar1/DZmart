import { useEffect, useState, useCallback } from 'react'
import {
  ShoppingCart, Phone, Trash2, CheckCircle, MessageCircle, Search, Loader2,
  Clock, Coins, UserCheck, Package, MapPin, Truck, Home, Building2, RefreshCcw,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Badge } from '../../components/ui/badge'
import { StatCard } from '../../components/ui/stat-card'
import { EmptyState } from '../../components/ui/empty-state'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '../../components/ui/dialog'
import { ALGERIA_CITIES } from '../../lib/algeria_cities'
import { useGeoLabel } from '../../lib/geo'

interface AbandonedItem {
  product_id: number
  supplier_id: number
  name: string
  quantity: number
  unit_price: number
}

interface AbandonedRecord {
  id: number
  customer_name: string
  phone: string
  wilaya: string
  commune: string
  address: string
  delivery_type: 'home' | 'desk'
  items: AbandonedItem[]
  total_value: number
  status: 'pending' | 'contacted'
  is_abandoned: boolean
  created_on: string
  modified_on: string
}

interface Stats {
  abandoned_count: number
  contacted_count: number
  lost_value: number
  abandoned_after_minutes: number
}

function timeAgo(iso: string, t: (k: string, o?: Record<string, unknown>) => string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return t('vendorAband.now')
  if (mins < 60) return t('vendorAband.minsAgo', { n: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t('vendorAband.hoursAgo', { n: hours })
  return t('vendorAband.daysAgo', { n: Math.floor(hours / 24) })
}

function itemsSummary(items: AbandonedItem[], t: (k: string, o?: Record<string, unknown>) => string): string {
  if (!items || items.length === 0) return '—'
  const first = items[0]
  const rest = items.length - 1
  return rest > 0 ? `${first.name} ${t('vendorAband.plusProducts', { n: rest })}` : first.name
}

/** whatsapp:// يفتح تطبيق واتساب بنص جاهز — الرقم بصيغة دولية بدون + */
function waLink(phone: string, name: string, items: AbandonedItem[]): string {
  const intl = '213' + phone.replace(/\D/g, '').replace(/^0/, '')
  const first = items?.[0]?.name
  const msg = first
    ? `مرحباً ${name || ''}، لاحظنا أنك أردت طلب: ${first}. هل ما زلت مهتماً؟`
    : `مرحباً ${name || ''}، تواصلك معنا بخصوص طلبك.`
  return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`
}

export default function VendorAbandonedPage() {
  const { t } = useTranslation()
  const geoLabel = useGeoLabel()
  const [records, setRecords] = useState<AbandonedRecord[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actingId, setActingId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AbandonedRecord | null>(null)

  // نموذج التحويل لطلب
  const [confirmTarget, setConfirmTarget] = useState<AbandonedRecord | null>(null)
  const [confirmForm, setConfirmForm] = useState({
    customer_name: '', phone: '', wilaya: '', commune: '', address: '', delivery_type: 'home' as 'home' | 'desk',
  })
  const [confirmQty, setConfirmQty] = useState<Record<number, number>>({})
  const [placing, setPlacing] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    api.get('/vendor/abandoned/', { params: search.trim() ? { search: search.trim() } : {} })
      .then(res => {
        setRecords(res.data.records || [])
        setStats(res.data.stats)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [search])

  useEffect(() => { load() }, [load])

  const act = async (record: AbandonedRecord, action: 'contact' | 'delete' | 'converted', extra?: object) => {
    setActingId(record.id)
    try {
      await api.post(`/vendor/abandoned/${record.id}/action/`, { action, ...extra })
      setDeleteTarget(null)
      load()
    } catch {
      alert(t('vendorAband.actionError'))
    } finally {
      setActingId(null)
    }
  }

  const openConfirmDialog = (r: AbandonedRecord) => {
    setConfirmTarget(r)
    setFormError('')
    setConfirmForm({
      customer_name: r.customer_name,
      phone: r.phone,
      wilaya: r.wilaya,
      commune: r.commune,
      address: r.address,
      delivery_type: r.delivery_type,
    })
    setConfirmQty(Object.fromEntries((r.items || []).map(i => [i.product_id, i.quantity])))
  }

  const submitConvertedOrder = async () => {
    if (!confirmTarget) return
    // صيغة شركات التوصيل: 10 أرقام محلية تبدأ بـ 05/06/07
    if (!/^0[5-7]\d{8}$/.test(confirmForm.phone.replace(/\D/g, ''))) {
      setFormError(t('vendorAband.phoneError'))
      return
    }
    if (!confirmForm.wilaya || !confirmForm.commune) {
      setFormError(t('vendorAband.wilayaError'))
      return
    }
    if (confirmForm.delivery_type === 'home' && !confirmForm.address.trim()) {
      setFormError(t('vendorAband.addressError'))
      return
    }
    const lines = (confirmTarget.items || []).map(i => ({
      product_id: i.product_id,
      supplier_id: i.supplier_id,
      quantity: confirmQty[i.product_id] ?? i.quantity,
    }))
    setPlacing(true)
    try {
      const res = await api.post('/orders/', {
        shipping_address: confirmForm.delivery_type === 'desk'
          ? `استلام من مكتب — ${confirmForm.commune}` : confirmForm.address,
        shipping_city: confirmForm.commune,
        shipping_wilaya: confirmForm.wilaya,
        shipping_phone: confirmForm.phone,
        delivery_type: confirmForm.delivery_type,
        customer_notes: `طلب مؤكد هاتفياً من سلة مهجورة #${confirmTarget.id}`,
        lines,
      })
      await act(confirmTarget, 'converted', { order_id: res.data.id })
      setConfirmTarget(null)
    } catch (err) {
      const d = (err as { response?: { data?: unknown } })?.response?.data
      let msg = ''
      if (typeof d === 'string') msg = d
      else if (d && typeof d === 'object') {
        msg = Object.entries(d as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('، ') : v}`).join(' | ')
      }
      setFormError(t('vendorAband.orderError') + (msg ? ': ' + msg : ' — ' + t('vendorAband.actionError')))
    } finally {
      setPlacing(false)
    }
  }

  return (
    <VendorLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <ShoppingCart className="text-primary" /> {t('vendorAband.title')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {t('vendorAband.sub')}
              {stats && <> {t('vendorAband.abandonedAfter', { n: stats.abandoned_after_minutes })}</>}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} /> {t('vendorAband.refresh')}
          </Button>
        </div>

        {/* الإحصاءات */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard icon={ShoppingCart} label={t('vendorAband.statWaiting')} value={stats.abandoned_count} color="orange" />
            <StatCard icon={UserCheck} label={t('vendorAband.statContacted')} value={stats.contacted_count} color="green" />
            <StatCard icon={Coins} label={t('vendorAband.statLost')} value={`${Number(stats.lost_value).toLocaleString('fr-DZ')} ${t('common.dz')}`} color="purple" />
          </div>
        )}

        {/* البحث */}
        <div className="relative max-w-sm">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('vendorAband.searchPh')}
            className="pr-9"
          />
        </div>

        {/* القائمة */}
        {loading ? (
          <div className="flex justify-center py-16 text-slate-400">
            <Loader2 className="animate-spin" size={32} />
          </div>
        ) : records.length === 0 ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={ShoppingCart}
                title={search ? t('vendorAband.noMatch') : t('vendorAband.emptyTitle')}
                description={search ? t('vendorAband.noMatchSub') : t('vendorAband.emptySub')}
              />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {records.map(r => (
              <Card key={r.id} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    {/* الزبون */}
                    <div className="min-w-48">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{r.customer_name || t('vendorAband.noName')}</span>
                        {r.is_abandoned ? (
                          <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">{t('vendorAband.badgeAbandoned')}</Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200">{t('vendorAband.badgeNew')}</Badge>
                        )}
                        {r.status === 'contacted' && (
                          <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">{t('vendorAband.badgeContacted')}</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-sm">
                        {r.phone ? (
                          <a href={`tel:${r.phone}`} dir="ltr" className="font-mono text-slate-700 hover:text-primary font-semibold">
                            {r.phone}
                          </a>
                        ) : <span className="text-slate-400">{t('vendorAband.noPhone')}</span>}
                        <span className="text-slate-400 text-xs flex items-center gap-1">
                          <Clock size={12} /> {timeAgo(r.modified_on, t)}
                        </span>
                      </div>
                    </div>

                    {/* المنتجات */}
                    <div className="min-w-56 flex-1">
                      <div className="flex items-center gap-1.5 text-sm text-slate-700">
                        <Package size={14} className="text-slate-400 shrink-0" />
                        <span className="truncate">{itemsSummary(r.items, t)}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500">
                        {r.wilaya && (
                          <span className="flex items-center gap-1"><MapPin size={12} /> {geoLabel(r.wilaya)}{r.commune ? ` — ${geoLabel(r.commune)}` : ''}</span>
                        )}
                        <span className="flex items-center gap-1">
                          {r.delivery_type === 'desk' ? <><Building2 size={12} /> {t('vendorAband.desk')}</> : <><Home size={12} /> {t('vendorAband.home')}</>}
                        </span>
                        <span className="font-bold text-slate-700">{Number(r.total_value).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                      </div>
                    </div>

                    {/* الإجراءات */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {r.phone && (
                        <>
                          <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <a href={waLink(r.phone, r.customer_name, r.items)} target="_blank" rel="noreferrer">
                              <MessageCircle size={15} /> {t('vendorAband.whatsapp')}
                            </a>
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={`tel:${r.phone}`}><Phone size={15} /> {t('vendorAband.call')}</a>
                          </Button>
                        </>
                      )}
                      <Button size="sm" onClick={() => openConfirmDialog(r)} disabled={!r.phone || (r.items || []).length === 0}>
                        <CheckCircle size={15} /> {t('vendorAband.confirmedOrder')}
                      </Button>
                      {r.status === 'pending' && (
                        <Button size="sm" variant="secondary" onClick={() => act(r, 'contact')} disabled={actingId === r.id}>
                          <Phone size={15} /> {t('vendorAband.markContacted')}
                        </Button>
                      )}
                      <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(r)} disabled={actingId === r.id}>
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* تأكيد الحذف */}
      <Dialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('vendorAband.deleteTitle')}</DialogTitle>
            <DialogDescription>
              {t('vendorAband.deleteDesc', { name: deleteTarget?.customer_name || '', phone: deleteTarget?.phone })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>{t('vendorAband.back')}</Button>
            <Button variant="destructive" disabled={actingId !== null}
              onClick={() => deleteTarget && act(deleteTarget, 'delete')}>
              {t('vendorAband.deleteForever')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تحويل لطلب — نموذج معبأ قابل للتعديل بالكامل */}
      <Dialog open={!!confirmTarget} onOpenChange={open => !open && setConfirmTarget(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="text-emerald-600" size={20} /> {t('vendorAband.confirmTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('vendorAband.confirmDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* المنتجات والكميات */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">{t('vendorAband.labelProducts')}</label>
              {(confirmTarget?.items || []).map(i => (
                <div key={i.product_id} className="flex items-center justify-between gap-3 bg-slate-50 rounded-xl px-3 py-2.5">
                  <span className="text-sm text-slate-800 truncate flex-1">{i.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-slate-500">× {Number(i.unit_price).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                    <Input
                      type="number" min={1} max={999}
                      value={confirmQty[i.product_id] ?? i.quantity}
                      onChange={e => setConfirmQty({ ...confirmQty, [i.product_id]: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-20 h-9 text-center"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* بيانات الزبون */}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-sm font-medium text-slate-700 mb-1 block">{t('vendorAband.labelFullName')}</label>
                <Input value={confirmForm.customer_name}
                  onChange={e => setConfirmForm({ ...confirmForm, customer_name: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">{t('vendorAband.labelPhone')}</label>
                <Input dir="ltr" inputMode="numeric" className="text-left font-mono"
                  value={confirmForm.phone}
                  onChange={e => setConfirmForm({ ...confirmForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">{t('vendorAband.labelDeliveryType')}</label>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant={confirmForm.delivery_type === 'home' ? 'default' : 'outline'}
                    className="flex-1" onClick={() => setConfirmForm({ ...confirmForm, delivery_type: 'home' })}>
                    <Truck size={14} /> {t('vendorAband.home')}
                  </Button>
                  <Button type="button" size="sm" variant={confirmForm.delivery_type === 'desk' ? 'default' : 'outline'}
                    className="flex-1" onClick={() => setConfirmForm({ ...confirmForm, delivery_type: 'desk' })}>
                    <Building2 size={14} /> {t('vendorAband.desk')}
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">{t('vendorAband.labelWilaya')}</label>
                <select
                  value={confirmForm.wilaya}
                  onChange={e => setConfirmForm({ ...confirmForm, wilaya: e.target.value, commune: '' })}
                  className="w-full h-10 rounded-md border border-input bg-transparent px-3 py-2 text-sm">
                  <option value="">{t('vendorAband.chooseWilaya')}</option>
                  {Object.keys(ALGERIA_CITIES).map(w => <option key={w} value={w}>{geoLabel(w)}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">{t('vendorAband.labelCommune')}</label>
                <select
                  value={confirmForm.commune}
                  onChange={e => setConfirmForm({ ...confirmForm, commune: e.target.value })}
                  disabled={!confirmForm.wilaya}
                  className="w-full h-10 rounded-md border border-input bg-transparent px-3 py-2 text-sm disabled:text-slate-400">
                  <option value="">{t('vendorAband.chooseCommune')}</option>
                  {confirmForm.wilaya && ALGERIA_CITIES[confirmForm.wilaya]?.map(c => <option key={c} value={c}>{geoLabel(c)}</option>)}
                </select>
              </div>
              {confirmForm.delivery_type === 'home' && (
                <div className="col-span-2">
                  <label className="text-sm font-medium text-slate-700 mb-1 block">{t('vendorAband.labelAddress')}</label>
                  <Input value={confirmForm.address}
                    onChange={e => setConfirmForm({ ...confirmForm, address: e.target.value })}
                    placeholder={t('vendorAband.addressPh')} />
                </div>
              )}
            </div>

            {formError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{formError}</p>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmTarget(null)}>{t('vendorAband.back')}</Button>
            <Button onClick={submitConvertedOrder} disabled={placing}>
              {placing
                ? <><Loader2 size={16} className="animate-spin" /> {t('vendorAband.confirming')}</>
                : <><CheckCircle size={16} /> {t('vendorAband.confirmOrder')}</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </VendorLayout>
  )
}
