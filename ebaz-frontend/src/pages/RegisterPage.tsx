import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { User, Lock, Eye, EyeOff, Mail, AlertCircle, CheckCircle } from 'lucide-react'
import { useAuth } from '../store/authStore'
import api from '../lib/api'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../components/ui/language-switcher'

// Customer registration page component
export default function RegisterPage() {
  const { isLoggedIn } = useAuth()
  const { t } = useTranslation()

  const [form, setForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    password2: '',
    terms_accepted: false,
  })
  const [showPass, setShowPass] = useState(false)
  const [showPass2, setShowPass2] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    // Validate passwords match
    if (form.password !== form.password2) {
      setError(t('auth.register.errMismatch'))
      return
    }
    // Validate password length
    if (form.password.length < 8) {
      setError(t('auth.register.errShort'))
      return
    }
    // Validate terms acceptance
    if (!form.terms_accepted) {
      setError(t('auth.register.errTerms'))
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/register/', {
        username: form.username,
        email: form.email,
        first_name: form.first_name,
        last_name: form.last_name,
        password: form.password,
        password2: form.password2,
      })
      login(data.user, data.tokens.access, data.tokens.refresh)
      setSuccess(true)
      setTimeout(() => navigate('/'), 2500)
    } catch (err: any) {
      const data = err.response?.data
      if (data) {
        const msgs = Object.values(data).flat().join(' — ')
        setError(msgs || t('auth.register.errGeneric'))
      } else {
        setError(t('auth.register.errServer'))
      }
    } finally {
      setLoading(false)
    }
  }

  // Success state after registration
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#1B2436] via-[#151D2E] to-[#0F1622] flex items-center justify-center p-4" dir="rtl">
        <div className="bg-white/[0.06] backdrop-blur-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/12 p-10 max-w-md w-full text-center">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={52} className="text-green-500" />
          </div>
          <h2 className="text-2xl font-extrabold text-white mb-2">{t('auth.register.successTitle')} 🎉</h2>
          <p className="text-slate-400 mb-2">{t('auth.register.successSub')}</p>
          <p className="text-gray-400 text-sm">{t('auth.register.successRedirect')}</p>
          <div className="mt-6 flex justify-center">
            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        </div>
      </div>
    )
  }


  // المسجل من قبل (عند تحميل الصفحة) يُحوَّل مباشرة — بعد كل الخطافات التزاماً بقواعد React
  if (isLoggedIn()) return <Navigate to="/" replace />
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1B2436] via-[#151D2E] to-[#0F1622] flex items-center justify-center p-4 py-12" dir="rtl">
      <div className="w-full max-w-lg">
        <div className="bg-white/[0.06] backdrop-blur-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/12 p-8">
          <div className="flex items-center justify-between gap-4 mb-6 pb-5 border-b border-white/10">
            <div className="flex items-center gap-4">
              <img src="/dzorai.svg" alt="DZORAI" className="h-14 w-14 rounded-xl ring-1 ring-white/15 shrink-0" />
              <h1 className="text-xl font-extrabold text-white">{t('auth.register.welcome')}</h1>
            </div>
            <LanguageSwitcher />
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-500/10 text-red-300 border-red-400/30 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle size={18} /> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1.5 block text-right">{t('auth.register.firstName')}</label>
                <input required value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})}
                  className="w-full px-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-right text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.register.firstName')} />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1.5 block text-right">{t('auth.register.lastName')}</label>
                <input required value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})}
                  className="w-full px-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-right text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.register.lastName')} />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block text-right">{t('auth.register.username')}</label>
              <div className="relative">
                <input required value={form.username} onChange={e => setForm({...form, username: e.target.value})}
                  className="w-full pr-12 pl-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-right text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.register.username')} />
                <User size={18} className="absolute right-4 top-3.5 text-gray-400" />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block text-right">{t('auth.register.email')}</label>
              <div className="relative">
                <input type="email" required value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                  className="w-full pr-12 pl-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-right text-slate-100 placeholder:text-slate-500"
                  placeholder="example@email.com" />
                <Mail size={18} className="absolute right-4 top-3.5 text-gray-400" />
              </div>
            </div>



            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block text-right">{t('auth.register.password')}</label>
              <div className="relative">
                <input required type={showPass ? 'text' : 'password'} value={form.password} onChange={e => setForm({...form, password: e.target.value})}
                  className="w-full px-12 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-right text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.register.passwordPh')} />
                <Lock size={18} className="absolute right-4 top-3.5 text-gray-400" />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute left-4 top-3 text-gray-400 hover:text-gray-600">
                  {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block text-right">{t('auth.register.password2')}</label>
              <div className="relative">
                <input required type={showPass2 ? 'text' : 'password'} value={form.password2} onChange={e => setForm({...form, password2: e.target.value})}
                  className="w-full px-12 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-right text-slate-100 placeholder:text-slate-500"
                  placeholder={t('auth.register.password2Ph')} />
                <Lock size={18} className="absolute right-4 top-3.5 text-gray-400" />
                <button type="button" onClick={() => setShowPass2(!showPass2)} className="absolute left-4 top-3 text-gray-400 hover:text-gray-600">
                  {showPass2 ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* Terms and Conditions Checkbox */}
            <div className="flex items-center gap-3 text-right">
              <input
                type="checkbox"
                checked={form.terms_accepted}
                onChange={e => setForm({...form, terms_accepted: e.target.checked})}
                className="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer"
              />
              <label className="text-sm text-gray-600 cursor-pointer">
                {t('auth.register.terms')} <span className="text-primary font-medium hover:underline">{t('auth.register.termsLink')}</span> {t('auth.register.termsAnd')}
              </label>
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-[#FF5E00] hover:bg-[#E83A00] text-white py-4 rounded-xl font-bold text-lg transition-all shadow-xl shadow-[#FF5E00]/30 disabled:opacity-60 flex items-center justify-center gap-2 mt-6">
              {loading ? t('auth.register.submitting') : t('auth.register.submit')}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-gray-50 text-center text-sm text-gray-500">
            {t('auth.register.hasAccount')}{' '}
            <Link to="/login" className="text-[#FFB25A] font-bold hover:underline">{t('auth.register.loginLink')}</Link>
          </div>
          
          <div className="mt-4 text-center">
            <Link to="/vendor/register" className="text-slate-400 hover:text-[#FFB25A] transition text-xs">{t('auth.register.vendorRegister')}</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
