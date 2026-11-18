import { useEffect, useMemo, useState } from 'react'
import { Coins, Search, Zap, Save, Loader2, CheckCircle, XCircle, Home, Building2, DollarSign, Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { ALGERIA_CITIES } from '../../lib/algeria_cities'
import { useGeoLabel } from '../../lib/geo'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Badge } from '../../components/ui/badge'

interface ShippingRule {
  id: number
  wilaya_id: number
  wilaya_name: string
  home_price: string
  stop_desk_price: string
  home_enabled: boolean
  stop_desk_enabled: boolean
}
interface ShippingProfile {
  id: number
  name: string
  description: string
  is_default: boolean
  is_active: boolean
  rules: ShippingRule[]
}
interface RateEntry {
  homePrice: number
  stopDeskPrice: number
  homeEnabled: boolean
  stopDeskEnabled: boolean
}
function defaultRateEntry(): RateEntry {
  return { homePrice: 0, stopDeskPrice: 0, homeEnabled: true, stopDeskEnabled: false }
}
const WILAYAS: { id: number; label: string; nameAr: string }[] = Object.keys(ALGERIA_CITIES)
  .map((key) => {
    const parts = key.split(' - ')
    const code = parseInt(parts[0], 10)
    const nameAr = parts.slice(1).join(' - ').trim() || key
    return { id: code, label: key, nameAr }
  })
  .sort((a, b) => a.id - b.id)

