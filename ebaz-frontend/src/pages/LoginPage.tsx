import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { Store, User, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuth } from '../store/authStore'
import api from '../lib/api'

export default function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login, isLoggedIn } = useAuth()
  const navigate = useNavigate()

  // المسجل دخوله لا يرى نموذج الدخول
  if (isLoggedIn()) return <Navigate to="/" replace />

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('/auth/login/', form)
      login(data.user, data.tokens.access, data.tokens.refresh)
      
      if (data.user.role === 'vendor' || data.user.role === 'admin') {
        navigate('/vendor/dashboard')
      } else {
        navigate('/')
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'بيانات تسجيل الدخول غير صحيحة')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-primary font-extrabold text-3xl">
            <Store size={36} />
            <span>إيباز</span>
          </Link>
          <p className="text-gray-500 mt-2">تسجيل الدخول إلى حسابك</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-8">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-6 text-center">أهلاً بك مجدداً</h1>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-100 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle size={18} /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block text-right">اسم المستخدم</label>
              <div className="relative">
                <input required value={form.username} onChange={e => setForm({...form, username: e.target.value})}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-right"
                  placeholder="اسم المستخدم" />
                <User size={18} className="absolute left-3 top-3.5 text-gray-400" />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block text-right">كلمة المرور</label>
              <div className="relative">
                <input required type={showPass ? 'text' : 'password'} value={form.password} onChange={e => setForm({...form, password: e.target.value})}
                  className="w-full pl-10 pr-12 py-3 border border-gray-200 rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition text-right"
                  placeholder="كلمة المرور" />
                <Lock size={18} className="absolute left-3 top-3.5 text-gray-400" />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3 text-gray-400 hover:text-gray-600">
                  {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-xl font-bold text-lg transition-all shadow-lg disabled:opacity-60 flex items-center justify-center gap-2">
              {loading ? 'جاري الدخول...' : 'دخول'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-gray-50 text-center text-sm text-gray-500">
            ليس لديك حساب؟{' '}
            <Link to="/register" className="text-primary font-bold hover:underline">أنشئ حساباً جديداً</Link>
          </div>
          
          <div className="mt-4 text-center">
            <Link to="/vendor/login" className="text-gray-400 hover:text-primary transition text-xs">تسجيل دخول البائعين ←</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
