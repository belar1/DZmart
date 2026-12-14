import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'
import { applyLang } from '../../i18n'

/** مبدّل اللغة — يعرض اللغة الأخرى وينقر لتبديلها (يتضمن قلب الاتجاه RTL/LTR) */
export default function LanguageSwitcher({ variant = 'dark' }: { variant?: 'dark' | 'light' }) {
  const { i18n } = useTranslation()
  const isAr = i18n.language?.startsWith('ar')
  const next = isAr ? 'fr' : 'ar'
  const label = isAr ? 'FR' : 'ع'

  const styles =
    variant === 'dark'
      ? 'border border-slate-600 text-slate-300 hover:bg-white/10 hover:text-white'
      : 'border border-gray-300 text-gray-700 hover:bg-gray-100'

  return (
    <button
      onClick={() => applyLang(next)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-bold transition ${styles}`}
      title={isAr ? 'Français' : 'العربية'}
    >
      <Languages size={15} /> {label}
    </button>
  )
}
