import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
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
import Prescriptions from './pages/customer/Prescriptions';
import PharmacyDashboard from './pages/pharmacy/Dashboard';
import CustomerRegister from './pages/customer/Register';
import PharmacyRegister from './pages/pharmacy/Register';
import AdminDashboard from './pages/admin/Dashboard';
import Pharmacies from './pages/admin/Pharmacies';
import Roles from './pages/admin/Roles';
import AdminInventory from './pages/admin/Inventory';
import UserPanels from './pages/admin/UserPanels';

function App() {
  return (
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
            <Route path="checkout" element={<Checkout />} />
            <Route path="register/customer" element={<CustomerRegister />} />
            <Route path="register/pharmacy" element={<PharmacyRegister />} />
            <Route path="retail-registration" element={<PharmacyRegister />} />
          </Route>

          {/* Admin Routes */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="pharmacies" element={<Pharmacies />} />
            <Route path="roles" element={<Roles />} />
            <Route path="inventory" element={<AdminInventory />} />
            <Route path="users" element={<UserPanels />} />
            <Route path="settings" element={<div className="p-10 text-center text-gray-500">Settings Page Placeholder</div>} />
          </Route>

          {/* Protected Dashboard Routes (Simulated) */}
          <Route path="/customer" element={<DashboardLayout userType="customer" />}>
            <Route index element={<CustomerDashboard />} />
            <Route path="browse" element={<BrowseProducts />} />
            <Route path="prescriptions" element={<Prescriptions />} />
          </Route>

          <Route path="/pharmacy" element={<DashboardLayout userType="pharmacy" />}>
            <Route index element={<PharmacyDashboard />} />
          </Route>
        </Routes>
      </Router>
    </CartProvider>
  );
}

export default App;
