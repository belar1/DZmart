import { useState, useEffect } from 'react'
import { Truck, Settings, CheckCircle, XCircle, Eye, EyeOff, Save, Trash2, Loader2, Zap, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'

interface ProviderField {
  key: string
  label: string
  type: string
  placeholder: string
}

interface DeliveryProvider {
  provider_id: string
  name: string
  description: string
  logo_url: string | null
  required_fields: ProviderField[]
  is_enabled: boolean
  is_configured: boolean
}

// تحويل URL المطلق إلى نسبي (لمرور عبر vite proxy)
function toProxyUrl(url: string | null): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.pathname + u.search
  } catch {
    return url
  }
}

export default function VendorDeliveryPage() {
  const { t } = useTranslation()
  const [providers, setProviders] = useState<DeliveryProvider[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'direct' | 'ecotrack'>('direct')
  const [activeModal, setActiveModal] = useState<DeliveryProvider | null>(null)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [showFields, setShowFields] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const fetchProviders = async () => {
    try {
      const { data } = await api.get('/vendor/delivery/')
      setProviders(data)
    } catch {
      setMessage({ type: 'error', text: t('vendorDlv.loadError') })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchProviders() }, [])

  // فصل الشركات حسب النوع
  const directProviders = providers.filter(p => !p.provider_id.startsWith('ecotrack_'))
  const ecotrackProviders = providers.filter(p => p.provider_id.startsWith('ecotrack_'))
  const displayedProviders = activeTab === 'direct' ? directProviders : ecotrackProviders

  const openModal = (provider: DeliveryProvider) => {
    setActiveModal(provider)
    setFormValues({})
    setShowFields({})
    setTestResult(null)
    setMessage(null)
  }

  const handleTestConnection = async () => {
    if (!activeModal) return
    setTesting(true)
    setTestResult(null)
    try {
      const { data } = await api.post(
        `/vendor/delivery/${activeModal.provider_id}/test-connection/`,
        formValues,
      )
      setTestResult(data)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string; error?: string } } }
      setTestResult({
        ok: false,
        message: e.response?.data?.message || e.response?.data?.error || t('vendorDlv.testFail'),
      })
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    if (!activeModal) return
    setSaving(true)
    try {
      await api.post(`/vendor/delivery/${activeModal.provider_id}/save/`, {
        ...formValues,
        is_enabled: true,
      })
      setMessage({ type: 'success', text: t('vendorDlv.saved') })
      fetchProviders()
      setTimeout(() => setActiveModal(null), 1200)
    } catch {
      setMessage({ type: 'error', text: t('vendorDlv.saveError') })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (providerId: string) => {
    if (!confirm(t('vendorDlv.deleteConfirm'))) return
    try {
      await api.delete(`/vendor/delivery/${providerId}/delete/`)
      fetchProviders()
    } catch {
      setMessage({ type: 'error', text: t('vendorDlv.deleteError') })
    }
  }

  return (
    <VendorLayout>
      <div className="space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <Truck className="text-primary" size={28} />
            {t('vendorDlv.title')}
          </h1>
          <p className="text-gray-500 mt-1 text-sm">{t('vendorDlv.sub')}</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 bg-gray-100 p-1 rounded-2xl w-fit">
          <button
            onClick={() => setActiveTab('direct')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
              activeTab === 'direct'
                ? 'bg-white text-primary shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Zap size={15} />
            {t('vendorDlv.tabDirect')}
            <Badge variant={activeTab === 'direct' ? 'default' : 'secondary'} className="text-xs">
              {directProviders.length}
            </Badge>
          </button>
          <button
            onClick={() => setActiveTab('ecotrack')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
              activeTab === 'ecotrack'
                ? 'bg-white text-primary shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Globe size={15} />
            {t('vendorDlv.tabEcotrack')}
            <Badge variant={activeTab === 'ecotrack' ? 'default' : 'secondary'} className="text-xs">
              {ecotrackProviders.length}
            </Badge>
          </button>
        </div>

        {/* Tab description */}
        {activeTab === 'direct' ? (
          <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 text-sm text-blue-700 flex items-start gap-2">
            <Zap size={16} className="mt-0.5 shrink-0" />
            <span>{t('vendorDlv.directDesc')}</span>
          </div>
        ) : (
          <div className="bg-purple-50 border border-purple-100 rounded-xl px-4 py-3 text-sm text-purple-700 flex items-start gap-2">
            <Globe size={16} className="mt-0.5 shrink-0" />
            <span>{t('vendorDlv.ecotrackDesc')}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="animate-spin text-primary" size={40} />
          </div>
        ) : displayedProviders.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <EmptyState
                icon={Truck}
                title={t('vendorDlv.emptyTitle')}
                description={t('vendorDlv.emptySub')}
              />
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-5 gap-3">
            {displayedProviders.map(provider => {
              const logoUrl = toProxyUrl(provider.logo_url)
              return (
                <Card
                  key={provider.provider_id}
                  className={`overflow-hidden flex flex-col group transition-all ${
                    provider.is_enabled
                      ? 'border-primary/40 shadow-primary/10 shadow-md'
                      : 'hover:shadow-md'
                  }`}
                >
                  {/* Logo Area */}
                  <div className="relative w-full aspect-[4/3] bg-gray-50 flex items-center justify-center overflow-hidden p-3">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={provider.name}
                        className="w-full h-full object-contain max-w-[90%] max-h-[90%]"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none'
                          ;(e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden')
                        }}
                      />
                    ) : null}
                    <div className={`${logoUrl ? 'hidden' : ''} flex items-center justify-center w-full h-full`}>
                      <Truck size={32} className="text-gray-300" />
                    </div>

                    {/* Active badge */}
                    {provider.is_enabled && (
                      <Badge variant="success" className="absolute top-1.5 right-1.5 text-[8px] px-1.5 py-0.5 gap-0.5">
                        <CheckCircle size={8} /> {t('vendorDlv.enabled')}
                      </Badge>
                    )}
                  </div>

                  {/* Card Footer */}
                  <CardContent className="p-2.5 flex flex-col gap-1.5">
                    <h3 className="font-bold text-gray-800 text-[10px] text-center leading-tight line-clamp-2">
                      {provider.name}
                    </h3>

                    {provider.is_enabled ? (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openModal(provider)}
                          className="flex-1 h-7 text-[10px] font-semibold text-gray-600 px-1"
                        >
                          <Settings size={10} /> {t('vendorDlv.configure')}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(provider.provider_id)}
                          title={t('vendorDlv.disableTitle')}
                          className="h-7 w-7 text-red-400 hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 size={10} />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => openModal(provider)}
                        className="h-7 text-[11px] font-bold gap-0.5"
                      >
                        <Truck size={11} /> {t('vendorDlv.connectNow')}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal — شادكن Dialog */}
      {activeModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-l from-primary/5 to-primary/10 px-6 py-5 border-b border-primary/10 flex items-center gap-3">
              {toProxyUrl(activeModal.logo_url) ? (
                <div className="w-12 h-12 rounded-xl bg-white border border-gray-100 flex items-center justify-center overflow-hidden shadow-sm p-1">
                  <img src={toProxyUrl(activeModal.logo_url)!} alt={activeModal.name} className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Truck size={22} className="text-primary" />
                </div>
              )}
              <div>
                <h2 className="font-bold text-gray-900">{activeModal.name}</h2>
                <p className="text-xs text-gray-500">{t('vendorDlv.apiKeysSub')}</p>
              </div>
            </div>

            <CardContent className="p-6 space-y-4">
              {message && (
                <div className={`flex items-center gap-2 p-3 rounded-xl text-sm font-medium ${
                  message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                }`}>
                  {message.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
                  {message.text}
                </div>
              )}

              {activeModal.required_fields.map(field => {
                // التسميات تأتي من الخادم بالعربية — نترجمها محلياً حسب اللغة الحالية
                const group = activeModal.provider_id.startsWith('ecotrack_') ? 'ecotrack' : activeModal.provider_id
                const label = t(`vendorDlv.providerFields.${group}.${field.key}.label`, { defaultValue: field.label })
                const placeholder = t(`vendorDlv.providerFields.${group}.${field.key}.placeholder`, { defaultValue: field.placeholder })
                return (
                  <div key={field.key}>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">{label}</label>
                    <div className="relative">
                      <Input
                        type={field.type === 'password' && !showFields[field.key] ? 'password' : 'text'}
                        value={formValues[field.key] || ''}
                        onChange={e => setFormValues({ ...formValues, [field.key]: e.target.value })}
                        placeholder={placeholder}
                        className="pr-11 font-mono"
                      />
                      {field.type === 'password' && (
                        <button
                          type="button"
                          onClick={() => setShowFields({ ...showFields, [field.key]: !showFields[field.key] })}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          {showFields[field.key] ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}

              {testResult && (
                <div className={`flex items-center gap-2 p-3 rounded-xl text-sm font-medium ${
                  testResult.ok
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-600 border border-red-200'
                }`}>
                  {testResult.ok ? <CheckCircle size={16} /> : <XCircle size={16} />}
                  {testResult.message}
                </div>
              )}

              <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs text-amber-700 leading-relaxed">
                {t('vendorDlv.keysSafe')}
              </div>
            </CardContent>

            {/* Modal Footer */}
            <div className="px-6 pb-6 flex gap-3">
              <Button
                variant="outline"
                onClick={() => setActiveModal(null)}
                className="flex-1"
              >
                {t('vendorDlv.cancel')}
              </Button>
              <Button
                variant="secondary"
                onClick={handleTestConnection}
                disabled={testing}
                className="flex-1 gap-2"
              >
                {testing ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                {testing ? t('vendorDlv.testing') : t('vendorDlv.testConnection')}
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 gap-2"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {t('vendorDlv.saveSettings')}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </VendorLayout>
  )
}
