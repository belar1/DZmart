import { useEffect, useState } from 'react'
import { CheckCircle, Clock, Package, XCircle, Eye, ChevronDown, Printer, Truck, Loader2, RotateCcw, RefreshCcw, Pencil, Inbox, Users, FileDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/authStore'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { EmptyState } from '../../components/ui/empty-state'

interface OrderLine {
  product_name: string
  quantity: number
  unit_price: string
}

interface Shipment {
  tracking_id: string
  provider_id: string
  provider_name: string
  delivery_type: string
  has_label: boolean
}

interface VendorOrder {
  id: number
  status: string
  customer_name: string
  shipping_address: string
  shipping_city: string
  shipping_wilaya: string
  shipping_phone: string
  delivery_type: string
  delivery_price: string
  customer_notes: string
  total_price: string
  carrier_deduction?: number | null
  created_on: string
  lines: OrderLine[]
  shipment: Shipment | null
  assigned_to?: number | null
  assigned_to_name?: string | null
}

interface DeliveryProviderInfo {
  provider_id: string
  name: string
  is_enabled: boolean
  is_configured: boolean
}

type StatusVariant = 'default' | 'secondary' | 'destructive' | 'success' | 'outline'

const STATUS_MAP: Record<string, { key: string; variant: StatusVariant; icon: typeof Clock; pill: string }> = {
  pending:   { key: 'pending',   variant: 'outline',     icon: Clock,      pill: 'bg-slate-500/25 text-slate-100 border-slate-300/30' },
  confirmed: { key: 'confirmed', variant: 'secondary',    icon: CheckCircle, pill: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
  shipped:   { key: 'shipped',   variant: 'default',      icon: Package,    pill: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  delivered: { key: 'delivered', variant: 'success',      icon: CheckCircle, pill: 'bg-emerald-500/35 text-emerald-200 border-emerald-300/60 font-bold' },
  returned:  { key: 'returned',  variant: 'outline',      icon: RotateCcw,  pill: 'bg-orange-500/15 text-orange-300 border-orange-400/30' },
  cancelled: { key: 'cancelled', variant: 'destructive',  icon: XCircle,    pill: 'bg-red-500/15 text-red-300 border-red-400/30' },
}

const TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  // «تم الشحن» لا تُختار يدوياً — تأتي حصراً من زر «شحن» الذي ينشئ الشحنة برقم تتبع
  confirmed: ['cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: [],
  // العميل قد يلغي ثم يتراجع — البائع يعيد التأكيد بعد الاتصال به
  cancelled: ['confirmed'],
  returned: [],
}

function formatDate(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function VendorOrdersPage() {
  const { t } = useTranslation()
  const [orders, setOrders] = useState<VendorOrder[]>([])
  const [providers, setProviders] = useState<DeliveryProviderInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [activeFilter, setActiveFilter] = useState('all')
  const [detailOrder, setDetailOrder] = useState<VendorOrder | null>(null)
  const [shipTarget, setShipTarget] = useState<VendorOrder | null>(null)
  const [shipProvider, setShipProvider] = useState('')
  const [shipType, setShipType] = useState<'home' | 'desk'>('home')
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)

  // تصدير الطلبات إكسل — التحديد اليدوي يتقدم على فلتر الحالة
  const exportExcel = async () => {
    setExporting(true)
    try {
      const params: Record<string, string> = {}
      if (selectedIds.size > 0) {
        params.ids = [...selectedIds].join(',')
      } else if (activeFilter !== 'all') {
        params.status = activeFilter
      }
      const res = await api.get('/suppliers/me/orders/export/', {
        params,
        responseType: 'blob',
      })
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `DZMART-orders-${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      alert(t('vendorOrd.exportError'))
    } finally {
      setExporting(false)
    }
  }
  const [pendingApproval, setPendingApproval] = useState(false)
  // قائمة تغيير الحالة — موضع ثابت على الشاشة كي لا تقصّها حاوية الجدول
  const [statusMenu, setStatusMenu] = useState<{ id: number; top: number; left: number } | null>(null)
  const [syncingId, setSyncingId] = useState(0)
  // تعديل بيانات توصيل الطلب من بطاقة التفاصيل
  const [editingShipping, setEditingShipping] = useState(false)
  // تعليم الطلبات (الطباعة الجماعية + التعيين للمساعدين) — للبائع فقط
  const isVendorUser = useAuth(s => s.isVendor())
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [team, setTeam] = useState<Array<{ user_id: number; name: string; role: string; is_active: boolean }>>([])
  const [assignMenuOpen, setAssignMenuOpen] = useState(false)
  const [shipForm, setShipForm] = useState({ shipping_phone: '', shipping_address: '', shipping_city: '', shipping_wilaya: '', delivery_type: 'home', delivery_price: '', customer_notes: '' })

  const openEditShipping = () => {
    if (!detailOrder) return
    setShipForm({
      shipping_phone: detailOrder.shipping_phone,
      shipping_address: detailOrder.shipping_address,
      shipping_city: detailOrder.shipping_city,
      shipping_wilaya: detailOrder.shipping_wilaya,
      delivery_type: detailOrder.delivery_type || 'home',
      delivery_price: String(detailOrder.delivery_price ?? '0'),
      customer_notes: detailOrder.customer_notes || '',
    })
    setEditingShipping(true)
  }

  const saveShipping = async () => {
    if (!detailOrder) return
    setBusy(true)
    try {
      const { data } = await api.post(`/orders/${detailOrder.id}/update-shipping/`, shipForm)
      const updated: VendorOrder = { ...detailOrder, ...data }
      setDetailOrder(updated)
      setOrders(orders.map(o => o.id === updated.id ? updated : o))
      setEditingShipping(false)
      // Push the same edits to the carrier (works only before their lock).
      let carrierNote = ''
      try {
        await api.post(`/vendor/orders/${detailOrder.id}/update-shipment/`, {
          phone: shipForm.shipping_phone,
          address: shipForm.shipping_address,
          commune: shipForm.shipping_city,
        })
        carrierNote = t('vendorOrd.carrierPushed')
      } catch (carrierErr: unknown) {
        const ce = carrierErr as { response?: { data?: { error?: string; details?: string } } }
        carrierNote = t('vendorOrd.carrierNotPushed') + (ce.response?.data?.details || ce.response?.data?.error || t('vendorOrd.carrierLocked')) + ')'
      }
      setMessage({ type: 'success', text: t('vendorOrd.updatedOrder', { id: updated.id, note: carrierNote }) })
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({ type: 'error', text: e.response?.data?.error || t('vendorOrd.saveFailed') })
    } finally {
      setBusy(false)
    }
  }

  // تحديث حالة طلب مشحون من شركة التوصيل (تسليم / إرجاع)
  const syncOrder = async (id: number) => {
    setSyncingId(id)
    try {
      const { data } = await api.post(`/vendor/orders/${id}/sync/`)
      setOrders(orders.map(o => o.id === id ? { ...o, status: data.order_status } : o))
      if (detailOrder?.id === id) setDetailOrder({ ...detailOrder, status: data.order_status })
      setMessage(data.changed
        ? { type: 'success', text: t('vendorOrd.updatedStatus', { id, status: STATUS_MAP[data.order_status as keyof typeof STATUS_MAP] ? t(`statuses.${data.order_status}`) : data.order_status }) }
        : { type: 'success', text: t('vendorOrd.stillOnWay', { id }) })
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({ type: 'error', text: e.response?.data?.error || t('vendorOrd.syncFail') })
    } finally {
      setSyncingId(0)
    }
  }

  // مزامنة كل الشحنات الجارية دفعة واحدة
  const syncAll = async () => {
    setBusy(true)
    try {
      const { data } = await api.post('/vendor/orders/sync-all/')
      setMessage({
        type: 'success',
        text: t('vendorOrd.syncAllMsg', { checked: data.checked, delivered: data.delivered || 0, returned: data.returned || 0, failed: data.failed ? t('vendorOrd.syncAllFailed', { n: data.failed }) : '' }),
      })
      loadOrders()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({ type: 'error', text: e.response?.data?.error || t('vendorOrd.syncAllFail') })
    } finally {
      setBusy(false)
    }
  }

  const loadOrders = () => {
    setLoading(true)
    api.get('/suppliers/me/orders/')
      .then((res) => setOrders(Array.isArray(res.data) ? res.data : []))
      .catch((err: { response?: { data?: { pending_approval?: boolean } } }) => {
        if (err.response?.data?.pending_approval) {
          setPendingApproval(true)
        } else {
          setMessage({ type: 'error', text: t('vendorOrd.fetchFail') })
        }
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadOrders()
    // شركات التوصيل المفعّلة والمهيأة لحساب البائع
    api.get('/vendor/delivery/')
      .then((res) => {
        const list: DeliveryProviderInfo[] = Array.isArray(res.data) ? res.data : []
        setProviders(list.filter((p) => p.is_enabled && p.is_configured))
      })
      .catch(() => {})
    // فريق البائع — لقائمة التعيين
    if (isVendorUser) {
      api.get('/vendor/team/')
        .then((res) => setTeam(Array.isArray(res.data) ? res.data : []))
        .catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = activeFilter === 'all' ? orders : orders.filter((o) => o.status === activeFilter)
  const allVisibleSelected = filtered.length > 0 && filtered.every((o) => selectedIds.has(o.id))
  // الخصم الوحيد من الشركة — يظهر في حالتين فقط: توصيل مجاني بعد الشحن، أو مرتجع (بأي قيمة توصيل)
  const [deductionInput, setDeductionInput] = useState('')
  const [savingDeduction, setSavingDeduction] = useState(false)
  useEffect(() => {
    if (detailOrder) setDeductionInput(detailOrder.carrier_deduction != null ? String(detailOrder.carrier_deduction) : '')
  }, [detailOrder])
  const showDeduction = !!detailOrder && (
    detailOrder.status === 'returned' ||
    (Number(detailOrder.delivery_price || 0) === 0 && ['shipped', 'delivered', 'returned'].includes(detailOrder.status))
  )
  const saveDeduction = async () => {
    if (!detailOrder) return
    setSavingDeduction(true)
    try {
      const { data } = await api.post(`/orders/${detailOrder.id}/set-deduction/`, { deduction: deductionInput })
      setDetailOrder({ ...detailOrder, carrier_deduction: data.carrier_deduction })
      setOrders((prev: VendorOrder[]) => prev.map(o => o.id === detailOrder.id ? { ...o, carrier_deduction: data.carrier_deduction } : o))
      setMessage({ type: 'success', text: t('vendorOrd.dedSaved') })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || t('vendorOrd.dedSaveFail') })
    } finally {
      setSavingDeduction(false)
    }
  }

  const changeStatus = async (id: number, newStatus: string) => {
    try {
      // نقطة change-status المخصصة — PATCH الكامل يطلب حقول العنوان كلها ويرفض
      await api.post(`/orders/${id}/change-status/`, { status: newStatus })
      setOrders(orders.map((o) => (o.id === id ? { ...o, status: newStatus } : o)))
      if (detailOrder?.id === id) setDetailOrder({ ...detailOrder, status: newStatus })
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string; detail?: string } } }
      setMessage({
        type: 'error',
        text: e.response?.data?.error || e.response?.data?.detail || t('vendorOrd.statusFail'),
      })
    }
  }

  const shipOrder = async () => {
    if (!shipTarget || !shipProvider) return
    setBusy(true)
    try {
      const { data } = await api.post(`/vendor/orders/${shipTarget.id}/ship/`, {
        provider_id: shipProvider,
        delivery_type: shipType,
      })
      setMessage({
        type: 'success',
        text: t('vendorOrd.shippedOk', { tracking: data.tracking_id }) + (data.warning ? ` ⚠️ ${data.warning}` : ''),
      })
      setShipTarget(null)
      loadOrders()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({
        type: 'error',
        text: e.response?.data?.error || t('vendorOrd.shipFail'),
      })
    } finally {
      setBusy(false)
    }
  }

  const printLabel = async (order: VendorOrder) => {
    setBusy(true)
    try {
      const { data } = await api.get(`/vendor/orders/${order.id}/label/`)
      if (!data.label_base64) throw new Error('no label')
      // تحويل base64 إلى ملف PDF وفتحه في تبويب للطباعة
      const byteChars = atob(data.label_base64)
      const bytes = new Uint8Array(byteChars.length)
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i)
      const blob = new Blob([bytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({
        type: 'error',
        text: e.response?.data?.error || t('vendorOrd.labelFail'),
      })
    } finally {
      setBusy(false)
    }
  }

  // الطباعة الجماعية — تدمج ملصقات المحدد الذي له شحنة في PDF واحد
  const printBulkLabels = async () => {
    const ids = [...selectedIds].filter(id =>
      orders.some(o => o.id === id && o.shipment?.has_label && o.shipment?.tracking_id))
    if (ids.length === 0) {
      setMessage({ type: 'error', text: t('vendorOrd.bulkNoShipments') })
      return
    }
    setBusy(true)
    try {
      const { data } = await api.post('/vendor/orders/labels-bulk/', { order_ids: ids })
      const byteChars = atob(data.pdf_base64)
      const bytes = new Uint8Array(byteChars.length)
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i)
      const blob = new Blob([bytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      const failedNote = data.failed?.length
        ? t('vendorOrd.bulkFailedNote', { n: data.failed.length, ids: data.failed.map((f: { order_id: number }) => '#' + f.order_id).join(', ') })
        : ''
      setMessage({ type: 'success', text: t('vendorOrd.bulkMerged', { n: data.merged, note: failedNote }) })
      setSelectedIds(new Set())
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({
        type: 'error',
        text: e.response?.data?.error || t('vendorOrd.bulkFail'),
      })
    } finally {
      setBusy(false)
    }
  }

  const toggleSelection = (orderId: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(orderId)) next.delete(orderId)
      else next.add(orderId)
      return next
    })
  }

  const toggleAllSelection = () => {
    const allSelected = filtered.length > 0 && filtered.every(o => selectedIds.has(o.id))
    setSelectedIds(prev => {
      const next = new Set(prev)
      for (const o of filtered) {
        if (allSelected) next.delete(o.id)
        else next.add(o.id)
      }
      return next
    })
  }

  // التعيين للمساعدين — البائع يوزع الطلبات المحددة أو يقسمها تلقائياً
  const assignSelected = async (staffUserId: string) => {
    if (selectedIds.size === 0) return
    setBusy(true)
    try {
      const { data } = await api.post('/vendor/team/assign/', {
        order_ids: [...selectedIds],
        staff_user_id: staffUserId ? Number(staffUserId) : null,
      })
      setMessage({ type: 'success', text: t('vendorOrd.assignedMsg', { n: data.assigned }) })
      setSelectedIds(new Set())
      loadOrders()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({ type: 'error', text: e.response?.data?.error || t('vendorOrd.assignFail') })
    } finally {
      setBusy(false)
    }
  }

  const autoSplit = async () => {
    setBusy(true)
    try {
      const { data } = await api.post('/vendor/team/assign/', { auto: true })
      setMessage({ type: 'success', text: t('vendorOrd.splitMsg', { n: data.assigned, staff: data.staff_count }) })
      loadOrders()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMessage({ type: 'error', text: e.response?.data?.error || t('vendorOrd.splitFail') })
    } finally {
      setBusy(false)
    }
  }

  const [cancelingShipment, setCancelingShipment] = useState(false)

  const handleCancelShipment = async () => {
    if (!detailOrder) return
    if (!confirm(t('vendorOrd.cancelShipConfirm'))) return
    setCancelingShipment(true)
    try {
      const { data } = await api.post(`/vendor/orders/${detailOrder.id}/cancel-shipment/`)
      setMessage({ type: 'success', text: data.message || t('vendorOrd.shipCancelled') })
      setDetailOrder(null)
      loadOrders()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string; details?: string } } }
      const text = e.response?.data?.error || t('vendorOrd.cancelShipFail')
      setMessage({ type: 'error', text: text + (e.response?.data?.details ? ` — ${e.response.data.details}` : '') })
    } finally {
      setCancelingShipment(false)
    }
  }

  const enabledProviders = providers

  return (
    <VendorLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">{t('vendorOrd.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('vendorOrd.totalSub', { n: orders.length })}</p>
      </div>

      {message && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-5 text-sm border ${
          message.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'
        }`}>
          {message.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
          {message.text}
          <button onClick={() => setMessage(null)} className="mr-auto text-gray-400 hover:text-gray-600">✕</button>
        </div>
      )}

      {pendingApproval ? (
        <Card className="border-orange-200">
          <CardContent className="p-10 text-center">
            <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock size={32} className="text-orange-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">{t('vendorOrd.pendingApprovalTitle')}</h2>
            <p className="text-gray-500 text-sm max-w-md mx-auto leading-relaxed">{t('vendorOrd.pendingApprovalSub')}</p>
            <Link
              to="/vendor/products"
              className="inline-block mt-5 px-6 py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary/90 transition"
            >
              {t('vendorOrd.goToProducts')}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {[
          { key: 'all', labelKey: 'vendorOrd.filterAll' },
          { key: 'pending', labelKey: 'statuses.pending' },
          { key: 'confirmed', labelKey: 'statuses.confirmed' },
          { key: 'shipped', labelKey: 'statuses.shipped' },
          { key: 'delivered', labelKey: 'statuses.delivered' },
          { key: 'returned', labelKey: 'statuses.returned' },
          { key: 'cancelled', labelKey: 'statuses.cancelled' },
        ].map(f => (
          <Button
            key={f.key}
            onClick={() => setActiveFilter(f.key)}
            variant={activeFilter === f.key ? 'default' : 'outline'}
            size="sm"
          >
            {f.key === 'all' ? t('vendorOrd.filterAll') : t(f.labelKey)} ({f.key === 'all' ? orders.length : orders.filter(o => o.status === f.key).length})
          </Button>
        ))}
        <Button
          onClick={exportExcel}
          disabled={exporting}
          variant="outline"
          size="sm"
          className="mr-auto gap-1.5 border-emerald-500/40 text-emerald-700 hover:bg-emerald-600 hover:text-white"
          title={selectedIds.size > 0 ? t('vendorOrd.exportSelectedTitle', { n: selectedIds.size }) : t('vendorOrd.exportAllTitle')}
        >
          <FileDown size={14} className={exporting ? 'animate-pulse' : ''} />
          {exporting ? t('vendorOrd.preparing') : selectedIds.size > 0 ? t('vendorOrd.exportSelected', { n: selectedIds.size }) : t('vendorOrd.exportExcel')}
        </Button>
        <Button
          onClick={syncAll}
          disabled={busy || !orders.some(o => o.status === 'shipped' && o.shipment)}
          title={orders.some(o => o.status === 'shipped' && o.shipment)
            ? t('vendorOrd.syncAllTitle')
            : t('vendorOrd.syncAllNone')}
          variant="outline"
          size="sm"
          className="gap-1.5 border-primary/40 text-primary hover:bg-primary hover:text-white"
        >
          <RefreshCcw size={14} className={busy ? 'animate-spin' : ''} /> {t('vendorOrd.syncAll')}
        </Button>
      </div>

      {/* شريط الطباعة الجماعية — يظهر عند تعليم طلبات لها ملصق (داكن متوافق مع الثيم) */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 bg-purple-500/10 border border-purple-400/30 rounded-xl px-4 py-3">
          <span className="text-sm font-bold text-purple-300">{t('vendorOrd.selectedCount', { n: selectedIds.size })}</span>
          <Button onClick={printBulkLabels} disabled={busy} size="sm" className="gap-1.5 bg-purple-600 hover:bg-purple-700">
            <Printer size={14} /> {busy ? t('vendorOrd.merging') : t('vendorOrd.printLabels', { n: selectedIds.size })}
          </Button>
          {team.filter(m => m.is_active).length > 0 && (
            <>
              <span className="text-purple-400/50">|</span>
              {/* التعيين: القائمة التوجيهية على الزر — الأسماء في القائمة الداكنة */}
              <div className="relative">
                <Button
                  variant="outline" size="sm"
                  onClick={() => setAssignMenuOpen(!assignMenuOpen)}
                  className="gap-1.5 border-purple-400/40 text-purple-300 hover:bg-purple-500/20"
                >
                  <Users size={14} /> {t('vendorOrd.assignSelected')} <ChevronDown size={13} />
                </Button>
                {assignMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setAssignMenuOpen(false)} />
                    <div className="absolute top-full mt-2 end-0 z-50 w-56 bg-[#1B2436] rounded-xl shadow-2xl shadow-black/60 ring-1 ring-white/15 py-1">
                      <p className="px-3 pt-1.5 pb-1 text-[10px] text-slate-400">{t('vendorOrd.assignTo', { n: selectedIds.size })}</p>
                      {team.filter(m => m.is_active).map(m => (
                        <button
                          key={m.user_id}
                          onClick={() => { assignSelected(String(m.user_id)); setAssignMenuOpen(false) }}
                          className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
                        >
                          <span>{m.name}</span>
                          {m.role === 'full'
                            ? <span className="text-[9px] text-primary font-bold">{t('vendorTeam.roleFull')}</span>
                            : <span className="text-[9px] text-slate-400 font-bold">{t('vendorTeam.roleOrders')}</span>}
                        </button>
                      ))}
                      <div className="border-t border-white/10 my-1" />
                      <button
                        onClick={() => { assignSelected('0'); setAssignMenuOpen(false) }}
                        className="w-full flex items-center px-3 py-2.5 text-xs font-bold text-orange-300 hover:bg-white/10 transition"
                      >
                        {t('vendorOrd.unassign')}
                      </button>
                    </div>
                  </>
                )}
              </div>
              <Button variant="outline" size="sm" disabled={busy} onClick={autoSplit}
                className="border-purple-400/40 text-purple-300 hover:bg-purple-500/20" title={t('vendorOrd.autoSplitTitle')}>
                <Users size={14} /> {t('vendorOrd.autoSplit')}
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} className="text-gray-400 hover:text-gray-200">
            {t('vendorOrd.clearSelection')}
          </Button>
        </div>
      )}

      {/* Table — شادكن Card */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {isVendorUser && (
                    <th className="text-right px-3 py-3.5 w-10">
                      <input
                        type="checkbox"
                        ref={el => { if (el) el.indeterminate = selectedIds.size > 0 && !allVisibleSelected }}
                        className="w-4 h-4 accent-purple-600 cursor-pointer"
                        checked={allVisibleSelected}
                        onChange={toggleAllSelection}
                        title={t('vendorOrd.selectAllTitle')}
                      />
                    </th>
                  )}
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">#</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colCustomer')}</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colProducts')}</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colTotal')}</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colStatus')}</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colShipping')}</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colDate')}</th>
                  <th className="text-right px-5 py-3.5 text-gray-500 font-semibold">{t('vendorOrd.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={isVendorUser ? 9 : 8} className="text-center py-16 text-gray-400"><Loader2 size={32} className="mx-auto animate-spin" /></td></tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={isVendorUser ? 9 : 8} className="p-0">
                      <EmptyState icon={Inbox} title={t('vendorOrd.emptyTitle')} description={t('vendorOrd.emptySub')} />
                    </td>
                  </tr>
                ) : (
                  filtered.map(order => {
                    const s = STATUS_MAP[order.status as keyof typeof STATUS_MAP]
                    const transitions = TRANSITIONS[order.status] || []
                    const productsSummary = order.lines.map(l => l.product_name).join('، ')
                    return (
                      <tr key={order.id} className="hover:bg-gray-50/50 transition">
                        {isVendorUser && (
                          <td className="px-3 py-4">
                            <input
                              type="checkbox"
                              className="w-4 h-4 accent-purple-600 cursor-pointer"
                              checked={selectedIds.has(order.id)}
                              onChange={() => toggleSelection(order.id)}
                            />
                          </td>
                        )}
                        <td className="px-5 py-4 text-gray-400 font-mono">#{order.id}</td>
                        <td className="px-5 py-4">
                          <div className="font-semibold text-gray-800 flex items-center gap-1.5">
                            {order.customer_name}
                            {order.assigned_to_name && (
                              <span className="text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-full px-2 py-0.5" title={t('vendorOrd.assignedBadge')}>
                                {order.assigned_to_name}
                              </span>
                            )}
                          </div>
                          <div className="text-gray-400 text-xs">{order.shipping_wilaya} — {order.shipping_phone}</div>
                        </td>
                        <td className="px-5 py-4 text-gray-600 max-w-[160px]">
                          <div className="line-clamp-1">{productsSummary}</div>
                          <div className="text-xs text-gray-400">{order.lines.reduce((a, l) => a + l.quantity, 0)} {t('vendorOrd.pieces')}</div>
                        </td>
                        <td className="px-5 py-4 font-bold text-primary">{Number(order.total_price).toLocaleString('fr-DZ')} {t('common.dz')}</td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.pill}`}>{t(`statuses.${s.key}`)}</span>
                        </td>
                        <td className="px-5 py-4">
                          {order.shipment ? (
                            <div className="space-y-1.5">
                              <div className="font-mono text-xs text-gray-700" title={order.shipment.provider_name}>
                                {order.shipment.tracking_id}
                              </div>
                              {order.status === 'shipped' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => syncOrder(order.id)}
                                  disabled={syncingId === order.id}
                                  className="h-7 text-xs gap-1"
                                >
                                  <RefreshCcw size={12} className={syncingId === order.id ? 'animate-spin' : ''} /> {t('vendorOrd.syncOne')}
                                </Button>
                              )}
                              {isVendorUser && order.shipment.has_label && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => printLabel(order)}
                                  disabled={busy}
                                  className="h-7 text-xs gap-1 bg-purple-50 text-purple-700 hover:bg-purple-100"
                                >
                                  <Printer size={13} /> {t('vendorOrd.printLabel')}
                                </Button>
                              )}
                            </div>
                          ) : order.status !== 'cancelled' && order.status !== 'delivered' ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => { setShipTarget(order); setShipProvider(enabledProviders[0]?.provider_id || '') }}
                              hidden={!isVendorUser}
                              disabled={enabledProviders.length === 0}
                              title={enabledProviders.length === 0 ? t('vendorOrd.noProviderTitle') : ''}
                              className="h-7 text-xs gap-1 bg-primary/10 text-primary hover:bg-primary/20"
                            >
                              <Truck size={13} /> {t('vendorOrd.shipTitle')}
                            </Button>
                          ) : (
                            <span className="text-gray-300 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-gray-400 text-xs">{formatDate(order.created_on)}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setDetailOrder(order)}
                              title={t('vendorOrd.details')}
                              className="h-8 w-8 text-primary hover:bg-primary/10 hover:text-primary"
                            >
                              <Eye size={16} />
                            </Button>
                            {transitions.length > 0 && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={(e) => {
                                  const r = e.currentTarget.getBoundingClientRect()
                                  setStatusMenu({
                                    id: order.id,
                                    top: r.bottom + 6,
                                    left: Math.max(8, Math.min(r.left - 50, window.innerWidth - 170)),
                                  })
                                }}
                                className="h-8 text-xs gap-1"
                              >
                                {t('vendorOrd.change')} <ChevronDown size={12} />
                              </Button>
                            )}
                          </div>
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

        </>
      )}

      {/* قائمة تغيير حالة الطلب — فوق كل المحتويات */}
      {statusMenu && (() => {
        const ord = orders.find(o => o.id === statusMenu.id)
        if (!ord) return null
        const transitions = TRANSITIONS[ord.status] || []
        return (
          <>
            <div className="fixed inset-0 z-[60]" onClick={() => setStatusMenu(null)} />
            <div className="fixed z-[70] min-w-[150px] bg-[#1B2436] rounded-xl shadow-2xl shadow-black/60 ring-1 ring-white/15 py-1 overflow-hidden"
              style={{ top: statusMenu.top, left: statusMenu.left }}>
              <div className="px-3 pt-1.5 pb-1 text-[10px] text-gray-400">{t('vendorOrd.changeTo')}</div>
              {transitions.map(st => {
                const ts = STATUS_MAP[st as keyof typeof STATUS_MAP]
                return (
                  <button key={st}
                    onClick={() => { changeStatus(ord.id, st); setStatusMenu(null) }}
                    className="block w-full text-right px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/10 active:bg-white/15 transition">
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 ${ts.pill}`}>{t(`statuses.${ts.key}`)}</span>
                  </button>
                )
              })}
            </div>
          </>
        )
      })()}

      {/* Detail Modal — شادكن Card */}
      {detailOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setDetailOrder(null)}>
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10 rounded-t-2xl">
              <h2 className="text-xl font-bold text-gray-900">{t('vendorOrd.detailTitle', { id: detailOrder.id })}</h2>
              <div className="flex items-center gap-1">
                {!editingShipping && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={openEditShipping}
                    title={t('vendorOrd.editShipping')}
                    className="h-9 w-9 text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <Pencil size={18} />
                  </Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => { setDetailOrder(null); setEditingShipping(false) }} className="h-9 w-9">✕</Button>
              </div>
            </div>
            <CardContent className="p-6 space-y-4 text-sm">
              {editingShipping ? (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-gray-400 text-xs">{t('vendorOrd.labelPhone')}</label>
                    <Input value={shipForm.shipping_phone} onChange={e => setShipForm({ ...shipForm, shipping_phone: e.target.value })}
                      dir="ltr" /></div>
                  <div><label className="text-gray-400 text-xs">{t('vendorOrd.labelWilaya')}</label>
                    <Input value={shipForm.shipping_wilaya} onChange={e => setShipForm({ ...shipForm, shipping_wilaya: e.target.value })} /></div>
                  <div><label className="text-gray-400 text-xs">{t('vendorOrd.labelCity')}</label>
                    <Input value={shipForm.shipping_city} onChange={e => setShipForm({ ...shipForm, shipping_city: e.target.value })} /></div>
                  <div><label className="text-gray-400 text-xs">{t('vendorOrd.labelDeliveryPrice')}</label>
                    <Input type="number" min={0} value={shipForm.delivery_price} onChange={e => setShipForm({ ...shipForm, delivery_price: e.target.value })} /></div>
                  <div><label className="text-gray-400 text-xs">{t('vendorOrd.labelDeliveryType')}</label>
                    <select value={shipForm.delivery_type} onChange={e => setShipForm({ ...shipForm, delivery_type: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-primary bg-white">
                      <option value="home">{t('vendorAband.home')}</option>
                      <option value="desk">{t('vendorOrd.deskType')}</option>
                    </select></div>
                  <div className="col-span-2"><label className="text-gray-400 text-xs">{t('vendorOrd.labelAddress')}</label>
                    <Input value={shipForm.shipping_address} onChange={e => setShipForm({ ...shipForm, shipping_address: e.target.value })} /></div>
                  <div className="col-span-2"><label className="text-gray-400 text-xs">{t('vendorOrd.labelNotes')}</label>
                    <Textarea rows={2} value={shipForm.customer_notes} onChange={e => setShipForm({ ...shipForm, customer_notes: e.target.value })} /></div>
                  <div className="col-span-2 flex gap-2 pt-1">
                    <Button onClick={saveShipping} disabled={busy} className="flex-1 gap-2">
                      {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />} {t('vendorOrd.saveEdits')}
                    </Button>
                    <Button variant="outline" onClick={() => setEditingShipping(false)}>{t('vendorOrd.cancel')}</Button>
                  </div>
                </div>
              ) : (
              <div className="grid grid-cols-2 gap-3">
                {[
                  [t('vendorOrd.labelCustomer'), detailOrder.customer_name], [t('vendorOrd.labelPhone'), detailOrder.shipping_phone],
                  [t('vendorOrd.labelWilaya'), detailOrder.shipping_wilaya], [t('vendorOrd.labelCity'), detailOrder.shipping_city],
                  [t('vendorOrd.labelAddress'), detailOrder.shipping_address],
                  [t('vendorOrd.labelDeliveryPrice'), `${Number(detailOrder.delivery_price || 0).toLocaleString('fr-DZ')} ${t('common.dz')} (${detailOrder.delivery_type === 'desk' ? t('vendorAband.desk') : t('vendorAband.home')})`],
                  [t('vendorOrd.labelTotal'), `${Number(detailOrder.total_price).toLocaleString('fr-DZ')} ${t('common.dz')}`], [t('vendorOrd.labelDate'), formatDate(detailOrder.created_on)],
                ].map(([k, v]) => (
                  <div key={k as string}><div className="text-gray-400 text-xs">{k}</div><div className="font-semibold text-gray-800 mt-0.5">{v}</div></div>
                ))}
              </div>
              )}

              <div className="border-t border-gray-100 pt-3 space-y-2">
                <div className="text-gray-400 text-xs">{t('vendorOrd.productsLabel')}</div>
                {detailOrder.lines.map((l, i) => (
                  <div key={i} className="flex justify-between text-gray-700">
                    <span>{l.product_name} × {l.quantity}</span>
                    <span className="font-medium">{(Number(l.unit_price) * l.quantity).toLocaleString('fr-DZ')} {t('common.dz')}</span>
                  </div>
                ))}
              </div>

              {showDeduction && (
                <div className="border-t border-gray-100 pt-3 space-y-2 bg-amber-50/60 -mx-1 px-1 pb-2 rounded-lg">
                  <div className="text-xs font-bold text-amber-700">{t('vendorOrd.dedTitle')}</div>
                  <div className="flex items-center gap-2">
                    <Input type="number" min={0} dir="ltr" value={deductionInput}
                      onChange={e => setDeductionInput(e.target.value)}
                      placeholder={t('vendorOrd.dedPh')} />
                    <Button size="sm" onClick={saveDeduction} disabled={savingDeduction} className="gap-1.5 shrink-0">
                      {savingDeduction ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />} {t('vendorOrd.save')}
                    </Button>
                  </div>
                  <p className="text-[11px] text-gray-400">{t('vendorOrd.dedHint')}</p>
                </div>
              )}

              {detailOrder.shipment && (
                <div className="border-t border-gray-100 pt-3 flex items-center justify-between">
                  <div>
                    <div className="text-gray-400 text-xs">{t('vendorOrd.shipmentLabel', { provider: detailOrder.shipment.provider_name })}</div>
                    <div className="font-mono font-semibold text-gray-800">{detailOrder.shipment.tracking_id}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {detailOrder.shipment.has_label && (
                      <Button
                        onClick={() => printLabel(detailOrder)}
                        disabled={busy}
                        className="gap-1.5 bg-purple-600 hover:bg-purple-700"
                        size="sm"
                      >
                        <Printer size={14} /> {t('vendorOrd.printLabel')}
                      </Button>
                    )}
                    <Button
                      variant="destructive"
                      onClick={handleCancelShipment}
                      disabled={cancelingShipment}
                      className="gap-1.5"
                      size="sm"
                    >
                      {cancelingShipment ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />}
                      {t('vendorOrd.cancelShipment')}
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <span className="text-gray-400">{t('vendorOrd.statusLabel')}</span>
                <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${STATUS_MAP[detailOrder.status as keyof typeof STATUS_MAP].pill}`}>
                  {t(`statuses.${STATUS_MAP[detailOrder.status as keyof typeof STATUS_MAP].key}`)}
                </span>
              </div>
              {TRANSITIONS[detailOrder.status]?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                  <span className="text-xs text-gray-500 w-full">{t('vendorOrd.changeTo')}</span>
                  {TRANSITIONS[detailOrder.status].map(st => {
                    const ts = STATUS_MAP[st as keyof typeof STATUS_MAP]
                    return (
                      <Button
                        key={st}
                        onClick={() => changeStatus(detailOrder.id, st)}
                        variant="outline"
                        size="sm"
                      >
                        {t(`statuses.${ts.key}`)}
                      </Button>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ship Modal — شادكن Card */}
      {shipTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => !busy && setShipTarget(null)}>
          <Card className="w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{t('vendorOrd.shipOrderTitle', { id: shipTarget.id })}</h2>
              <Button size="icon" variant="ghost" onClick={() => setShipTarget(null)} disabled={busy} className="h-9 w-9">✕</Button>
            </div>
            <CardContent className="p-5 space-y-4 text-sm">
              <div>
                <label className="text-gray-600 text-xs block mb-1.5">{t('vendorOrd.labelProvider')}</label>
                <select value={shipProvider} onChange={e => setShipProvider(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 outline-none focus:border-primary transition bg-white">
                  {enabledProviders.map(p => (
                    <option key={p.provider_id} value={p.provider_id}>{p.name}</option>
                  ))}
                </select>
                {enabledProviders.length === 0 && (
                  <p className="text-red-500 text-xs mt-1.5">{t('vendorOrd.noProviderEnabled')}</p>
                )}
              </div>
              <div>
                <label className="text-gray-600 text-xs block mb-1.5">{t('vendorOrd.labelDeliveryType')}</label>
                <div className="grid grid-cols-2 gap-2">
                  {([['home', t('vendorAband.home')], ['desk', t('vendorOrd.deskType')]] as const).map(([val, label]) => (
                    <Button
                      key={val}
                      type="button"
                      onClick={() => setShipType(val)}
                      variant={shipType === val ? 'default' : 'outline'}
                      size="sm"
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              <Button onClick={shipOrder} disabled={busy || !shipProvider} className="w-full gap-2">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Truck size={16} />}
                {t('vendorOrd.shipSend')}
              </Button>
              <p className="text-gray-400 text-[11px] leading-relaxed">
                {t('vendorOrd.shipNote')}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </VendorLayout>
  )
}
