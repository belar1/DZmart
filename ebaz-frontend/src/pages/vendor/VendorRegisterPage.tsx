import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { Store, User, Lock, Eye, EyeOff, Mail, AlertCircle, CheckCircle, Globe } from 'lucide-react'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06FF-]/g, '')
    .replace(/--+/g, '-')
}

export default function VendorRegisterPage() {

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    password2: '',
    shop_name: '',
    phone: '',
    description: '',
  })
  const [shopSlug, setShopSlug] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [showPass2, setShowPass2] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const { login, isLoggedIn } = useAuth()
  const navigate = useNavigate()

  // المسجل من قبل (عند تحميل الصفحة) يُحوَّل مباشرة — بعد كل الخطافات التزاماً بقواعد React
  if (isLoggedIn()) return <Navigate to="/vendor/dashboard" replace />

  const handleShopName = (val: string) => {
    setForm({ ...form, shop_name: val })
    setShopSlug(slugify(val))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (form.password !== form.password2) {
      setError('كلمتا المرور غير متطابقتين')
      return
    }
    if (form.password.length < 8) {
      setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل')
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/vendor/register/', {
        username: form.username,
        email: form.email,
        password: form.password,
        shop_name: form.shop_name,
        phone: form.phone,
        description: form.description,
      })
      login(data.user, data.tokens.access, data.tokens.refresh)
      setSuccess(true)
      setTimeout(() => navigate('/vendor/dashboard'), 2500)
    } catch (err: any) {
      const data = err.response?.data
      if (data) {
        const msgs = Object.values(data).flat().join(' — ')
        setError(msgs || 'حدث خطأ أثناء التسجيل')
      } else {
        setError('تعذّر الاتصال بالخادم')
      }
    } finally {
      setLoading(false)
    }
  }

  // Success state
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/5 to-indigo-50 flex items-center justify-center p-4" dir="rtl">
        <div className="bg-white rounded-3xl shadow-xl p-10 max-w-md w-full text-center">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={52} className="text-green-500" />
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900 mb-2">تم تسجيل حسابك! 🎉</h2>
          <p className="text-gray-500 mb-2">حسابك قيد المراجعة من قبل الإدارة.</p>
          <p className="text-gray-400 text-sm">سيتم إشعارك عند قبول طلبك. جاري تحويلك...</p>
          <div className="mt-6 flex justify-center">
            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 to-indigo-50 flex items-center justify-center p-4 py-12" dir="rtl">
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-primary font-extrabold text-3xl">
            <Store size={36} />
            <span>إيباز</span>
          </Link>
          <p className="text-gray-500 mt-2 text-sm">افتح متجرك الإلكتروني مجاناً</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-8">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-1">إنشاء حساب بائع</h1>
          <p className="text-gray-400 text-sm mb-7">ابدأ البيع على منصة إيباز — مجاناً تماماً</p>

          {error && (
            <div className="flex items-start gap-2 bg-red-50 text-red-600 border border-red-100 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* ━━━ معلومات الحساب ━━━ */}
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider pt-1">معلومات الحساب</p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">اسم المستخدم *</label>
                <div className="relative">
                  <input
                    required
                    value={form.username}
                    onChange={e => setForm({ ...form, username: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm"
                    placeholder="ahmed123"
                  />
                  <User size={16} className="absolute left-3 top-3.5 text-gray-400" />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">رقم الهاتف</label>
                <input
                  value={form.phone}
                  onChange={e => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm"
                  placeholder="05XXXXXXXX"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">البريد الإلكتروني *</label>
              <div className="relative">
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm"
                  placeholder="vendor@example.com"
                />
                <Mail size={16} className="absolute left-3 top-3.5 text-gray-400" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">كلمة المرور *</label>
                <div className="relative">
                  <input
                    required
                    type={showPass ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    className="w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm"
                    placeholder="8 أحرف على الأقل"
                  />
                  <Lock size={16} className="absolute left-3 top-3.5 text-gray-400" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3 text-gray-400 hover:text-gray-600">
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">تأكيد كلمة المرور *</label>
                <div className="relative">
                  <input
                    required
                    type={showPass2 ? 'text' : 'password'}
                    value={form.password2}
                    onChange={e => setForm({ ...form, password2: e.target.value })}
                    className={`w-full pl-10 pr-10 py-3 border rounded-xl outline-none focus:ring-2 transition text-sm ${
                      form.password2 && form.password !== form.password2
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                        : 'border-gray-200 focus:border-primary focus:ring-primary/20'
                    }`}
                    placeholder="أعد كتابة كلمة المرور"
                  />
                  <Lock size={16} className="absolute left-3 top-3.5 text-gray-400" />
                  <button type="button" onClick={() => setShowPass2(!showPass2)} className="absolute right-3 top-3 text-gray-400 hover:text-gray-600">
                    {showPass2 ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {form.password2 && form.password !== form.password2 && (
                  <p className="text-red-500 text-xs mt-1">كلمتا المرور غير متطابقتين</p>
                )}
              </div>
            </div>

            {/* ━━━ معلومات المتجر ━━━ */}
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider pt-3">معلومات متجرك</p>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">اسم المتجر *</label>
              <div className="relative">
                <input
                  required
                  value={form.shop_name}
                  onChange={e => handleShopName(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm"
                  placeholder="متجر الإلكترونيات الجزائري"
                />
                <Store size={16} className="absolute left-3 top-3.5 text-gray-400" />
              </div>

              {/* رابط المتجر */}
              {shopSlug && (
                <div className="mt-2 flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
                  <Globe size={14} className="text-primary shrink-0" />
                  <span className="text-xs text-gray-500">رابط متجرك:</span>
                  <span className="text-xs font-mono text-primary font-bold break-all">
                    ebaz.dz/store/<span className="text-indigo-600">{shopSlug}</span>
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">وصف المتجر (اختياري)</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-sm resize-none"
                placeholder="اكتب وصفاً مختصراً عن متجرك ومنتجاتك..."
              />
            </div>

            {/* Terms */}
            <div className="flex items-start gap-2 text-xs text-gray-500 pt-1">
              <input type="checkbox" required id="terms" className="mt-0.5 accent-primary" />
              <label htmlFor="terms">
                أوافق على{' '}
                <a href="#" className="text-primary hover:underline font-medium">شروط الاستخدام</a>{' '}
                و{' '}
                <a href="#" className="text-primary hover:underline font-medium">سياسة الخصوصية</a>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || (!!form.password2 && form.password !== form.password2)}
              className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-xl font-bold text-lg transition-all hover:-translate-y-0.5 shadow-lg flex items-center justify-center gap-2 mt-2"
            >
              {loading
                ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> جاري إنشاء الحساب...</>
                : <><Store size={20} /> إنشاء متجري</>
              }
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-500 border-t border-gray-100 pt-5">
            لديك حساب بالفعل؟{' '}
            <Link to="/vendor/login" className="text-primary font-bold hover:underline">تسجيل الدخول</Link>
          </div>
        </div>

        {/* Info */}
        <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs text-gray-500">
          {['✅ مجاني 100%', '🔒 آمن وموثوق', '🚀 ابدأ فوراً'].map(t => (
            <div key={t} className="bg-white/80 rounded-xl py-2 font-medium border border-gray-100 shadow-sm">{t}</div>
          ))}
        </div>
      </div>
    </div>
  )
}
