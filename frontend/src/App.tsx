import { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { SocketProvider } from './contexts/SocketContext'
import { CartProvider } from './contexts/CartContext'
import { LanguageProvider } from './contexts/LanguageContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import { OfflineBanner } from './components/OfflineBanner'
import Layout from './layouts/Layout'
import PublicLayout from './layouts/PublicLayout'
import LoadingScreen from './components/ui/LoadingScreen'

const Home = lazy(() => import('./pages/Home'))
const Login = lazy(() => import('./pages/auth/Login'))
const Register = lazy(() => import('./pages/auth/Register'))
const Marketplace = lazy(() => import('./pages/marketplace/Marketplace'))
const ProductDetail = lazy(() => import('./pages/marketplace/ProductDetail'))
const Cart = lazy(() => import('./pages/marketplace/Cart'))
const Checkout = lazy(() => import('./pages/marketplace/Checkout'))
const Auctions = lazy(() => import('./pages/auctions/Auctions'))
const AuctionDetail = lazy(() => import('./pages/auctions/AuctionDetail'))
const GroupSelling = lazy(() => import('./pages/groups/GroupSelling'))
const Receipts = lazy(() => import('./pages/receipts/Receipts'))
const WeatherAlerts = lazy(() => import('./pages/weather/WeatherAlerts'))
const KisanLens = lazy(() => import('./pages/lens/KisanLens'))
const KisanAI = lazy(() => import('./pages/assistant/KisanAI'))
const MandiPrices = lazy(() => import('./pages/mandi/MandiPrices'))
const Services = lazy(() => import('./pages/services/Services'))
const GaadiConnectPublic = lazy(() => import('./pages/transport/GaadiConnectPublic'))
const TrackDelivery = lazy(() => import('./pages/transport/TrackDelivery'))
const FarmerDashboard = lazy(() => import('./pages/farmer/Dashboard'))
const FarmerProducts = lazy(() => import('./pages/farmer/Products'))
const FarmerAddProduct = lazy(() => import('./pages/farmer/AddProduct'))
const FarmerOrders = lazy(() => import('./pages/farmer/Orders'))
const FarmerNegotiations = lazy(() => import('./pages/farmer/Negotiations'))
const FarmerEarnings = lazy(() => import('./pages/farmer/Earnings'))
const FarmerProfile = lazy(() => import('./pages/farmer/Profile'))
const ConsumerDashboard = lazy(() => import('./pages/consumer/Dashboard'))
const ConsumerOrders = lazy(() => import('./pages/consumer/Orders'))
const ConsumerProfile = lazy(() => import('./pages/consumer/Profile'))
const Chat = lazy(() => import('./pages/chat/Chat'))
const TransportDashboard = lazy(() => import('./pages/transport/Dashboard'))
const TransportVehicles = lazy(() => import('./pages/transport/Vehicles'))
const TransportDeliveries = lazy(() => import('./pages/transport/Deliveries'))
const TransportEarnings = lazy(() => import('./pages/transport/Earnings'))
const TransportProfile = lazy(() => import('./pages/transport/Profile'))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminUsers = lazy(() => import('./pages/admin/Users'))
const AdminProducts = lazy(() => import('./pages/admin/Products'))
const AdminOrders = lazy(() => import('./pages/admin/Orders'))
const AdminAnalytics = lazy(() => import('./pages/admin/Analytics'))
const NotFound = lazy(() => import('./pages/NotFound'))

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
              <OfflineBanner />
              <ErrorBoundary>
                <Suspense fallback={<LoadingScreen />}>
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
                      <Route path="/assistant" element={<KisanAI />} />
                      <Route path="/transport" element={<GaadiConnectPublic />} />
                      <Route path="/track/:token" element={<TrackDelivery />} />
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
                </Suspense>
              </ErrorBoundary>
            </CartProvider>
          </SocketProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
