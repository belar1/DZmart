import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ar from './ar'
import fr from './fr'

export type Lang = 'ar' | 'fr'
export const LANG_KEY = 'dzmart-lang'
const LEGACY_LANG_KEY = 'dzorai-lang'

/** يبدّل اللغة ويضبط اتجاه الوثيقة (عربي RTL / فرنسي LTR) */
export function applyLang(lang: Lang) {
  void i18n.changeLanguage(lang)
  localStorage.setItem(LANG_KEY, lang)
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}

// ترحيل اختيار اللغة القديم مرة واحدة
const legacyLang = localStorage.getItem(LEGACY_LANG_KEY) as Lang | null
if (legacyLang && !localStorage.getItem(LANG_KEY)) {
  localStorage.setItem(LANG_KEY, legacyLang)
}
localStorage.removeItem(LEGACY_LANG_KEY)

const stored = (localStorage.getItem(LANG_KEY) as Lang) || 'ar'

i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, fr: { translation: fr } },
  lng: stored,
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
})

applyLang(stored)

export default i18n
