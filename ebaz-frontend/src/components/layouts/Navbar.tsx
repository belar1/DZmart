import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Search, Store, User, LogOut, LayoutDashboard, Menu, X, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { useCart } from '../../store/cartStore'
import { useAuth } from '../../store/authStore'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const { count } = useCart()
  const { user, logout, isLoggedIn } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) navigate(`/products?search=${encodeURIComponent(searchQuery)}`)
  }

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto px-4 h-16 flex items-center gap-4">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 text-primary font-extrabold text-2xl shrink-0">
          <Store size={28} />
          <span>إيباز</span>
        </Link>

        {/* Search */}
        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن منتج..."
            className="w-full pr-10 pl-4 py-2.5 bg-gray-100 rounded-full border border-transparent focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20 outline-none transition-all text-sm"
          />
          <button type="submit" className="absolute right-3 top-2.5 text-gray-400 hover:text-primary transition">
            <Search size={20} />
          </button>
        </form>

        {/* Nav Links */}
        <nav className="hidden md:flex items-center gap-1 mr-auto">
          <Link to="/products" className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-primary hover:bg-primary/5 rounded-lg transition">
            المنتجات
          </Link>
          <Link to="/shops" className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-primary hover:bg-primary/5 rounded-lg transition">
            المتاجر
          </Link>
          <Link to="/vendor/register" className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-primary hover:bg-primary/5 rounded-lg transition">
            ابدأ البيع
          </Link>
          <Link to="/vendor/login" className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-primary hover:bg-primary/5 rounded-lg transition">
            دخول البائع
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 mr-2">
          {/* Cart */}
          <Link to="/cart" className="relative p-2 text-gray-600 hover:text-primary hover:bg-primary/5 rounded-full transition">
            <ShoppingCart size={22} />
            {count() > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold shadow">
                {count()}
              </span>
            )}
          </Link>

          {/* User */}
          {isLoggedIn() ? (
            <div className="relative group">
              <button className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition">
                <User size={18} />
                <span className="hidden md:block">{user?.first_name || user?.username}</span>
              </button>
              <div className="absolute left-0 mt-1 w-52 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                {user?.role === 'admin' && (
                  <a href="http://localhost:8000/admin" className="flex items-center gap-2 px-4 py-3 text-sm text-gray-700 hover:bg-primary/5 hover:text-primary transition">
                    <LayoutDashboard size={16} /> لوحة الإدارة
                  </a>
                )}
                {user?.role === 'vendor' && (
                  <Link to="/vendor/dashboard" className="flex items-center gap-2 px-4 py-3 text-sm text-gray-700 hover:bg-primary/5 hover:text-primary transition">
                    <LayoutDashboard size={16} /> لوحة البائع
                  </Link>
                )}
                <Link to="/profile/orders" className="flex items-center gap-2 px-4 py-3 text-sm text-gray-700 hover:bg-primary/5 hover:text-primary transition">
                  <ShoppingBag size={16} /> مشترياتي
                </Link>
                <Link to="/profile/settings" className="flex items-center gap-2 px-4 py-3 text-sm text-gray-700 hover:bg-primary/5 hover:text-primary transition">
                  <User size={16} /> إعدادات الحساب
                </Link>
                <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-3 text-sm text-red-500 hover:bg-red-50 transition border-t border-gray-50">
                  <LogOut size={16} /> تسجيل الخروج
                </button>
              </div>
            </div>
          ) : (
            <>
              <Link to="/login" className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 text-[13px] font-semibold text-primary border border-primary/40 rounded-full hover:bg-primary/5 transition">
                <User size={15} /> دخول
              </Link>
              <Link to="/register" className="flex items-center gap-2 px-3.5 py-1.5 text-[13px] font-semibold bg-primary text-white rounded-full hover:bg-primary/90 shadow-sm transition">
                <User size={15} /> حساب جديد
              </Link>
            </>
          )}

          {/* هاتف: أيقونة المستخدم تسدل الدخول والتسجيل */}
          {!isLoggedIn() && (
            <div className="relative sm:hidden">
              <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="p-2 text-gray-600 hover:text-primary transition">
                <User size={20} />
              </button>
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute left-0 top-full mt-2 z-50 w-36 bg-white rounded-xl shadow-xl border border-gray-100 py-1">
                    <Link to="/login" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition">تسجيل الدخول</Link>
                    <Link to="/register" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2.5 text-sm text-primary font-bold hover:bg-primary/5 transition">حساب جديد</Link>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Mobile menu button */}
          <button className="md:hidden p-2 text-gray-600" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-4 space-y-2">
          <form onSubmit={handleSearch} className="flex relative mb-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث..."
              className="w-full pr-10 pl-4 py-2 bg-gray-100 rounded-full outline-none text-sm"
            />
            <button type="submit" className="absolute right-3 top-2 text-gray-400"><Search size={18} /></button>
          </form>
          <Link to="/products" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">المنتجات</Link>
          <Link to="/shops" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">المتاجر</Link>
          {isLoggedIn() && (
            <>
              {user?.role === 'vendor' && (
                <Link to="/vendor/dashboard" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">لوحة البائع</Link>
              )}
              {user?.role === 'admin' && (
                <a href="http://localhost:8000/admin" className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">لوحة الإدارة</a>
              )}
              <Link to="/profile/orders" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">مشترياتي</Link>
              <Link to="/profile/settings" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">إعدادات الحساب</Link>
            </>
          )}
          {!isLoggedIn() && (
            <>
              <Link to="/login" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">دخول</Link>
              <Link to="/register" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-primary font-bold hover:bg-primary/5 rounded-lg">حساب جديد</Link>
              <Link to="/vendor/register" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-gray-700 font-medium hover:text-primary rounded-lg">كن بائعاً</Link>
            </>
          )}
        </div>
      )}
    </header>
  )
}
