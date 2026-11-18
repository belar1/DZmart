import { useEffect, useState } from 'react'
import { CreditCard, CalendarDays, CalendarClock, Timer, Loader2, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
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

const STATUS: Record<SubState, { key: string; variant: 'success' | 'default' | 'destructive' | 'secondary' }> = {
  active: { key: 'statusActive', variant: 'success' },
  expiring: { key: 'statusExpiring', variant: 'default' },
  expired: { key: 'statusExpired', variant: 'destructive' },
  unset: { key: 'statusUnset', variant: 'secondary' },
}

export default function VendorSubscriptionPage() {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<SubscriptionInfo | null>(null)
  const [loading, setLoading] = useState(true)

  /* صياغة سليمة لعدد الأيام (متبقي أو مضى) — مطابقة لمنطق الخادم */
  const daysPhrase = (n: number) => {
    const a = Math.abs(n)
    if (a === 1) return t('vendorSub.dayOne')
    if (a === 2) return t('vendorSub.dayTwo')
    if (a >= 3 && a <= 10) return t('vendorSub.daysMany', { n: a })
    return t('vendorSub.daysRest', { n: a })
  }

  const shortDate = (v: string | null) =>
    v ? new Date(v).toLocaleDateString(i18n.language === 'fr' ? 'fr-DZ' : 'ar-DZ') : '—'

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
            <CreditCard className="text-primary" /> {t('vendorSub.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t('vendorSub.sub')}
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" size={32} /></div>
        ) : !data || data.state === 'unset' ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={CreditCard}
                title={t('vendorSub.emptyTitle')}
                description={t('vendorSub.emptySub')}
              />
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant={STATUS[data.state].variant}>{t(`vendorSub.${STATUS[data.state].key}`)}</Badge>
              {data.days_left !== null && data.state === 'active' && (
                <span className="text-sm text-slate-500">{t('vendorSub.left')} {daysPhrase(data.days_left)}</span>
              )}
            </div>

            {/* تنبيه فقط لا حجب — الحجب يبقى قراراً يدوياً من الإدارة */}
            {data.state === 'expiring' && (
              <Card className="bg-orange-500/10 border-orange-400/40">
                <CardContent className="p-4 flex items-center gap-3 text-sm">
                  <ShieldAlert className="text-orange-500 shrink-0" size={22} />
                  <span className="text-orange-600 font-semibold">
                    {data.days_left === 0
                      ? t('vendorSub.expiresToday')
                      : t('vendorSub.expiringWarn', { d: daysPhrase(data.days_left ?? 0) })}
                  </span>
                </CardContent>
              </Card>
            )}
            {data.state === 'expired' && (
              <Card className="bg-red-500/10 border-red-400/40">
                <CardContent className="p-4 flex items-center gap-3 text-sm">
                  <ShieldAlert className="text-red-500 shrink-0" size={22} />
                  <span className="text-red-600 font-semibold">
                    {t('vendorSub.expiredWarn', { d: daysPhrase(data.days_left ?? 0) })}
                  </span>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard icon={CalendarDays} label={t('vendorSub.startDate')} value={shortDate(data.start)} color="blue" />
              <StatCard icon={CalendarClock} label={t('vendorSub.endDate')} value={shortDate(data.ends_at)} color="purple" />
              <StatCard
                icon={Timer}
                label={t('vendorSub.daysLeft')}
                value={data.days_left !== null ? Math.max(data.days_left, 0) : '—'}
                color={data.state === 'active' ? 'green' : 'orange'}
              />
            </div>

            <Card className="bg-slate-50 border-slate-200">
              <CardContent className="p-4 text-sm text-slate-600">
                <strong className="text-slate-800">{t('vendorSub.howTitle')}</strong> {t('vendorSub.howBody')}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </VendorLayout>
  )
}