export default function VendorDeliveryRatesPage() {
  const { t } = useTranslation()
  const geoLabel = useGeoLabel()
  const [profile, setProfile] = useState<ShippingProfile | null>(null)
  const [rates, setRates] = useState<Record<number, RateEntry>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showBulk, setShowBulk] = useState(false)
  const [bulkHome, setBulkHome] = useState('')
  const [bulkDesk, setBulkDesk] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const { data } = await api.get('/vendor/shipping-profiles/')
        const list: ShippingProfile[] = Array.isArray(data) ? data : (data.results || [])
        if (!alive) return
        if (list.length > 0) {
          const p = list.find((x) => x.is_default) || list[0]
          setProfile(p)
          const map: Record<number, RateEntry> = {}
          for (const r of p.rules || []) {
            map[r.wilaya_id] = {
              homePrice: Number(r.home_price) || 0,
              stopDeskPrice: Number(r.stop_desk_price) || 0,
              homeEnabled: !!r.home_enabled,
              stopDeskEnabled: !!r.stop_desk_enabled,
            }
          }
          setRates(map)
        }
      } catch {
        // no profile yet
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  const filteredWilayas = useMemo(() => {
    const q = search.trim()
    if (!q) return WILAYAS
    const lower = q.toLowerCase()
    return WILAYAS.filter((w) => w.nameAr.includes(q) || w.label.toLowerCase().includes(lower))
  }, [search])

  const getEntry = (wilayaId: number): RateEntry => rates[wilayaId] ?? defaultRateEntry()
  const setRate = (wilayaId: number, field: 'homePrice' | 'stopDeskPrice', raw: string) => {
    const value = Math.max(0, parseFloat(raw) || 0)
    setRates((prev) => ({ ...prev, [wilayaId]: { ...(prev[wilayaId] ?? defaultRateEntry()), [field]: value } }))
  }
  const setEnabled = (wilayaId: number, field: 'homeEnabled' | 'stopDeskEnabled', value: boolean) => {
    setRates((prev) => ({ ...prev, [wilayaId]: { ...(prev[wilayaId] ?? defaultRateEntry()), [field]: value } }))
  }
  const handleBulkFill = () => {
    const home = parseFloat(bulkHome)
    const desk = parseFloat(bulkDesk)
    if (Number.isNaN(home) && Number.isNaN(desk)) return
    setRates((prev) => {
      const next = { ...prev }
      for (const w of filteredWilayas) {
        const cur = next[w.id] ?? defaultRateEntry()
        next[w.id] = {
          homePrice: !Number.isNaN(home) ? Math.max(0, home) : cur.homePrice,
          stopDeskPrice: !Number.isNaN(desk) ? Math.max(0, desk) : cur.stopDeskPrice,
          homeEnabled: !Number.isNaN(home) && home > 0 ? true : cur.homeEnabled,
          stopDeskEnabled: !Number.isNaN(desk) && desk > 0 ? true : cur.stopDeskEnabled,
        }
      }
      return next
    })
  }
  const enabledCount = useMemo(() => {
    let c = 0
    for (const w of WILAYAS) {
      const e = rates[w.id] ?? defaultRateEntry()
      if (e.homeEnabled || e.stopDeskEnabled) c++
    }
    return c
  }, [rates])

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)
    try {
      let currentProfile = profile
      if (!currentProfile) {
        const { data } = await api.post('/vendor/shipping-profiles/create/', {
          name: t('vendorRates.defaultProfileName'),
          description: t('vendorRates.defaultProfileDesc'),
          is_default: true,
          is_active: true,
        })
        currentProfile = data
        setProfile(data)
      }
      const existingByWilaya = new Map<number, ShippingRule>()
      for (const r of currentProfile?.rules || []) existingByWilaya.set(r.wilaya_id, r)
      const tasks: Promise<unknown>[] = []
      for (const w of WILAYAS) {
        const entry = rates[w.id] ?? defaultRateEntry()
        const payload = {
          wilaya_id: w.id,
          home_price: entry.homePrice,
          stop_desk_price: entry.stopDeskPrice,
          home_enabled: entry.homeEnabled,
          stop_desk_enabled: entry.stopDeskEnabled,
        }
        const existing = existingByWilaya.get(w.id)
        if (existing) {
          tasks.push(api.put(`/vendor/shipping-profiles/${currentProfile!.id}/rules/${existing.id}/`, payload))
        } else {
          tasks.push(api.post(`/vendor/shipping-profiles/${currentProfile!.id}/rules/`, payload))
        }
      }
      await Promise.all(tasks)
      const { data: refreshed } = await api.get('/vendor/shipping-profiles/')
      const list: ShippingProfile[] = Array.isArray(refreshed) ? refreshed : (refreshed.results || [])
      const p = list.find((x) => x.is_default) || list[0] || null
      if (p) {
        setProfile(p)
        const map: Record<number, RateEntry> = {}
        for (const r of p.rules || []) {
          map[r.wilaya_id] = {
            homePrice: Number(r.home_price) || 0,
            stopDeskPrice: Number(r.stop_desk_price) || 0,
            homeEnabled: !!r.home_enabled,
            stopDeskEnabled: !!r.stop_desk_enabled,
          }
        }
        setRates(map)
      }
      setMessage({ type: 'success', text: t('vendorRates.savedMsg') })
      setTimeout(() => setMessage(null), 3000)
    } catch {
      setMessage({ type: 'error', text: t('vendorRates.saveErrMsg') })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <VendorLayout>
        <div className="space-y-4">
          <div className="h-20 animate-pulse rounded-xl bg-muted" />
          <div className="h-96 animate-pulse rounded-xl bg-muted" />
        </div>
      </VendorLayout>
    )
  }

  return (
    <VendorLayout>
      <div className="space-y-5 pb-24 lg:pb-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
              <Coins className="text-primary" size={26} />
              {t('vendorRates.title')}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {t('vendorRates.sub')}
            </p>
          </div>
          <Button onClick={handleSave} disabled={saving} className="gap-2 shrink-0">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? t('vendorRates.saving') : t('vendorRates.saveRates')}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{t('vendorRates.enabledWilayas')}</p>
                <p className="text-2xl font-extrabold text-foreground">{enabledCount} / {WILAYAS.length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center">
                <CheckCircle size={20} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{t('vendorRates.activeProfile')}</p>
                <p className="text-sm font-bold text-foreground truncate">{profile?.name || t('vendorRates.defaultProfileNew')}</p>
                {profile && <Badge variant={profile.is_default ? 'success' : 'secondary'} className="mt-1 text-[10px]">{profile.is_default ? t('vendorRates.badgeDefault') : t('vendorRates.badgeCustom')}</Badge>}
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 grid place-items-center">
                <Building2 size={20} />
              </div>
            </CardContent>
          </Card>
        </div>

        {message && (
          <div className={`flex items-center gap-2 p-3 rounded-xl text-sm font-medium border ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
            {message.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
            {message.text}
          </div>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <DollarSign size={18} className="text-primary" />
              {t('vendorRates.ratesByWilaya')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => setShowBulk((v) => !v)}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors ${showBulk ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
              >
                <Zap size={14} /> {t('vendorRates.bulkFill')}
              </button>
              <label className="relative block min-w-0 flex-1">
                <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('vendorRates.searchPh')}
                  className="h-10 w-full rounded-xl border border-input bg-background pr-10 pl-3 text-sm outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
                />
              </label>
            </div>

            {showBulk && (
              <div className="flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/[0.03] p-3 sm:flex-row sm:items-end">
                <div className="grid flex-1 grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Home size={11} /> {t('vendorRates.bulkHomeLabel')}</label>
                    <Input type="number" min={0} value={bulkHome} onChange={(e) => setBulkHome(e.target.value)} placeholder={t('vendorRates.bulkHomePh')} className="h-9 text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Building2 size={11} /> {t('vendorRates.bulkDeskLabel')}</label>
                    <Input type="number" min={0} value={bulkDesk} onChange={(e) => setBulkDesk(e.target.value)} placeholder={t('vendorRates.bulkDeskPh')} className="h-9 text-sm" />
                  </div>
                </div>
                <Button type="button" onClick={handleBulkFill} size="sm" className="gap-2 h-9">
                  <Zap size={14} /> {t('vendorRates.applyTo', { n: filteredWilayas.length })}
                </Button>
              </div>
            )}

            <div className="hidden sm:grid grid-cols-[1fr_140px_140px] gap-2 px-2 text-[11px] font-bold text-muted-foreground">
              <span>{t('vendorRates.colWilaya')}</span>
              <span className="text-center flex items-center justify-center gap-1"><Home size={11} /> {t('vendorRates.colHome')}</span>
              <span className="text-center flex items-center justify-center gap-1"><Building2 size={11} /> {t('vendorRates.colDesk')}</span>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-auto pr-1">
              {filteredWilayas.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">{t('vendorRates.noWilayaMatch')}</div>
              ) : (
                filteredWilayas.map((wilaya) => {
                  const entry = getEntry(wilaya.id)
                  const homeEnabled = entry.homeEnabled
                  const deskEnabled = entry.stopDeskEnabled
                  const hasAnyEnabled = homeEnabled || deskEnabled
                  return (
                    <div
                      key={wilaya.id}
                      className={`grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_140px_140px] sm:items-center ${hasAnyEnabled ? 'border-border bg-card' : 'border-dashed bg-muted/20 opacity-80'}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-extrabold shrink-0">{String(wilaya.id).padStart(2, '0')}</span>
                        <span className="text-sm font-bold text-foreground truncate">{geoLabel(wilaya.nameAr)}</span>
                        {!hasAnyEnabled && <Badge variant="outline" className="text-[10px] mr-auto">{t('vendorRates.disabledBadge')}</Badge>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEnabled(wilaya.id, 'homeEnabled', !homeEnabled)}
                          className={`inline-flex h-7 px-2.5 items-center justify-center rounded-lg border text-[10px] font-extrabold tracking-wider transition-colors shrink-0 ${homeEnabled ? 'border-primary/20 bg-primary/10 text-primary' : 'border-input bg-muted/30 text-muted-foreground/60'}`}
                        >
                          {homeEnabled ? t('vendorRates.on') : t('vendorRates.off')}
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={entry.homePrice === 0 ? '' : entry.homePrice}
                          onChange={(e) => { setRate(wilaya.id, 'homePrice', e.target.value); if (parseFloat(e.target.value) > 0) setEnabled(wilaya.id, 'homeEnabled', true) }}
                          placeholder="0"
                          disabled={!homeEnabled}
                          className="h-8 w-full rounded-lg border border-input bg-background px-2 text-center text-sm font-bold tabular-nums outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-30"
                        />
                        <span className="text-[10px] text-muted-foreground hidden sm:inline">{t('common.dz')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEnabled(wilaya.id, 'stopDeskEnabled', !deskEnabled)}
                          className={`inline-flex h-7 px-2.5 items-center justify-center rounded-lg border text-[10px] font-extrabold tracking-wider transition-colors shrink-0 ${deskEnabled ? 'border-primary/20 bg-primary/10 text-primary' : 'border-input bg-muted/30 text-muted-foreground/60'}`}
                        >
                          {deskEnabled ? t('vendorRates.on') : t('vendorRates.off')}
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={entry.stopDeskPrice === 0 ? '' : entry.stopDeskPrice}
                          onChange={(e) => { setRate(wilaya.id, 'stopDeskPrice', e.target.value); if (parseFloat(e.target.value) > 0) setEnabled(wilaya.id, 'stopDeskEnabled', true) }}
                          placeholder="0"
                          disabled={!deskEnabled}
                          className="h-8 w-full rounded-lg border border-input bg-background px-2 text-center text-sm font-bold tabular-nums outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-30"
                        />
                        <span className="text-[10px] text-muted-foreground hidden sm:inline">{t('common.dz')}</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Info size={13} className="shrink-0 text-muted-foreground/60" />
              {t('vendorRates.info')}
            </p>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} size="lg" className="gap-2 w-full sm:w-auto">
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            {saving ? t('vendorRates.saving') : t('vendorRates.saveAll')}
          </Button>
        </div>
      </div>
    </VendorLayout>
  )
}
