import { useEffect, useState } from 'react'
import { CreditCard, CalendarDays, CalendarClock, Timer, Loader2, ShieldAlert } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'
import { StatCard } from '../../components/ui/stat-card'

type SubState = 'active' | 'expiring' | 'expired' | 'unset'

interface SubscriptionInfo {
  supplier_name: string
  start: string | null
  ends_at: string | null
  days_left: number | null
  state: SubState
}

/* صياغة عربية سليمة لعدد الأيام (متبقي أو مضى) — مطابقة لمنطق الخادم */
const daysPhrase = (n: number) => {
  const a = Math.abs(n)
  if (a === 1) return 'يوم واحد'
  if (a === 2) return 'يومان'
  if (a >= 3 && a <= 10) return `${a} أيام`
  return `${a} يوماً`
}

const shortDate = (v: string | null) =>
  v ? new Date(v).toLocaleDateString('ar-DZ') : '—'

const STATUS: Record<SubState, { label: string; variant: 'success' | 'default' | 'destructive' | 'secondary' }> = {
  active: { label: 'اشتراك نشط', variant: 'success' },
  expiring: { label: 'ينتهي قريباً', variant: 'default' },
  expired: { label: 'منتهٍ', variant: 'destructive' },
  unset: { label: 'غير محدد', variant: 'secondary' },
}

export default function VendorSubscriptionPage() {
  const [data, setData] = useState<SubscriptionInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/vendor/subscription/')
      .then(res => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <CreditCard className="text-primary" /> اشتراكي
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            مدة اشتراكك تحددها إدارة المنصة — هذه الصفحة تعرض حالته وتنبّهك قبل انتهائه
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" size={32} /></div>
        ) : !data || data.state === 'unset' ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={CreditCard}
                title="لم يُحدد اشتراكك بعد"
                description="تُحدد الإدارة تاريخ بداية ونهاية اشتراكك، وستظهر تفاصيله هنا فور ذلك"
              />
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant={STATUS[data.state].variant}>{STATUS[data.state].label}</Badge>
              {data.days_left !== null && data.state === 'active' && (
                <span className="text-sm text-slate-500">المتبقي {daysPhrase(data.days_left)}</span>
              )}
            </div>

            {/* تنبيه فقط لا حجب — الحجب يبقى قراراً يدوياً من الإدارة */}
            {data.state === 'expiring' && (
              <Card className="bg-orange-500/10 border-orange-400/40">
                <CardContent className="p-4 flex items-center gap-3 text-sm">
                  <ShieldAlert className="text-orange-500 shrink-0" size={22} />
                  <span className="text-orange-600 font-semibold">
                    {data.days_left === 0
                      ? 'ينتهي اشتراكك اليوم — للتجديد راجع إدارة المنصة'
                      : `تنبيه: يتبقى لاشتراكك ${daysPhrase(data.days_left ?? 0)} فقط — للتجديد راجع إدارة المنصة`}
                  </span>
                </CardContent>
              </Card>
            )}
            {data.state === 'expired' && (
              <Card className="bg-red-500/10 border-red-400/40">
                <CardContent className="p-4 flex items-center gap-3 text-sm">
                  <ShieldAlert className="text-red-500 shrink-0" size={22} />
                  <span className="text-red-600 font-semibold">
                    انتهى اشتراكك منذ {daysPhrase(data.days_left ?? 0)} — للتجديد راجع إدارة المنصة
                  </span>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard icon={CalendarDays} label="تاريخ البداية" value={shortDate(data.start)} color="blue" />
              <StatCard icon={CalendarClock} label="تاريخ النهاية" value={shortDate(data.ends_at)} color="purple" />
              <StatCard
                icon={Timer}
                label="الأيام المتبقية"
                value={data.days_left !== null ? Math.max(data.days_left, 0) : '—'}
                color={data.state === 'active' ? 'green' : 'orange'}
              />
            </div>

            <Card className="bg-slate-50 border-slate-200">
              <CardContent className="p-4 text-sm text-slate-600">
                <strong className="text-slate-800">كيف يعمل الاشتراك؟</strong> تُحدد الإدارة تاريخ بداية
                ونهاية اشتراكك وتجدده عند الحاجة. لن يُحجب حسابك تلقائياً عند الانتهاء — يظهر تنبيه هنا
                فقط وتقرر الإدارة ما يليق. عند انتهاء المدة تواصل مع إدارة المنصة للتجديد.
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </VendorLayout>
  )
}
