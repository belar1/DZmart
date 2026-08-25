import { useState, useEffect, useRef } from 'react'
import { Store, Camera, Pencil, Check, X, AlertCircle, CheckCircle, Loader2 } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'

// حقول الإعدادات — كل حقل يُعدَّل وحده بأيقونة القلم
const FIELDS = [
  { key: 'supplier_name', label: 'اسم البائع', type: 'text', placeholder: 'مثلاً: متجر الحر', hint: 'اسمك في سجلات المنصة — يتحدث تلقائياً في صفحات الإدارة.' },
  { key: 'public_name', label: 'الاسم العلني للمتجر', type: 'text', placeholder: 'مثلاً: متجر التقنية الحديثة', hint: 'هذا هو الاسم الذي سيظهر للعملاء في واجهة المتجر.' },
  { key: 'description', label: 'وصف المتجر', type: 'textarea', placeholder: 'اكتب نبذة عن متجرك وما تقدمه للعملاء...', hint: '' },
  { key: 'email', label: 'البريد الإلكتروني للتواصل', type: 'email', placeholder: 'store@example.com', hint: '' },
  { key: 'phone', label: 'رقم هاتف المتجر', type: 'tel', placeholder: '05XXXXXXXX', hint: '' },
] as const

export default function VendorSettingsPage() {
  const { user, setUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [savingField, setSavingField] = useState<string | null>(null)
  const [editField, setEditField] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null)
  const [form, setForm] = useState<Record<string, string>>({
    supplier_name: '', public_name: '', description: '', email: '', phone: '',
  })
  const backup = useRef<Record<string, string>>({})

  useEffect(() => {
    api.get('/vendor/shop/').then(res => {
      if (user && user.shop_id !== res.data.id) {
        setUser({ ...user, shop_id: res.data.id })
      }
      setForm({
        supplier_name: res.data.supplier_name || '',
        public_name: res.data.public_name || '',
        description: res.data.description || '',
        email: res.data.email || '',
        phone: res.data.phone || '',
      })
    }).catch(() => {})
  }, [])

  const startEdit = (key: string) => {
    backup.current[key] = form[key] || ''
    setEditField(key)
  }

  const cancelEdit = (key: string) => {
    setForm(prev => ({ ...prev, [key]: backup.current[key] ?? prev[key] }))
    setEditField(null)
  }

  const saveField = async (key: string) => {
    setSavingField(key)
    setMessage(null)
    try {
      await api.patch('/vendor/shop/', { [key]: form[key] })
      backup.current[key] = form[key]
      if (key === 'supplier_name' && user) {
        setUser({ ...user, supplier_name: form[key] })
      }
      setEditField(null)
      setMessage({ type: 'success', text: 'تم الحفظ بنجاح' })
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setMessage({ type: 'error', text: msg || 'حدث خطأ أثناء الحفظ' })
    } finally {
      setSavingField(null)
    }
  }

  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900">إعدادات المتجر</h1>
          <p className="text-gray-500 mt-1">انقر على القلم بجانب أي حقل لتعديله</p>
        </div>

        {message && (
          <div className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-6 text-sm border ${message.type === 'success' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            {message.text}
            <button onClick={() => setMessage(null)} className="mr-auto text-gray-400 hover:text-gray-600">✕</button>
          </div>
        )}

        {/* الهوية البصرية */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <h2 className="font-bold text-gray-900 mb-6 flex items-center gap-2 text-lg">
            <Camera size={20} className="text-primary" /> الهوية البصرية
          </h2>
          <div className="flex items-center gap-8">
            <div className="relative group">
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" />
              <div className="w-32 h-32 bg-primary/5 rounded-3xl flex items-center justify-center text-primary border-2 border-dashed border-primary/20 overflow-hidden">
                <Store size={48} />
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-2 -right-2 bg-white shadow-lg border border-gray-100 p-2 rounded-full text-primary hover:scale-110 transition">
                <Camera size={18} />
              </button>
            </div>
            <div className="flex-1">
              <div className="font-bold text-gray-800">شعار المتجر</div>
              <p className="text-xs text-gray-400 mt-1">يفضل استخدام صورة مربعة بحجم 512x512 بكسل على الأقل. صيغ JPG أو PNG.</p>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="mt-3 text-sm font-bold text-primary hover:underline">تغيير الصورة</button>
            </div>
          </div>
        </div>

        {/* معلومات المتجر — كل حقل بقلم تعديل مستقل */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="font-bold text-gray-900 mb-2 flex items-center gap-2 text-lg">
            <Store size={20} className="text-primary" /> معلومات المتجر
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {FIELDS.map(f => {
            const editing = editField === f.key
            const value = form[f.key] || ''
            return (
              <div key={f.key} className={`border border-gray-100 rounded-xl p-4 bg-gray-50/40 ${f.type === 'textarea' ? 'md:col-span-2' : ''}`}>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="text-xs text-gray-400">{f.label}</div>
                  <div className="flex items-center gap-1">
                    {editing ? (
                      <>
                        <button onClick={() => saveField(f.key)} disabled={savingField === f.key} title="حفظ"
                          className="p-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition disabled:opacity-50">
                          {savingField === f.key ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                        </button>
                        <button onClick={() => cancelEdit(f.key)} title="إلغاء"
                          className="p-1.5 bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200 transition">
                          <X size={15} />
                        </button>
                      </>
                    ) : (
                      <button onClick={() => startEdit(f.key)} title="تعديل"
                        className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition">
                        <Pencil size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {editing ? (
                  f.type === 'textarea' ? (
                    <textarea
                      autoFocus
                      rows={3}
                      value={form[f.key]}
                      onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                      placeholder={f.placeholder}
                      className="w-full border border-primary/40 rounded-xl px-3 py-2 text-sm outline-none focus:border-primary resize-none bg-white text-gray-800"
                    />
                  ) : (
                    <input
                      type={f.type}
                      autoFocus
                      value={form[f.key]}
                      onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                      onKeyDown={e => { if (e.key === 'Enter') saveField(f.key) }}
                      placeholder={f.placeholder}
                      className="w-full border border-primary/40 rounded-xl px-3 py-2 text-sm outline-none focus:border-primary bg-white text-gray-800"
                    />
                  )
                ) : (
                  <div className="text-sm text-gray-800 whitespace-pre-wrap break-words">
                    {value || <span className="text-gray-300">غير محدد</span>}
                  </div>
                )}
                {f.hint && <div className="text-[10px] text-gray-400 mt-1.5">{f.hint}</div>}
              </div>
            )
          })}
          </div>
        </div>
      </div>
    </VendorLayout>
  )
}
