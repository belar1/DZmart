import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * تنسيق السعر للعرض — يفصل الآلاف بفراغ (1 000) وليس بنقطة (1.000)
 * لأن 'ar-DZ' يعرض 1000 كـ "1.000" في المتصفحات الحديثة.
 */
export function formatPrice(value: number | string | null | undefined): string {
  const n = Number(value)
  if (!Number.isFinite(n)) return "—"
  return n.toLocaleString("fr-DZ")
}
