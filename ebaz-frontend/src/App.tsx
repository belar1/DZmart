import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import StoreLayout from './components/layouts/StoreLayout'
import HomePage from './pages/store/HomePage'
import ProductsPage from './pages/store/ProductsPage'
import ProductDetailPage from './pages/store/ProductDetailPage'
import CartPage from './pages/store/CartPage'
import CheckoutPage from './pages/store/CheckoutPage'
import ShopsPage from './pages/store/ShopsPage'
import ShopDetailPage from './pages/store/ShopDetailPage'
import CustomerOrdersPage from './pages/store/CustomerOrdersPage'
import CustomerSettingsPage from './pages/store/CustomerSettingsPage'
import VendorLoginPage from './pages/vendor/VendorLoginPage'
import VendorRegisterPage from './pages/vendor/VendorRegisterPage'
import VendorDashboard from './pages/vendor/VendorDashboard'
import VendorProductsPage from './pages/vendor/VendorProductsPage'
import VendorOrdersPage from './pages/vendor/VendorOrdersPage'
import VendorInventoryPage from './pages/vendor/VendorInventoryPage'
import VendorSettingsPage from './pages/vendor/VendorSettingsPage'
import VendorDeliveryPage from './pages/vendor/VendorDeliveryPage'
import LoginPage from './pages/LoginPage'
import { useAuth } from './store/authStore'

function ProtectedVendorRoute({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isVendor, isAdmin } = useAuth()
  if (!isLoggedIn()) return <Navigate to="/vendor/login" replace />
  if (!isVendor() && !isAdmin()) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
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
          <Route path="/profile/orders" element={<CustomerOrdersPage />} />
          <Route path="/profile/settings" element={<CustomerSettingsPage />} />
        </Route>

        {/* Auth */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/vendor/login" element={<VendorLoginPage />} />
        <Route path="/vendor/register" element={<VendorRegisterPage />} />


        {/* Vendor Protected Routes */}
        <Route path="/vendor/dashboard" element={<ProtectedVendorRoute><VendorDashboard /></ProtectedVendorRoute>} />
        <Route path="/vendor/products" element={<ProtectedVendorRoute><VendorProductsPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/inventory" element={<ProtectedVendorRoute><VendorInventoryPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/orders" element={<ProtectedVendorRoute><VendorOrdersPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/delivery" element={<ProtectedVendorRoute><VendorDeliveryPage /></ProtectedVendorRoute>} />
        <Route path="/vendor/settings" element={<ProtectedVendorRoute><VendorSettingsPage /></ProtectedVendorRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
