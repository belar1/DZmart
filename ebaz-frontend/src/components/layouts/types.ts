/**
 * أنواع مشتركة بين مكونات الـ Sidebar
 */

export interface SidebarUser {
  id: number
  username: string
  email: string
  first_name?: string
  last_name?: string
  role?: 'customer' | 'vendor' | 'admin' | 'staff'
  supplier_name?: string
  is_approved?: boolean
  supplier_id?: number
  shop_id?: number
}
