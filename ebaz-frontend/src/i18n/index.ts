import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ar from './ar'
import fr from './fr'

export type Lang = 'ar' | 'fr'
export const LANG_KEY = 'dzorai-lang'

/** يبدّل اللغة ويضبط اتجاه الوثيقة (عربي RTL / فرنسي LTR) */
export function applyLang(lang: Lang) {
  void i18n.changeLanguage(lang)
  localStorage.setItem(LANG_KEY, lang)
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}

const stored = (localStorage.getItem(LANG_KEY) as Lang) || 'ar'

i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, fr: { translation: fr } },
  lng: stored,
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
})

applyLang(stored)

export default i18n
