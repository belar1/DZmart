/**
 * تسعير عروض الكمية (باك العروض) — التفكيك الذكي.
 *
 * نفس خوارزمية الخادم حرفياً (OrderViewSet.create): أكبر باك يغطي الكمية
 * أولاً ثم يكمل بأسعار أصغر والبقية بسعر الوحدة — لا يظهر في الإجمالي
 * إلا أسعار البائع نفسه، ولا تُعاقَب الكمية الأكبر أبداً.
 */
export interface TierLike {
  quantity: number
  price: string | number
}

/** إجمالي السطر الدقيق لكمية ما في ضوء درجات العرض */
export function resolveLineTotal(
  unitPrice: number,
  tiers: TierLike[] | null | undefined,
  qty: number,
): number {
  if (!tiers?.length || qty <= 0) return unitPrice * qty
  const sorted = tiers
    .filter(t => Number(t.quantity) <= qty)
    .sort((a, b) => Number(b.quantity) - Number(a.quantity))
  let remaining = qty
  let total = 0
  for (const t of sorted) {
    const q = Number(t.quantity)
    if (remaining >= q) {
      const count = Math.floor(remaining / q)
      total += Number(t.price) * count
      remaining -= count * q
    }
  }
  return total + unitPrice * remaining
}

/** سعر القطعة الفعلي — للعرض فقط (مقرّب) ولا يدخل في أي حساب */
export function perPiecePrice(total: number, qty: number): number {
  return qty > 0 ? Math.round(total / qty) : total
}
