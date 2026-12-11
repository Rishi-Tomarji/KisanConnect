import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { SocketProvider } from './contexts/SocketContext'
import { CartProvider } from './contexts/CartContext'
import { LanguageProvider } from './contexts/LanguageContext'
import { ThemeProvider } from './contexts/ThemeContext'
import Layout from './layouts/Layout'
import PublicLayout from './layouts/PublicLayout'
import Home from './pages/Home'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Marketplace from './pages/marketplace/Marketplace'
import ProductDetail from './pages/marketplace/ProductDetail'
import Cart from './pages/marketplace/Cart'
import Checkout from './pages/marketplace/Checkout'
import Auctions from './pages/auctions/Auctions'
import AuctionDetail from './pages/auctions/AuctionDetail'
import GroupSelling from './pages/groups/GroupSelling'
import Receipts from './pages/receipts/Receipts'
import WeatherAlerts from './pages/weather/WeatherAlerts'
import KisanLens from './pages/lens/KisanLens'
import MandiPrices from './pages/mandi/MandiPrices'
import Services from './pages/services/Services'
import GaadiConnectPublic from './pages/transport/GaadiConnectPublic'
import FarmerDashboard from './pages/farmer/Dashboard'
import FarmerProducts from './pages/farmer/Products'
import FarmerAddProduct from './pages/farmer/AddProduct'
import FarmerOrders from './pages/farmer/Orders'
import FarmerNegotiations from './pages/farmer/Negotiations'
import FarmerEarnings from './pages/farmer/Earnings'
import FarmerProfile from './pages/farmer/Profile'
import ConsumerDashboard from './pages/consumer/Dashboard'
import ConsumerOrders from './pages/consumer/Orders'
import ConsumerProfile from './pages/consumer/Profile'
import Chat from './pages/chat/Chat'
import TransportDashboard from './pages/transport/Dashboard'
import TransportVehicles from './pages/transport/Vehicles'
import TransportDeliveries from './pages/transport/Deliveries'
import TransportEarnings from './pages/transport/Earnings'
import TransportProfile from './pages/transport/Profile'
import AdminDashboard from './pages/admin/Dashboard'
import AdminUsers from './pages/admin/Users'
import AdminProducts from './pages/admin/Products'
import AdminOrders from './pages/admin/Orders'
import AdminAnalytics from './pages/admin/Analytics'
import NotFound from './pages/NotFound'
import LoadingScreen from './components/ui/LoadingScreen'

function PrivateRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <SocketProvider>
            <CartProvider>
              <Routes>
              {/* Public Routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
                <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
                <Route path="/marketplace" element={<Marketplace />} />
                <Route path="/marketplace/:id" element={<ProductDetail />} />
                <Route path="/auctions" element={<Auctions />} />
                <Route path="/auctions/:id" element={<AuctionDetail />} />
                <Route path="/groups" element={<GroupSelling />} />
                <Route path="/receipts" element={<Receipts />} />
                <Route path="/weather" element={<WeatherAlerts />} />
                <Route path="/lens" element={<KisanLens />} />
                <Route path="/transport" element={<GaadiConnectPublic />} />
                <Route path="/mandi" element={<MandiPrices />} />
                <Route path="/services" element={<Services />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<PrivateRoute><Checkout /></PrivateRoute>} />
              </Route>

              {/* Farmer Routes */}
              <Route element={<PrivateRoute allowedRoles={['farmer']}><Layout /></PrivateRoute>}>
                <Route path="/farmer/dashboard" element={<FarmerDashboard />} />
                <Route path="/farmer/products" element={<FarmerProducts />} />
                <Route path="/farmer/products/add" element={<FarmerAddProduct />} />
                <Route path="/farmer/products/edit/:id" element={<FarmerAddProduct />} />
                <Route path="/farmer/orders" element={<FarmerOrders />} />
                <Route path="/farmer/negotiations" element={<FarmerNegotiations />} />
                <Route path="/farmer/earnings" element={<FarmerEarnings />} />
                <Route path="/farmer/profile" element={<FarmerProfile />} />
              </Route>

              {/* Consumer Routes */}
              <Route element={<PrivateRoute allowedRoles={['consumer']}><Layout /></PrivateRoute>}>
                <Route path="/consumer/dashboard" element={<ConsumerDashboard />} />
                <Route path="/consumer/orders" element={<ConsumerOrders />} />
                <Route path="/consumer/profile" element={<ConsumerProfile />} />
              </Route>

              {/* Transport Routes */}
              <Route element={<PrivateRoute allowedRoles={['transport']}><Layout /></PrivateRoute>}>
                <Route path="/transport/dashboard" element={<TransportDashboard />} />
                <Route path="/transport/vehicles" element={<TransportVehicles />} />
                <Route path="/transport/deliveries" element={<TransportDeliveries />} />
                <Route path="/transport/earnings" element={<TransportEarnings />} />
                <Route path="/transport/profile" element={<TransportProfile />} />
              </Route>

              {/* Admin Routes */}
              <Route element={<PrivateRoute allowedRoles={['admin']}><Layout /></PrivateRoute>}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/products" element={<AdminProducts />} />
                <Route path="/admin/orders" element={<AdminOrders />} />
                <Route path="/admin/analytics" element={<AdminAnalytics />} />
              </Route>

              {/* Chat Routes */}
              <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
                <Route path="/chat" element={<Chat />} />
                <Route path="/chat/:conversationId" element={<Chat />} />
              </Route>

              {/* 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </CartProvider>
        </SocketProvider>
      </AuthProvider>
    </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
