import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { Store, User, Lock, Eye, EyeOff, Mail, AlertCircle, CheckCircle, Globe, BadgeCheck, ShieldCheck, Rocket } from 'lucide-react'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../../components/ui/language-switcher'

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
      setError(t('auth.vendorRegister.errMismatch'))
      return
    }
    if (form.password.length < 8) {
      setError(t('auth.vendorRegister.errShort'))
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/vendor/register/', {
        username: form.username,
        email: form.email,
        password: form.password,
        shop_name: form.shop_name,
        phone: '0' + form.phone,
        description: form.description,
      })
      login(data.user, data.tokens.access, data.tokens.refresh)
      setSuccess(true)
      setTimeout(() => navigate('/vendor/dashboard'), 2500)
    } catch (err: any) {
      const data = err.response?.data
      if (data) {
        const msgs = Object.values(data).flat().join(' — ')
        setError(msgs || t('auth.vendorRegister.errGeneric'))
      } else {
        setError(t('auth.vendorRegister.errServer'))
      }
    } finally {
      setLoading(false)
    }
  }

  // Success state
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#1B2436] via-[#151D2E] to-[#0F1622] flex items-center justify-center p-4" dir="rtl">
        <div className="bg-white/[0.06] backdrop-blur-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/12 p-10 max-w-md w-full text-center">
          <div className="w-24 h-24 bg-emerald-500/15 ring-1 ring-emerald-400/30 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={52} className="text-emerald-400" />
          </div>
          <h2 className="text-2xl font-extrabold text-white mb-2">{t('auth.vendorRegister.successTitle')} 🎉</h2>
          <p className="text-slate-400 mb-2">{t('auth.vendorRegister.successSub')}</p>
          <p className="text-slate-500 text-sm">{t('auth.vendorRegister.successRedirect')}</p>
          <div className="mt-6 flex justify-center">
            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1B2436] via-[#151D2E] to-[#0F1622] flex items-center justify-center p-4 py-12" dir="rtl">
      <div className="w-full max-w-lg">
        <div className="bg-white/[0.06] backdrop-blur-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/12 p-8">
          {/* الشعار + العنوان جنباً إلى جنب — بطاقة أقصر */}
          <div className="flex items-center gap-4 mb-6 pb-5 border-b border-white/10">
            <img src="/dzorai.svg" alt="DZORAI" className="h-14 w-14 rounded-xl ring-1 ring-white/15 shrink-0" />
            <div>
              <h1 className="text-xl font-extrabold text-white">{t('auth.vendorRegister.title')}</h1>
              <p className="text-slate-400 text-sm">{t('auth.vendorRegister.subtitle')}</p>
            </div>
            <div className="ms-auto"><LanguageSwitcher /></div>
          </div>

          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 text-red-300 border border-red-400/30 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* ━━━ معلومات الحساب ━━━ */}
            <p className="text-xs font-bold text-[#FFB25A] uppercase tracking-wider pt-1">{t('auth.vendorRegister.accountInfo')}</p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.username')}</label>
                <div className="relative">
                  <input
                    required
                    value={form.username}
                    onChange={e => setForm({ ...form, username: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 text-slate-100 placeholder:text-slate-500 transition text-sm"
                    placeholder="ahmed123"
                  />
                  <User size={16} className="absolute left-3 top-3.5 text-slate-500" />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.phone')}</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#FFB25A] pointer-events-none select-none" dir="ltr">+213</span>
                  <span className="absolute left-[52px] top-1/2 -translate-y-1/2 h-5 border-l border-white/20 pointer-events-none" />
                  <input
                    value={form.phone}
                    onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9) })}
                    inputMode="numeric" dir="ltr"
                    className="w-full pl-[62px] pr-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 text-slate-100 placeholder:text-slate-500 transition text-sm text-left font-mono tracking-wider"
                    placeholder="661234567"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.email')}</label>
              <div className="relative">
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 text-slate-100 placeholder:text-slate-500 transition text-sm"
                  placeholder="vendor@example.com"
                />
                <Mail size={16} className="absolute left-3 top-3.5 text-slate-500" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.password')}</label>
                <div className="relative">
                  <input
                    required
                    type={showPass ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    className="w-full pl-10 pr-10 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 text-slate-100 placeholder:text-slate-500 transition text-sm"
                    placeholder={t('auth.vendorRegister.passwordPh')}
                  />
                  <Lock size={16} className="absolute left-3 top-3.5 text-slate-500" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3 text-slate-500 hover:text-slate-300">
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.password2')}</label>
                <div className="relative">
                  <input
                    required
                    type={showPass2 ? 'text' : 'password'}
                    value={form.password2}
                    onChange={e => setForm({ ...form, password2: e.target.value })}
                    className={`w-full pl-10 pr-10 py-3 border rounded-xl outline-none focus:ring-2 transition text-sm ${
                      form.password2 && form.password !== form.password2
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                        : 'bg-white/[0.06] border border-white/10 focus:border-[#FF5E00] focus:ring-[#FF5E00]/25 text-slate-100 placeholder:text-slate-500'
                    }`}
                    placeholder={t('auth.vendorRegister.password2Ph')}
                  />
                  <Lock size={16} className="absolute left-3 top-3.5 text-slate-500" />
                  <button type="button" onClick={() => setShowPass2(!showPass2)} className="absolute right-3 top-3 text-slate-500 hover:text-slate-300">
                    {showPass2 ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {form.password2 && form.password !== form.password2 && (
                  <p className="text-red-500 text-xs mt-1">{t('auth.vendorRegister.mismatch')}</p>
                )}
              </div>
            </div>

            {/* ━━━ معلومات المتجر ━━━ */}
            <p className="text-xs font-bold text-[#FFB25A] uppercase tracking-wider pt-3">{t('auth.vendorRegister.shopInfo')}</p>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.shopName')}</label>
              <div className="relative">
                <input
                  required
                  value={form.shop_name}
                  onChange={e => handleShopName(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 text-slate-100 placeholder:text-slate-500 transition text-sm"
                  placeholder={t('auth.vendorRegister.shopNamePh')}
                />
                <Store size={16} className="absolute left-3 top-3.5 text-slate-500" />
              </div>

              {/* رابط المتجر */}
              {shopSlug && (
                <div className="mt-2 flex items-center gap-2 bg-[#FF5E00]/10 border border-[#FF5E00]/25 rounded-xl px-3 py-2">
                  <Globe size={14} className="text-[#FFB25A] shrink-0" />
                  <span className="text-xs text-slate-400 shrink-0">{t('auth.vendorRegister.shopLink')}</span>
                  <span className="text-sm font-mono text-white font-bold break-all">
                    ebaz.dz/store/<span className="text-white">{shopSlug}</span>
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300 mb-1.5 block">{t('auth.vendorRegister.description')}</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="w-full px-4 py-3 bg-white/[0.06] border border-white/10 rounded-xl outline-none focus:border-[#FF5E00] focus:ring-2 focus:ring-[#FF5E00]/25 transition text-sm resize-none text-slate-100 placeholder:text-slate-500"
                placeholder={t('auth.vendorRegister.descriptionPh')}
              />
            </div>

            {/* Terms */}
            <div className="flex items-start gap-2 text-xs text-slate-500 pt-1">
              <input type="checkbox" required id="terms" className="mt-0.5 accent-primary" />
              <label htmlFor="terms">
                {t('auth.vendorRegister.terms')}{' '}
                <a href="#" className="text-[#FFB25A] hover:underline font-medium">{t('auth.vendorRegister.termsOfUse')}</a>{' '}
                {t('auth.vendorRegister.and')}{' '}
                <a href="#" className="text-[#FFB25A] hover:underline font-medium">{t('auth.vendorRegister.privacy')}</a>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || (!!form.password2 && form.password !== form.password2)}
              className="w-full bg-[#FF5E00] hover:bg-[#E83A00] disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-xl font-bold text-lg transition-all hover:-translate-y-0.5 shadow-xl shadow-[#FF5E00]/30 flex items-center justify-center gap-2 mt-2"
            >
              {loading
                ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {t('auth.vendorRegister.submitting')}</>
                : <><Store size={20} /> {t('auth.vendorRegister.submit')}</>
              }
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-500 border-t border-white/10 pt-5">
            {t('auth.vendorRegister.hasAccount')}{' '}
            <Link to="/vendor/login" className="text-[#FFB25A] font-bold hover:underline">{t('auth.vendorRegister.loginLink')}</Link>
          </div>
        </div>

        {/* Info */}
        <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs">
          {[
            { icon: BadgeCheck, label: t('auth.vendorRegister.free'), cls: 'text-emerald-400' },
            { icon: ShieldCheck, label: t('auth.vendorRegister.secure'), cls: 'text-[#FFB25A]' },
            { icon: Rocket, label: t('auth.vendorRegister.startNow'), cls: 'text-sky-400' },
          ].map(({ icon: Icon, label, cls }) => (
            <div key={label} className="bg-white/[0.05] ring-1 ring-white/10 rounded-xl py-2.5 font-medium flex flex-col items-center gap-1">
              <Icon size={16} className={cls} />
              <span className="text-slate-300">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
