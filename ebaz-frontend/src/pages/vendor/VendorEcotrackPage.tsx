import { useState, useEffect } from 'react'
import { Truck, Settings, CheckCircle, XCircle, Eye, EyeOff, Save, Trash2, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'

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

export default function VendorEcotrackPage() {
  const { t } = useTranslation()
  const [providers, setProviders] = useState<DeliveryProvider[]>([])
  const [loading, setLoading] = useState(true)
  const [activeModal, setActiveModal] = useState<DeliveryProvider | null>(null)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [showFields, setShowFields] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const fetchProviders = async () => {
    try {
      const { data } = await api.get('/vendor/delivery/')
      setProviders(data.filter((p: DeliveryProvider) => p.provider_id.startsWith('ecotrack_')))
    } catch {
      setMessage({ type: 'error', text: t('vendorEco.loadError') })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchProviders() }, [])

  const openModal = (provider: DeliveryProvider) => {
    setActiveModal(provider)
    setFormValues({})
    setShowFields({})
    setMessage(null)
  }

  const handleSave = async () => {
    if (!activeModal) return
    setSaving(true)
    try {
      await api.post(`/vendor/delivery/${activeModal.provider_id}/save/`, {
        ...formValues,
        is_enabled: true,
      })
      setMessage({ type: 'success', text: t('vendorEco.saved') })
      fetchProviders()
      setTimeout(() => setActiveModal(null), 1200)
    } catch {
      setMessage({ type: 'error', text: t('vendorEco.saveError') })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (providerId: string) => {
    if (!confirm(t('vendorEco.deleteConfirm'))) return
    try {
      await api.delete(`/vendor/delivery/${providerId}/delete/`)
      fetchProviders()
    } catch {
      setMessage({ type: 'error', text: t('vendorEco.deleteError') })
    }
  }

  return (
    <VendorLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
              <Truck className="text-primary" size={28} />
              {t('vendorEco.title')}
            </h1>
            <p className="text-gray-500 mt-1 text-sm">{t('vendorEco.sub')}</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="animate-spin text-primary" size={40} />
          </div>
        ) : providers.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <Truck size={48} className="text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">{t('vendorEco.emptyTitle')}</p>
            <p className="text-gray-400 text-sm mt-1">{t('vendorEco.emptySub')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {providers.map(provider => (
              <div key={provider.provider_id}
                className={`bg-white rounded-2xl border-2 shadow-sm transition-all overflow-hidden flex flex-col ${
                  provider.is_enabled ? 'border-primary/40 shadow-primary/10' : 'border-gray-100 hover:border-gray-200'
                }`}>

                {/* Logo fills top of card */}
                <div className="relative w-full aspect-square bg-gradient-to-br from-gray-50 to-gray-100 overflow-hidden flex items-center justify-center">
                  {provider.logo_url ? (
                    <img
                      src={provider.logo_url.startsWith('http') ? provider.logo_url : provider.logo_url}
                      alt={provider.name}
                      className="max-w-full max-h-full object-contain"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                        target.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                  ) : null}
                  <div className={`${provider.logo_url ? 'hidden' : ''} w-full h-full flex items-center justify-center`}>
                    <Truck size={40} className="text-primary/40" />
                  </div>
                  {provider.is_enabled && (
                    <div className="absolute top-2 left-2 bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow">
                      <CheckCircle size={10} /> {t('vendorEco.enabled')}
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-3 flex-1 flex flex-col gap-2">
                  <h3 className="font-bold text-gray-900 text-sm text-center leading-tight">{provider.name}</h3>

                  {provider.is_enabled ? (
                    <div className="flex gap-1.5 mt-auto">
                      <button
                        onClick={() => openModal(provider)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:border-primary hover:text-primary transition"
                      >
                        <Settings size={12} /> {t('vendorEco.settings')}
                      </button>
                      <button
                        onClick={() => handleDelete(provider.provider_id)}
                        className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg border border-gray-100 transition"
                        title={t('vendorEco.disableTitle')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => openModal(provider)}
                      className="mt-auto w-full flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl transition shadow-sm"
                    >
                      <Truck size={13} /> {t('vendorEco.connectNow')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {activeModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-l from-primary/5 to-primary/10 px-6 py-5 border-b border-primary/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Truck size={22} className="text-primary" />
              </div>
              <div>
                <h2 className="font-bold text-gray-900">{activeModal.name}</h2>
                <p className="text-xs text-gray-500">{t('vendorEco.apiKeysSub')}</p>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {message && (
                <div className={`flex items-center gap-2 p-3 rounded-xl text-sm font-medium ${
                  message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                }`}>
                  {message.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
                  {message.text}
                </div>
              )}

              {activeModal.required_fields.map(field => (
                <div key={field.key}>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">{field.label}</label>
                  <div className="relative">
                    <input
                      type={field.type === 'password' && !showFields[field.key] ? 'password' : 'text'}
                      value={formValues[field.key] || ''}
                      onChange={e => setFormValues({ ...formValues, [field.key]: e.target.value })}
                      placeholder={field.placeholder}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 pr-11 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm font-mono"
                    />
                    {field.type === 'password' && (
                      <button
                        type="button"
                        onClick={() => setShowFields({ ...showFields, [field.key]: !showFields[field.key] })}
                        className="absolute left-3 top-3 text-gray-400 hover:text-gray-600"
                      >
                        {showFields[field.key] ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs text-amber-700 leading-relaxed">
                {t('vendorEco.keysSafe')}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setActiveModal(null)}
                className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium hover:border-gray-300 transition text-sm"
              >
                {t('vendorEco.cancel')}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {t('vendorEco.saveSettings')}
              </button>
            </div>
          </div>
        </div>
      )}
    </VendorLayout>
  )
}