import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import MainLayout from './layouts/MainLayout';
import Home from './pages/Home';
import { PageLoader } from './components/ui/Feedback';

// Route-level code splitting: dashboards (and Recharts) load only when visited.
const About = lazy(() => import('./pages/About'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const ForPharmacies = lazy(() => import('./pages/ForPharmacies'));
const Terms = lazy(() => import('./pages/legal/Terms'));
const Privacy = lazy(() => import('./pages/legal/Privacy'));
const Contact = lazy(() => import('./pages/Contact'));
const Login = lazy(() => import('./pages/Login'));
const Checkout = lazy(() => import('./pages/Checkout'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const NotFound = lazy(() => import('./pages/NotFound'));
const CustomerRegister = lazy(() => import('./pages/customer/Register'));
const PharmacyRegister = lazy(() => import('./pages/pharmacy/Register'));

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));

const CustomerDashboard = lazy(() => import('./pages/customer/Dashboard'));
const BrowseProducts = lazy(() => import('./pages/customer/Browse'));
const CustomerPharmacies = lazy(() => import('./pages/customer/Pharmacies'));
const Prescriptions = lazy(() => import('./pages/customer/Prescriptions'));
const CustomerOrders = lazy(() => import('./pages/customer/Orders'));
const AccountSettings = lazy(() => import('./pages/account/Settings'));
const Wholesale = lazy(() => import('./pages/customer/Wholesale'));

const PharmacyDashboard = lazy(() => import('./pages/pharmacy/Dashboard'));
const PharmacyInventory = lazy(() => import('./pages/pharmacy/Inventory'));
const PharmacyOrders = lazy(() => import('./pages/pharmacy/Orders'));
const PharmacyPrescriptions = lazy(() => import('./pages/pharmacy/Prescriptions'));
const PharmacyCustomers = lazy(() => import('./pages/pharmacy/Customers'));
const PharmacyReapply = lazy(() => import('./pages/pharmacy/Reapply'));

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminPharmacies = lazy(() => import('./pages/admin/Pharmacies'));
const Roles = lazy(() => import('./pages/admin/Roles'));
const AdminProducts = lazy(() => import('./pages/admin/Products'));
const AdminOrders = lazy(() => import('./pages/admin/Orders'));
const UserPanels = lazy(() => import('./pages/admin/UserPanels'));
const AdminInbox = lazy(() => import('./pages/admin/Inbox'));

const PageSpinner = () => <PageLoader />;

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If we have a user but no profile yet, and we need roles, wait for profile
  if (allowedRoles && !profile) {
    return <PageLoader />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    // Superadmin bypass for all admin routes
    if (profile?.is_superadmin) return children;

    if (profile?.role === 'pharmacy') return <Navigate to="/pharmacy" replace />;
    if (profile?.role === 'customer') return <Navigate to="/customer" replace />;
    if (profile?.role === 'admin') return <Navigate to="/admin" replace />;
    return <Navigate to="/" replace />;
  }

  return children;
};

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <Suspense fallback={<PageSpinner />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="how-it-works" element={<HowItWorks />} />
              <Route path="services" element={<Navigate to="/how-it-works" replace />} />
              <Route path="for-pharmacies" element={<ForPharmacies />} />
              <Route path="terms" element={<Terms />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="contact" element={<Contact />} />
              <Route path="login" element={<Login />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="reset-password" element={<ResetPassword />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="register/customer" element={<CustomerRegister />} />
              <Route path="register/pharmacy" element={<PharmacyRegister />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Admin Routes */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }>
              <Route index element={<AdminDashboard />} />
              <Route path="pharmacies" element={<AdminPharmacies />} />
              <Route path="roles" element={<Roles />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="users" element={<UserPanels />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="inbox" element={<AdminInbox />} />
              <Route path="settings" element={<AccountSettings />} />
            </Route>

            {/* Protected Dashboard Routes */}
            <Route path="/customer" element={
              <ProtectedRoute allowedRoles={['customer']}>
                <DashboardLayout userType="customer" />
              </ProtectedRoute>
            }>
              <Route index element={<CustomerDashboard />} />
              <Route path="browse" element={<BrowseProducts />} />
              <Route path="pharmacies" element={<CustomerPharmacies />} />
              <Route path="orders" element={<CustomerOrders />} />
              <Route path="prescriptions" element={<Prescriptions />} />
              <Route path="settings" element={<AccountSettings />} />
              <Route path="wholesale" element={<Wholesale />} />
            </Route>

            <Route path="/pharmacy" element={
              <ProtectedRoute allowedRoles={['pharmacy']}>
                <DashboardLayout userType="pharmacy" />
              </ProtectedRoute>
            }>
              <Route index element={<PharmacyDashboard />} />
              <Route path="inventory" element={<PharmacyInventory />} />
              <Route path="orders" element={<PharmacyOrders />} />
              <Route path="prescriptions" element={<PharmacyPrescriptions />} />
              <Route path="customers" element={<PharmacyCustomers />} />
              <Route path="reapply" element={<PharmacyReapply />} />
              <Route path="settings" element={<AccountSettings />} />
            </Route>
          </Routes>
          </Suspense>
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
