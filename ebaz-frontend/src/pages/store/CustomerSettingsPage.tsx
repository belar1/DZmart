import { useState, useEffect, useRef } from 'react'
import { Pencil, Check, X, AlertCircle, CheckCircle, Loader2, MapPin, Lock } from 'lucide-react'
import UserLayout from '../../components/layouts/UserLayout'
import api from '../../lib/api'
import { useAuth } from '../../store/authStore'

// حقول الإعدادات — كل حقل يُعدَّل وحده بأيقونة القلم
const FIELDS = [
  { key: 'first_name', label: 'الاسم', type: 'text', placeholder: 'اسمك الكامل' },
  { key: 'email', label: 'البريد الإلكتروني', type: 'email', placeholder: 'example@mail.com' },
  { key: 'phone', label: 'رقم الهاتف', type: 'tel', placeholder: '05XXXXXXXX' },
  { key: 'wilaya', label: 'الولاية', type: 'text', placeholder: 'مثلاً: سطيف' },
  { key: 'city', label: 'المدينة / البلدية', type: 'text', placeholder: 'مثلاً: العلمة' },
  { key: 'address', label: 'العنوان بالتفصيل', type: 'textarea', placeholder: 'رقم الشارع، الحي، المبنى...' },
] as const

export default function CustomerSettingsPage() {
  const { user, setUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [savingField, setSavingField] = useState<string | null>(null)
  const [editField, setEditField] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null)
  const [form, setForm] = useState<Record<string, string>>({
    first_name: '', email: '', phone: '', wilaya: '', city: '', address: '',
  })
  const backup = useRef<Record<string, string>>({})

  useEffect(() => {
    api.get('/auth/me/').then(res => {
      setForm({
        first_name: res.data.first_name || '',
        email: res.data.email || '',
        phone: res.data.phone || '',
        wilaya: res.data.wilaya || '',
        city: res.data.city || '',
        address: res.data.address || '',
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
      await api.patch('/auth/me/', { [key]: form[key] })
      backup.current[key] = form[key]
      // حدّث الجلسة كي يتغير الاسم في الترويسة فوراً
      if (user && (key === 'first_name' || key === 'email')) {
        setUser({ ...user, [key]: form[key] })
      }
      setEditField(null)
      setMessage({ type: 'success', text: 'تم الحفظ بنجاح' })
    } catch (err) {
      const msgs = (err as { response?: { data?: Record<string, string[]> } })?.response?.data
      const first = msgs ? Object.values(msgs)[0]?.[0] : null
      setMessage({ type: 'error', text: first || 'حدث خطأ أثناء الحفظ' })
    } finally {
      setSavingField(null)
    }
  }

  const displayName = user?.first_name || user?.username || 'المستخدم'

  return (
    <UserLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900">إعدادات الحساب</h1>
          <p className="text-gray-500 mt-1">انقر على القلم بجانب أي حقل لتعديله</p>
        </div>

        {message && (
          <div className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-6 text-sm border ${message.type === 'success' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            {message.text}
            <button onClick={() => setMessage(null)} className="mr-auto text-gray-400 hover:text-gray-600">✕</button>
          </div>
        )}

        {/* الملف الشخصي */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex flex-col md:flex-row items-center gap-6 pb-6 border-b border-gray-50">
            <div className="relative group">
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" />
              <div className="w-24 h-24 bg-primary text-white rounded-3xl flex items-center justify-center text-3xl font-bold shadow-xl overflow-hidden">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -left-1 bg-white shadow-lg border border-gray-100 p-2 rounded-full text-primary hover:scale-110 transition">
                <Pencil size={14} />
              </button>
            </div>
            <div className="text-center md:text-right">
              <h3 className="text-xl font-bold text-gray-900">{displayName}</h3>
              <p className="text-gray-400 text-sm mt-0.5">{user?.username ? `@${user.username}` : ''}</p>
            </div>
          </div>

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
                        rows={2}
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
                    <div className="text-sm text-gray-800 break-words">
                      {value || <span className="text-gray-300">غير محدد</span>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex items-center gap-2 mt-6 pt-4 border-t border-gray-50 text-xs text-gray-400">
            <MapPin size={14} /> عنوان التوصيل المحفوظ يُستخدم تلقائياً عند إتمام الطلبات
          </div>
        </div>

        {/* Password */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2"><Lock size={20} className="text-primary" /> تغيير كلمة المرور</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="password" placeholder="كلمة المرور الحالية" className="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
            <input type="password" placeholder="كلمة المرور الجديدة" className="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
            <button className="bg-gray-900 text-white px-6 py-3 rounded-2xl font-bold text-sm hover:bg-gray-800 transition">تحديث</button>
          </div>
        </div>
      </div>
    </UserLayout>
  )
}
