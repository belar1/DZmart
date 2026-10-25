import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Store, User, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'

export default function VendorLoginPage() {
  const [form, setForm] = useState({ username: '', password: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()

  // نموذج الدخول متاح دائماً — الدخول بحساب جديد يستبدل الجلسة السابقة.

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('/auth/login/', form)
      const role = data.user.role
      if (role !== 'vendor' && role !== 'admin' && role !== 'staff') {
        setError('هذا الحساب ليس حساب بائع')
        setLoading(false)
        return
      }
      login(data.user, data.tokens.access, data.tokens.refresh)
      // المساعد يدخل من نفس الباب — يوجّه لطلباته مباشرة
      navigate(role === 'staff' ? '/vendor/orders' : '/vendor/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.error || 'بيانات تسجيل الدخول غير صحيحة')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 to-indigo-50 flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-primary font-extrabold text-3xl">
            <Store size={36} />
            <span>إيباز</span>
          </Link>
          <p className="text-gray-500 mt-2">منصة البائعين</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-8">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-2">تسجيل الدخول إلى لوحة التحكم</h1>
          <p className="text-gray-400 text-sm mb-8">للبائعين وإدارة المنصة</p>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-100 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle size={18} /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">اسم المستخدم</label>
              <div className="relative">
                <input required value={form.username} onChange={e => setForm({...form, username: e.target.value})}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  placeholder="اسم المستخدم الخاص بك" />
                <User size={18} className="absolute left-3 top-3.5 text-gray-400" />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">كلمة المرور</label>
              <div className="relative">
                <input required type={showPass ? 'text' : 'password'} value={form.password} onChange={e => setForm({...form, password: e.target.value})}
                  className="w-full pl-10 pr-12 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  placeholder="كلمة المرور" />
                <Lock size={18} className="absolute left-3 top-3.5 text-gray-400" />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3 text-gray-400 hover:text-gray-600">
                  {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-xl font-bold text-lg transition-all hover:-translate-y-0.5 shadow-lg disabled:opacity-60 flex items-center justify-center gap-2">
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
              {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-500">
            ليس لديك حساب بائع؟{' '}
            <Link to="/vendor/register" className="text-primary font-bold hover:underline">سجّل الآن مجاناً</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
