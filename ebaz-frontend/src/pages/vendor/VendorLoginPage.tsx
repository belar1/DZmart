import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { User, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../../components/ui/language-switcher'

export default function VendorLoginPage() {
  const [form, setForm] = useState({ username: '', password: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()

  // نموذج الدخول متاح دائماً — الدخول بحساب جديد يستبدل الجلسة السابقة.

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('/auth/login/', form)
      const role = data.user.role
      if (role !== 'vendor' && role !== 'admin' && role !== 'staff') {
        setError(t('auth.vendorLogin.errNotVendor'))
        setLoading(false)
        return
      }
      login(data.user, data.tokens.access, data.tokens.refresh)
      // المساعد يدخل من نفس الباب — يوجّه لطلباته مباشرة
      navigate(role === 'staff' ? '/vendor/orders' : '/vendor/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.error || t('auth.vendorLogin.errGeneric'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1B2436] via-[#151D2E] to-[#0F1622] flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex flex-col items-center gap-3 group">
            <img src="/dzorai.svg" alt="DZORAI" className="h-20 w-20 rounded-2xl ring-1 ring-white/15 group-hover:ring-[#FFB25A]/60 transition-all" />
            <span className="text-white font-extrabold text-2xl tracking-wide">DZORAI</span>
          </Link>
          <p className="text-slate-400 mt-2">{t('auth.vendorLogin.subtitle')}</p>
          <div className="mt-3 flex justify-center"><LanguageSwitcher /></div>
        </div>

        <div className="bg-white/[0.06] backdrop-blur-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/12 p-8">
          <h1 className="text-2xl font-extrabold text-white mb-2">{t('auth.vendorLogin.title')}</h1>
          <p className="text-slate-400 text-sm mb-8">{t('auth.vendorLogin.subtitle2')}</p>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-100 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle size={18} /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorLogin.username')}</label>
              <div className="relative">
                <input required value={form.username} onChange={e => setForm({...form, username: e.target.value})}
                  className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.vendorLogin.usernamePh')} />
                <User size={18} className="absolute left-3 top-3.5 text-slate-500" />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorLogin.password')}</label>
              <div className="relative">
                <input required type={showPass ? 'text' : 'password'} value={form.password} onChange={e => setForm({...form, password: e.target.value})}
                  className="w-full pl-10 pr-12 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.vendorLogin.passwordPh')} />
                <Lock size={18} className="absolute left-3 top-3.5 text-slate-500" />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3 text-slate-500 hover:text-slate-300">
                  {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-[#FF5E00] hover:bg-[#E83A00] text-white py-4 rounded-xl font-bold text-lg transition-all hover:-translate-y-0.5 shadow-xl shadow-[#FF5E00]/30 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
              {loading ? t('auth.vendorLogin.submitting') : t('auth.vendorLogin.submit')}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-500">
            {t('auth.vendorLogin.noAccount')}{' '}
            <Link to="/vendor/register" className="text-primary font-bold hover:underline">{t('auth.vendorLogin.registerLink')}</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
