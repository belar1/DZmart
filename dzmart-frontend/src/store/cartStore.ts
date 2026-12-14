import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const CART_STORAGE_KEY = 'dzmart-cart'
const LEGACY_CART_STORAGE_KEY = 'ebaz-cart'

// ترحيل السلة المحفوظة من الاسم القديم
if (typeof window !== 'undefined' && localStorage.getItem(LEGACY_CART_STORAGE_KEY)) {
  if (!localStorage.getItem(CART_STORAGE_KEY)) {
    localStorage.setItem(CART_STORAGE_KEY, localStorage.getItem(LEGACY_CART_STORAGE_KEY)!)
  }
  localStorage.removeItem(LEGACY_CART_STORAGE_KEY)
}
import { resolveLineTotal } from '../lib/pricing'

export interface CartTier {
  quantity: number
  price: string
  is_most_popular: boolean
  savings: string
}

export interface CartItem {
  id: number
  name: string
  price: number
  quantity: number
  image?: string
  vendor_name: string
  supplier_id: number
  /** درجات عروض الكمية (باك العروض) — تُجلب تلقائياً إن غابت */
  quantity_tiers?: CartTier[]
}

/** إجمالي السطر: التفكيك الذكي عبر درجات العرض (نفس خوارزمية الخادم) */
export const lineTotal = (item: CartItem): number =>
  resolveLineTotal(item.price, item.quantity_tiers, item.quantity)

interface CartStore {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (id: number) => void
  updateQty: (id: number, qty: number) => void
  clear: () => void
  total: () => number
  count: () => number
  /** جلب درجات العروض للسلات القديمة أو المضافة من بطاقات بلا درجات */
  hydrateTiers: () => Promise<void>
}

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        const existing = get().items.find((i) => i.id === item.id && i.supplier_id === item.supplier_id)
        if (existing) {
          set({ items: get().items.map((i) => i.id === item.id && i.supplier_id === item.supplier_id ? { ...i, quantity: i.quantity + 1, quantity_tiers: item.quantity_tiers ?? i.quantity_tiers } : i) })
        } else {
          set({ items: [...get().items, { ...item, quantity: item.quantity || 1 }] })
        }
      },
      removeItem: (id) => set({ items: get().items.filter((i) => i.id !== id) }),
      updateQty: (id, qty) => {
        if (qty <= 0) {
          set({ items: get().items.filter((i) => i.id !== id) })
        } else {
          set({ items: get().items.map((i) => i.id === id ? { ...i, quantity: qty } : i) })
        }
      },
      clear: () => set({ items: [] }),
      total: () => get().items.reduce((sum, i) => sum + lineTotal(i), 0),
      count: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
      hydrateTiers: async () => {
        const missing = get().items.filter(i => !i.quantity_tiers?.length)
        await Promise.all(missing.map(async (item) => {
          try {
            const { default: api } = await import('../lib/api')
            const res = await api.get(`/products/${item.id}/`)
            const offer = (res.data.suppliers_available || [])
              .find((o: { supplier_id: number }) => o.supplier_id === item.supplier_id)
            if (offer?.quantity_tiers?.length) {
              set({ items: get().items.map(i =>
                i.id === item.id && i.supplier_id === item.supplier_id
                  ? { ...i, quantity_tiers: offer.quantity_tiers } : i) })
            }
          } catch { /* سلة تتبع بدون درجات — لا شيء ينكسر */ }
        }))
      },
    }),
    { name: CART_STORAGE_KEY }
  )
)
