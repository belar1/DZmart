import { useState, useEffect, useRef } from 'react'
import { Store, Camera, Save, AlertCircle, CheckCircle } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { useAuth } from '../../store/authStore'

export default function VendorSettingsPage() {
  const { user, setUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [form, setForm] = useState({
    name: '',
    public_name: '',
    description: '',
    email: '',
    phone: '',
    username: '',
  })

  useEffect(() => {
    api.get('/vendor/shop/').then(res => {
      setForm({
        name: res.data.name || '',
        public_name: res.data.public_name || '',
        description: res.data.description || '',
        email: res.data.email || '',
        phone: res.data.phone || '',
        username: res.data.username || '',
      })
    }).catch(() => {})
  }, [user])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage({ type: '', text: '' })
    try {
      await api.patch('/vendor/shop/', form)
      // حدّث اسم المستخدم في الجلسة الحالية كي يظهر في الشريط فوراً
      if (user && form.username && user.username !== form.username) {
        setUser({ ...user, username: form.username })
      }
      setMessage({ type: 'success', text: 'تم حفظ الإعدادات بنجاح' })
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setMessage({ type: 'error', text: msg || 'حدث خطأ أثناء حفظ الإعدادات' })
    } finally {
      setSaving(false)
    }
  }



  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900">إعدادات المتجر</h1>
          <p className="text-gray-500 mt-1">تحكم في هوية متجرك وكيف يظهر للعملاء</p>
        </div>

        {message.text && (
          <div className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-6 text-sm border ${message.type === 'success' ? 'bg-green-50 text-green-600 border-green-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Visual Identity */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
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

          {/* Basic Info */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="font-bold text-gray-900 mb-6 flex items-center gap-2 text-lg">
              <Store size={20} className="text-primary" /> معلومات المتجر
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">الاسم العلني للمتجر *</label>
                <input required value={form.public_name} onChange={e => setForm({...form, public_name: e.target.value})}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary transition text-sm" placeholder="مثلاً: متجر التقنية الحديثة" />
                <p className="text-[10px] text-gray-400 mt-1">هذا هو الاسم الذي سيظهر للعملاء في واجهة المتجر.</p>
              </div>
              
              <div className="md:col-span-2">
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">وصف المتجر</label>
                <textarea rows={4} value={form.description} onChange={e => setForm({...form, description: e.target.value})}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary transition text-sm resize-none" placeholder="اكتب نبذة عن متجرك وما تقدمه للعملاء..." />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">البريد الإلكتروني للتواصل</label>
                <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary transition text-sm" placeholder="store@example.com" />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">رقم هاتف المتجر</label>
                <input type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary transition text-sm" placeholder="05XXXXXXXX" />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">اسم المستخدم</label>
                <input required value={form.username} onChange={e => setForm({...form, username: e.target.value})}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-primary transition text-sm" placeholder="اسم الدخول إلى لوحة التحكم" />
                <p className="text-[10px] text-gray-400 mt-1">يُستخدم لتسجيل الدخول — إن تغيّره استخدمه في المرة القادمة.</p>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving}
              className="bg-primary hover:bg-primary/90 text-white px-10 py-4 rounded-xl font-extrabold text-lg shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 disabled:opacity-60 flex items-center gap-2">
              {saving ? 'جاري الحفظ...' : <><Save size={20} /> حفظ التغييرات</>}
            </button>
          </div>
        </form>
      </div>
    </VendorLayout>
  )
}