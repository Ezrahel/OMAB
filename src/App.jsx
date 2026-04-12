import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import MainLayout from './layouts/MainLayout';
import Home from './pages/Home';
import About from './pages/About';
import Services from './pages/Services';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Checkout from './pages/Checkout';
import DashboardLayout from './layouts/DashboardLayout';
import AdminLayout from './layouts/AdminLayout'; // Import Admin Layout
import CustomerDashboard from './pages/customer/Dashboard';
import BrowseProducts from './pages/customer/Browse';
import CustomerPharmacies from './pages/customer/Pharmacies';
import Prescriptions from './pages/customer/Prescriptions';
import CustomerOrders from './pages/customer/Orders';
import CustomerSettings from './pages/customer/Settings';
import PharmacyDashboard from './pages/pharmacy/Dashboard';
import CustomerRegister from './pages/customer/Register';
import PharmacyRegister from './pages/pharmacy/Register';
import PharmacyInventory from './pages/pharmacy/Inventory';
import PharmacyOrders from './pages/pharmacy/Orders';
import PharmacyPrescriptions from './pages/pharmacy/Prescriptions';
import AdminDashboard from './pages/admin/Dashboard';
import AdminPharmacies from './pages/admin/Pharmacies';
import Roles from './pages/admin/Roles';
import AdminProducts from './pages/admin/Products';
import AdminOrders from './pages/admin/Orders';
import UserPanels from './pages/admin/UserPanels';
import Wholesale from './pages/customer/Wholesale';

import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import NotFound from './pages/NotFound';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If we have a user but no profile yet, and we need roles, wait for profile
  if (allowedRoles && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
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
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="services" element={<Services />} />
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
              <Route path="settings" element={<div className="p-10 text-center text-gray-500">Settings Page Placeholder</div>} />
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
              <Route path="settings" element={<CustomerSettings />} />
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
            </Route>
          </Routes>
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
