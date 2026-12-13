import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Search, User, LogOut, LayoutDashboard, Menu, X, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { useCart } from '../../store/cartStore'
import { useAuth } from '../../store/authStore'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../ui/language-switcher'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const { count } = useCart()
  const { user, logout, isLoggedIn } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) navigate(`/products?search=${encodeURIComponent(searchQuery)}`)
  }

  return (
    <header className="bg-gradient-to-l from-[#0F1622] via-[#1B2436] to-[#0F1622] border-b border-white/10 sticky top-0 z-50 backdrop-blur-md">
      <div className="container mx-auto px-4 h-16 flex items-center gap-4">
        {/* Mobile menu button — أول عنصر: بجانب الشعار بنمط أمازون (يمين عربي / يسار فرنسي) */}
        <button className="md:hidden p-2 text-slate-300" onClick={() => setMenuOpen(!menuOpen)} aria-label={t('layout.openMenu')}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
          <img src="/dzmart.png" alt="DZ MART" className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl ring-1 ring-white/15 group-hover:ring-[#FFB25A]/60 transition-all" />
          <span className="text-white font-extrabold text-xl tracking-wide group-hover:text-[#FFB25A] transition-colors">DZ MART</span>
        </Link>

        {/* Search */}
        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('common.searchPlaceholder')}
            className="w-full ps-10 pe-4 py-2.5 bg-white/[0.07] rounded-full border border-white/10 focus:border-[#FF5E00] focus:bg-[#0F1622]/80 focus:ring-2 focus:ring-[#FF5E00]/25 outline-none transition-all text-sm text-slate-100 placeholder:text-slate-500 backdrop-blur-sm"
          />
          <button type="submit" className="absolute start-3 top-2.5 text-slate-400 hover:text-[#FFB25A] transition">
            <Search size={20} />
          </button>
        </form>

        {/* Nav Links */}
        <nav className="hidden md:flex items-center gap-1 mr-auto">
          <Link to="/products" className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-[#FFB25A] hover:bg-white/10 rounded-lg transition">
            {t('nav.products')}
          </Link>
          <Link to="/shops" className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-[#FFB25A] hover:bg-white/10 rounded-lg transition">
            {t('nav.shops')}
          </Link>
          <Link to="/vendor/register" className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-[#FFB25A] hover:bg-white/10 rounded-lg transition">
            {t('nav.startSelling')}
          </Link>
          <Link to="/vendor/login" className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-[#FFB25A] hover:bg-white/10 rounded-lg transition">
            {t('nav.vendorLogin')}
          </Link>
        </nav>

        {/* Actions — نهاية السطر على الجوال (ms-auto) */}
        <div className="flex items-center gap-2 ms-auto">
          {/* Language */}
          <LanguageSwitcher />

          {/* User */}
          {isLoggedIn() ? (
            <div className="relative group">
              <button className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-300 hover:text-[#FFB25A] hover:bg-white/10 rounded-lg transition">
                <User size={18} />
                <span className="hidden md:block">{user?.first_name || user?.username}</span>
              </button>
              <div className="absolute end-0 mt-1 w-52 bg-[#1B2436] rounded-xl shadow-2xl shadow-black/60 ring-1 ring-white/15 overflow-hidden opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                {user?.role === 'admin' && (
                  <a href="http://localhost:8000/admin" className="flex items-center gap-2 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-[#FFB25A] transition">
                    <LayoutDashboard size={16} /> {t('nav.adminPanel')}
                  </a>
                )}
                {user?.role === 'vendor' && (
                  <Link to="/vendor/dashboard" className="flex items-center gap-2 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-[#FFB25A] transition">
                    <LayoutDashboard size={16} /> {t('nav.vendorPanel')}
                  </Link>
                )}
                <Link to="/profile/orders" className="flex items-center gap-2 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-[#FFB25A] transition">
                  <ShoppingBag size={16} /> {t('nav.myPurchases')}
                </Link>
                <Link to="/profile/settings" className="flex items-center gap-2 px-4 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-[#FFB25A] transition">
                  <User size={16} /> {t('nav.accountSettings')}
                </Link>
                <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-3 text-sm text-red-400 hover:bg-red-500/15 hover:text-red-300 transition border-t border-white/10">
                  <LogOut size={16} /> {t('common.logout')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <Link to="/login" className="hidden md:flex items-center gap-2 px-3.5 py-1.5 text-[13px] font-semibold text-slate-300 border border-slate-600 rounded-full hover:bg-white/10 hover:text-white transition">
                <User size={15} /> {t('common.login')}
              </Link>
              <Link to="/register" className="hidden md:flex items-center gap-2 px-3.5 py-1.5 text-[13px] font-semibold bg-[#FF5E00] text-white rounded-full hover:bg-[#E83A00] shadow-lg shadow-[#FF5E00]/25 transition">
                <User size={15} /> {t('common.register')}
              </Link>
            </>
          )}

          {/* Cart — آخر عنصر في الشريط */}
          <Link to="/cart" className="relative p-2 text-slate-300 hover:text-[#FFB25A] hover:bg-white/10 rounded-full transition">
            <ShoppingCart size={22} />
            {count() > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold shadow">
                {count()}
              </span>
            )}
          </Link>

          {/* هاتف: أيقونة المستخدم تسدل الدخول والتسجيل */}
          {!isLoggedIn() && (
            <div className="relative md:hidden">
              <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="p-2 text-slate-300 hover:text-[#FFB25A] transition">
                <User size={20} />
              </button>
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute end-0 top-full mt-2 z-50 w-36 bg-[#1B2436] rounded-xl shadow-2xl shadow-black/60 ring-1 ring-white/15 py-1">
                    <Link to="/login" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2.5 text-sm text-slate-200 hover:bg-white/10 transition">{t('nav.loginPage')}</Link>
                    <Link to="/register" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2.5 text-sm text-[#FFB25A] font-bold hover:bg-white/10 transition">{t('nav.registerPage')}</Link>
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="md:hidden bg-[#0F1622] border-t border-white/10 px-4 py-4 space-y-2">
          <form onSubmit={handleSearch} className="flex relative mb-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('common.searchShort')}
              className="w-full ps-10 pe-4 py-2 bg-white/[0.07] border border-white/10 rounded-full outline-none text-sm text-slate-100 placeholder:text-slate-500"
            />
            <button type="submit" className="absolute start-3 top-2 text-slate-400"><Search size={18} /></button>
          </form>
          <Link to="/products" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.products')}</Link>
          <Link to="/shops" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.shops')}</Link>
          {isLoggedIn() && (
            <>
              {user?.role === 'vendor' && (
                <Link to="/vendor/dashboard" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.vendorPanel')}</Link>
              )}
              {user?.role === 'admin' && (
                <a href="http://localhost:8000/admin" className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.adminPanel')}</a>
              )}
              <Link to="/profile/orders" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.myPurchases')}</Link>
              <Link to="/profile/settings" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.accountSettings')}</Link>
            </>
          )}
          {!isLoggedIn() && (
            <Link to="/vendor/register" onClick={() => setMenuOpen(false)} className="block px-4 py-2 text-slate-200 font-medium hover:text-[#FFB25A] rounded-lg">{t('nav.becomeVendor')}</Link>
          )}
        </div>
      )}
    </header>
  )
}
