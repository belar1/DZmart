/**
 * تتبع السلة المهجورة
 *
 * يراقب نموذج الطلب: بمجرد اكتمال اسم صالح ورقم صحيح ويتوقف الزبون
 * 3 ثوانٍ دون إرسال، تُرسل البيانات للخادم (UPSERT بمفتاح الجلسة —
 * سجل واحد لكل تبويب).
 *
 * عند إغلاق الصفحة تُجرّب إرسال أخير عبر navigator.sendBeacon.
 * الالتقاط للمستخدمين المسجلين فقط — نفس شرط إتمام الطلب.
 * كل فشل يُبتلع — التتبع لا يجوز أن يضر بتدفق الطلب إطلاقاً.
 */
import { useCallback, useEffect, useRef } from 'react'
import { useAuth } from "../store/authStore"
import api from './api'

const DEBOUNCE_MS = 3000
const SESSION_KEY = 'dzmart_abandon_session'
const LEGACY_SESSION_KEY = 'ebaz_abandon_session'

function getSessionKey(): string {
  let key = sessionStorage.getItem(SESSION_KEY)
  if (!key) key = sessionStorage.getItem(LEGACY_SESSION_KEY)
  if (!key) {
    key = (crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`) + '-tab'
  }
  sessionStorage.setItem(SESSION_KEY, key)
  sessionStorage.removeItem(LEGACY_SESSION_KEY)
  return key
}

export interface AbandonSnapshot {
  customer_name: string
  phone: string
  wilaya?: string
  commune?: string
  address?: string
  delivery_type?: 'home' | 'desk'
  items: Array<{ product_id: number; supplier_id: number; quantity: number }>
}

function isValidPhone(v: string): boolean {
  return /^0[5-7]\d{8}$/.test(v.replace(/\D/g, ''))
}

function isValidName(v: string): boolean {
  return v.trim().length >= 2
}

/**
 * useAbandonTracking(getSnapshot)
 *
 * getSnapshot: يُقرأ عند كل محاولة إرسال — يعيد بيانات النموذج الحالية
 * أو null إذا لا شيء يستحق الالتقاط.
 *
 * يعيد:
 * - scheduleCapture: تستدعيه الصفحات عند كل تغيير في النموذج (debounce داخلي)
 * - markComplete: تستدعى بعد نجاح الطلب — توقف كل التتبع
 */
export function useAbandonTracking(getSnapshot: () => AbandonSnapshot | null) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSent = useRef('')
  const completed = useRef(false)
  const getSnapshotRef = useRef(getSnapshot)
  getSnapshotRef.current = getSnapshot

  const maybeSend = useCallback((beacon = false) => {
    if (completed.current) return
    if (!useAuth.getState().isLoggedIn()) return
    const snapshot = getSnapshotRef.current()
    if (!snapshot) return
    if (!isValidName(snapshot.customer_name) || !isValidPhone(snapshot.phone)) return
    const fingerprint = JSON.stringify(snapshot)
    if (fingerprint === lastSent.current && !beacon) return
    lastSent.current = fingerprint

    const sessionKey = getSessionKey()
    if (beacon && navigator.sendBeacon) {
      // sendBeacon لا يحمل توكن المصادقة — إن رفضه الخادم فلا ضرر،
      // والمسار الأساسي (fetch عبر debounce) هو الذي يحفظ السجل
      try {
        navigator.sendBeacon('/api/abandoned/capture/',
          new Blob([JSON.stringify({ session_key: sessionKey, ...snapshot })],
            { type: 'application/json' }))
      } catch { /* مبتلع */ }
      return
    }
    api.post('/abandoned/capture/', { session_key: sessionKey, ...snapshot })
      .catch(() => { /* مبتلع — التتبع لا يظهر للزبون أبداً */ })
  }, [])

  useEffect(() => {
    const onLeave = () => maybeSend(true)
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [maybeSend])

  const scheduleCapture = useCallback(() => {
    if (completed.current) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => maybeSend(false), DEBOUNCE_MS)
  }, [maybeSend])

  const markComplete = useCallback(() => {
    completed.current = true
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return { scheduleCapture, markComplete }
}
