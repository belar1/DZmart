import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  role: 'customer' | 'vendor' | 'admin' | 'staff'
  supplier_id?: number
  shop_id?: number
  is_approved?: boolean
  supplier_name?: string
  staff_role?: 'orders' | 'full'
}

interface AuthStore {
  user: User | null
  access_token: string | null
  refresh_token: string | null
  login: (user: User, access: string, refresh: string) => void
  logout: () => void
  setUser: (user: User) => void
  isLoggedIn: () => boolean
  isVendor: () => boolean
  isAdmin: () => boolean
  isStaff: () => boolean
  /** المساعد بصلاحية الطلبات فقط */
  isOrdersStaff: () => boolean
}

export const useAuth = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      access_token: null,
      refresh_token: null,
      login: (user, access, refresh) => {
        localStorage.setItem('access_token', access)
        localStorage.setItem('refresh_token', refresh)
        set({ user, access_token: access, refresh_token: refresh })
      },
      logout: () => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        set({ user: null, access_token: null, refresh_token: null })
      },
      setUser: (user) => set({ user }),
      isLoggedIn: () => !!get().user,
      isVendor: () => get().user?.role === 'vendor',
      isAdmin: () => get().user?.role === 'admin',
      isStaff: () => get().user?.role === 'staff',
      isOrdersStaff: () => get().user?.role === 'staff' && get().user?.staff_role === 'orders',
    }),
    { name: 'ebaz-auth' }
  )
)

// Cross-tab session sync: persist does not listen to storage events, so an
// already-open tab keeps a stale user (e.g. admin) while another tab logs in
// as someone else. Rehydrating on storage keeps every tab on the LAST login.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'ebaz-auth') {
      useAuth.persist.rehydrate()
    }
  })
}