// Google Analytics 4 — تحليلات الموقع ككل، تُشاهدها الإدارة من analytics.google.com
// لا يُحمَّل أي سكربت إلا إذا عُرّف VITE_GA_ID في dzmart-frontend/.env
const GA_ID = import.meta.env.VITE_GA_ID as string | undefined

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function initAnalytics(): void {
  if (!GA_ID || window.gtag) return

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  document.head.appendChild(script)

  window.dataLayer = window.dataLayer || []
  // نفس آلية gtag.js الرسمية: كل استدعاء يُدفع إلى dataLayer
  window.gtag = (...args: unknown[]) => {
    window.dataLayer!.push(args)
  }
  window.gtag('js', new Date())
  window.gtag('config', GA_ID)
}

// الموقع SPA: جوجل لا يرى التنقل بين الصفحات، لذا نرسل page_view عند كل تغيير مسار
export function trackPageView(path: string): void {
  if (!GA_ID || !window.gtag) return
  window.gtag('event', 'page_view', { page_path: path })
}
