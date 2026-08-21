import { useState, useEffect } from 'react'
import { Truck, Settings, CheckCircle, XCircle, Eye, EyeOff, Save, Trash2, Loader2, Zap, Globe } from 'lucide-react'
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

// Improved URL converter that works in both development and production environments
function toProxyUrl(url: string | null): string | null {
  if (!url) return null
  // Return relative URLs as-is
  if (!url.startsWith('http')) return url
  
  try {
    // In development (localhost), use relative path to work with Vite proxy
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      const u = new URL(url)
      return u.pathname + u.search
    } 
    // In production, return the full URL to load images directly from the server
    else {
      return url
    }
  } catch {
    return url
  }
}

export default function VendorDeliveryPage() {
  const [providers, setProviders] = useState<DeliveryProvider[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'direct' | 'ecotrack'>('direct')
  const [activeModal, setActiveModal] = useState<DeliveryProvider | null>(null)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [showFields, setShowFields] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const fetchProviders = async () => {
    try {
      const { data } = await api.get('/vendor/delivery/')
      setProviders(data)
    } catch {
      setMessage({ type: 'error', text: 'تعذّر تحميل شركات التوصيل' })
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
      setMessage({ type: 'success', text: 'تم حفظ الإعدادات بنجاح ✅' })
      fetchProviders()
      setTimeout(() => setActiveModal(null), 1200)
    } catch {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء الحفظ' })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (providerId: string) => {
    if (!confirm('هل تريد إلغاء تفعيل هذه الشركة؟')) return
    try {
      await api.delete(`/vendor/delivery/${providerId}/delete/`)
      fetchProviders()
    } catch {
      setMessage({ type: 'error', text: 'حدث خطأ أثناء الإلغاء' })
    }
  }

  return (
    <VendorLayout>
      <div className="space-y-6" dir="rtl">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <Truck className="text-primary" size={28} />
            إدارة شركات التوصيل
          </h1>
          <p className="text-gray-500 mt-1 text-sm">فعّل شركة التوصيل المناسبة وأدخل مفاتيحك لترسيل الطلبات تلقائياً</p>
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
            API مباشر
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${
              activeTab === 'direct' ? 'bg-primary/10 text-primary' : 'bg-gray-200 text-gray-500'
            }`}>
              {directProviders.length}
            </span>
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
            منصة Ecotrack
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${
              activeTab === 'ecotrack' ? 'bg-primary/10 text-primary' : 'bg-gray-200 text-gray-500'
            }`}>
              {ecotrackProviders.length}
            </span>
          </button>
        </div>

        {/* Tab description */}
        {activeTab === 'direct' ? (
          <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 text-sm text-blue-700 flex items-start gap-2">
            <Zap size={16} className="mt-0.5 shrink-0" />
            <span>شركات التوصيل ذات الـ API الخاص — تحتاج مفاتيح حسابك الخاص مع الشركة مباشرة.</span>
          </div>
        ) : (
          <div className="bg-purple-50 border border-purple-100 rounded-xl px-4 py-3 text-sm text-purple-700 flex items-start gap-2">
            <Globe size={16} className="mt-0.5 shrink-0" />
            <span>شركات تعمل عبر منصة <strong>Ecotrack</strong> — تحتاج رابط منصتك وتوكن API الخاص بك في Ecotrack.</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="animate-spin text-primary" size={40} />
          </div>
        ) : displayedProviders.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <Truck size={48} className="text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">لا توجد شركات توصيل متاحة حالياً</p>
            <p className="text-gray-400 text-sm mt-1">يقوم المسؤول بتفعيل الشركات المتاحة</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-5 gap-3">
            {displayedProviders.map(provider => {
              const logoUrl = toProxyUrl(provider.logo_url)
              return (
                <div key={provider.provider_id}
                  className={`bg-white rounded-xl border-2 shadow-sm transition-all overflow-hidden flex flex-col group ${
                    provider.is_enabled
                      ? 'border-primary/40 shadow-primary/10'
                      : 'border-gray-100 hover:border-gray-200 hover:shadow-md'
                  }`}>

                  {/* Logo Area - العودة للحجم الصغير الذي كانت فيه الصور واضحة */}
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
                      <div className="absolute top-1.5 right-1.5 bg-green-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shadow">
                        <CheckCircle size={8} /> مفعّل
                      </div>
                    )}
                  </div>

                  {/* Card Footer - الأزرار والنصوص بحجم مناسب للبطاقة */}
                  <div className="p-2.5 flex flex-col gap-1.5 border-t border-gray-50">
                    <h3 className="font-bold text-gray-800 text-[10px] text-center leading-tight line-clamp-2">
                      {provider.name}
                    </h3>

                    {provider.is_enabled ? (
                      <div className="flex gap-1">
                        <button
                          onClick={() => openModal(provider)}
                          className="flex-1 flex items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:border-primary hover:text-primary transition"
                        >
                          <Settings size={10} /> إعداد
                        </button>
                        <button
                          onClick={() => handleDelete(provider.provider_id)}
                          className="p-1 text-red-400 hover:bg-red-50 rounded-lg border border-gray-100 transition"
                          title="إلغاء التفعيل"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => openModal(provider)}
                        className="w-full flex items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold text-white bg-primary hover:bg-primary/90 rounded-lg transition shadow-sm"
                      >
                        <Truck size={11} /> ربط الآن
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal */}
      {activeModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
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
                <p className="text-xs text-gray-500">أدخل مفاتيح الـ API الخاصة بحسابك</p>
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
                🔒 مفاتيحك محفوظة بشكل آمن ولا يمكن لأحد الاطلاع عليها إلا أنت.
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setActiveModal(null)}
                className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium hover:border-gray-300 transition text-sm"
              >
                إلغاء
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                حفظ الإعدادات
              </button>
            </div>
          </div>
        </div>
      )}
    </VendorLayout>
  )
}