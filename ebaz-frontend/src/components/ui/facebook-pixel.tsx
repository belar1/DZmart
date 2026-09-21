import { useEffect } from 'react'

interface FacebookPixelProps {
  pixelId: string
  /** حدث إضافي للتتبع (اختياري) */
  event?: string
  /** بيانات الحدث (اختياري) */
  eventData?: Record<string, unknown>
}

/**
 * مكون Facebook Pixel للتتبع
 * يُضمّن سكريبت فيسبوك الرسمي ويتتبع PageView تلقائياً
 * 
 * الاستخدام:
 * <FacebookPixel pixelId="123456789012345" />
 * 
 * ملاحظة: يعمل فقط في الإنتاج (window.fbq موجود)
 */
export function FacebookPixel({ pixelId, event, eventData }: FacebookPixelProps) {
  useEffect(() => {
    if (!pixelId) return

    // دالة لتحميل سكريبت فيسبوك
    const loadFacebookScript = () => {
      if (typeof window === 'undefined') return
      
      // إذا كان fbq موجوداً بالفعل، لا نعيد تحميل السكريبت
      // @ts-expect-error fbq is defined by Facebook script
      if (window.fbq) return

      // @ts-expect-error fbq is defined by Facebook script
      window.fbq = function fbq(...args: unknown[]) {
        // @ts-expect-error fbq.queue is defined by Facebook script
        if ((window.fbq as any).callMethod) {
          // @ts-expect-error fbq.callMethod is defined by Facebook script
          (window.fbq as any).callMethod.apply(window.fbq, arguments)
        } else {
          // @ts-expect-error fbq.queue is defined by Facebook script
          ;(window.fbq as any).queue?.push(args)
        }
      } as any
      
      // @ts-expect-error fbq.queue is defined by Facebook script
      window.fbq.queue = []
      // @ts-expect-error fbq.version is defined by Facebook script
      window.fbq.version = '2.0'
      
      // تحميل السكريبت بشكل غير متزامن
      const script = document.createElement('script')
      script.async = true
      script.src = 'https://connect.facebook.net/en_US/fbevents.js'
      script.onload = () => {
        // تهيئة البكسل
        // @ts-expect-error fbq is defined by Facebook script
        window.fbq('init', pixelId)
        // @ts-expect-error fbq is defined by Facebook script
        window.fbq('track', 'PageView')
        // تتبع حدث إضافي إن وجد
        if (event) {
          // @ts-expect-error fbq is defined by Facebook script
          window.fbq('track', event, eventData)
        }
      }
      document.head.appendChild(script)

      // إضافة noscript fallback
      const noscript = document.createElement('noscript')
      const img = document.createElement('img')
      img.height = 1
      img.width = 1
      img.style.display = 'none'
      img.src = `https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`
      noscript.appendChild(img)
      document.head.appendChild(noscript)
    }

    loadFacebookScript()

    // تنظيف عند إلغاء التثبيت
    return () => {
      // لا نزيل السكريبت لأن فيسبوك ينصح بالاحتفاظ به
    }
  }, [pixelId, event, eventData])

  // هذا المكون لا يعرض شيئاً مرئياً
  return null
}

/**
 * دالة مساعدة لتتبع أحداث مخصصة في أي مكان في التطبيق
 * الاستخدام: trackFacebookEvent('Purchase', { value: 100, currency: 'DZD' })
 */
export function trackFacebookEvent(eventName: string, eventData?: Record<string, unknown>) {
  if (typeof window !== 'undefined') {
    // @ts-expect-error fbq is defined by Facebook script
    if (window.fbq) window.fbq('track', eventName, eventData)
  }
}

/**
 * دالة لتتبع أحداث مخصصة بالبيكسل المحدد
 */
export function trackFacebookEventWithPixel(pixelId: string, eventName: string, eventData?: Record<string, unknown>) {
  if (typeof window !== 'undefined') {
    // @ts-expect-error fbq is defined by Facebook script
    if (window.fbq) window.fbq('trackSingle', pixelId, eventName, eventData)
  }
}