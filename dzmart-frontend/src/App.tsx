import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'

// Scroll to top component that resets scroll position on route changes
function ScrollToTop() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname, search])

  return null
}

// إرسال مشاهدة صفحة إلى Google Analytics عند كل تغيير مسار
function PageViewTracker() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    trackPageView(pathname + search)
  }, [pathname, search])

  return null
}

initAnalytics()

import StoreLayout from './components/layouts/StoreLayout'
import UserLayout from './components/layouts/UserLayout'
import HomePage from './pages/store/HomePage'
import ProductsPage from './pages/store/ProductsPage'
import ProductDetailPage from './pages/store/ProductDetailPage'
import CartPage from './pages/store/CartPage'
import CheckoutPage from './pages/store/CheckoutPage'
import ShopsPage from './pages/store/ShopsPage'
import ShopDetailPage from './pages/store/ShopDetailPage'
import CustomerOrdersPage from './pages/store/CustomerOrdersPage'
import CustomerFollowingPage from './pages/store/CustomerFollowingPage'
import CustomerSettingsPage from './pages/store/CustomerSettingsPage'
import VendorLoginPage from './pages/vendor/VendorLoginPage'
import VendorRegisterPage from './pages/vendor/VendorRegisterPage'
import VendorDashboard from './pages/vendor/VendorDashboard'
import VendorProductsPage from './pages/vendor/VendorProductsPage'
import VendorOrdersPage from './pages/vendor/VendorOrdersPage'
import VendorAbandonedPage from './pages/vendor/VendorAbandonedPage'
import VendorTeamPage from './pages/vendor/VendorTeamPage'
import VendorReportsPage from './pages/vendor/VendorReportsPage'
import VendorSubscriptionPage from './pages/vendor/VendorSubscriptionPage'
import VendorMessagesPage from './pages/vendor/VendorMessagesPage'
import VendorInventoryPage from './pages/vendor/VendorInventoryPage'
import VendorSettingsPage from './pages/vendor/VendorSettingsPage'
import VendorIntegrationsPage from './pages/vendor/VendorIntegrationsPage'
import VendorDeliveryPage from './pages/vendor/VendorDeliveryPage'
import VendorDeliveryRatesPage from './pages/vendor/VendorDeliveryRatesPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import { useAuth } from './store/authStore'
import { initAnalytics, trackPageView } from './lib/analytics'

function ProtectedVendorRoute({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isVendor, isAdmin, isStaff } = useAuth()
  if (!isLoggedIn()) return <Navigate to="/vendor/login" replace />
  // البائع أو الأدمن (للمعاينة من لوحة الإدارة) أو المساعد يدخلون منطقة البائع
  if (!isVendor() && !isAdmin() && !isStaff()) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <PageViewTracker />
      <Routes>
        {/* Store Routes */}
        <Route element={<StoreLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/shops" element={<ShopsPage />} />
          <Route path="/shops/:id" element={<ShopDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
        </Route>

        {/* User Profile Routes (داخل UserLayout فقط — بدون Navbar/Footer) */}
        <Route element={<UserLayout />}>
          <Route path="/profile/orders" element={<CustomerOrdersPage />} />
          <Route path="/profile/following" element={<CustomerFollowingPage />} />
          <Route path="/profile/settings" element={<CustomerSettingsPage />} />
        </Route>

        {/* Auth */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/vendor/login" element={<VendorLoginPage />} />
        <Route path="/vendor/register" element={<VendorRegisterPage />} />


        {/* Vendor Protected Routes */}
        <Route path="/vendor/dashboard" element={<ProtectedVendorRoute><VendorDashboard /></ProtectedVendorRoute>} />
        <Route path="/vendor/products" element={<ProtectedVendorRoute><VendorProductsPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/inventory" element={<ProtectedVendorRoute><VendorInventoryPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/orders" element={<ProtectedVendorRoute><VendorOrdersPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/abandoned" element={<ProtectedVendorRoute><VendorAbandonedPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/reports" element={<ProtectedVendorRoute><VendorReportsPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/team" element={<ProtectedVendorRoute><VendorTeamPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/subscription" element={<ProtectedVendorRoute><VendorSubscriptionPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/messages" element={<ProtectedVendorRoute><VendorMessagesPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/delivery" element={<ProtectedVendorRoute><VendorDeliveryPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/delivery/rates" element={<ProtectedVendorRoute><VendorDeliveryRatesPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/settings" element={<ProtectedVendorRoute><VendorSettingsPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/integrations" element={<ProtectedVendorRoute><VendorIntegrationsPage /></ProtectedVendorRoute>} />
        {/* المسار القديم — إعادة توجيه للتكاملات حتى لا تنكسر الروابط المحفوظة */}
        <Route path="/vendor/pixel-settings" element={<Navigate to="/vendor/integrations" replace />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}