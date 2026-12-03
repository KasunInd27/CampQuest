import { Routes, Route } from 'react-router-dom';
import { PublicLayout, AdminLayout } from './components/layouts';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import UserDashboard from './pages/UserDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import SupportPage from './pages/SupportPage';
import PackageDetails from './pages/PackageDetails';
import Packages from './pages/Packages';
import Categories from './pages/Categories';
import SalesProducts from './pages/SalesProducts';
import RentalProducts from './pages/RentalProducts';
import Shop from './pages/Shop';
import Rent from './pages/Rent';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import PaymentMethod from './pages/PaymentMethod';
import Success from './pages/Success';
import RentalOrders from './pages/RentalOrders';
import SalesOrders from './pages/SalesOrders';
import AdminSupportTickets from './components/AdminSupportTickets';
import AdminFeedback from './components/AdminFeedback';
import BlogPosts from './pages/BlogPosts';
import AdminBlogPosts from './components/AdminBlogPosts';
import UsersList from './components/UsersList';
import AboutUs from './pages/About';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyOTP from './pages/VerifyOTP';
import RefundPolicy from './pages/RefundPolicy';
import DeliveryPolicy from './pages/DeliveryPolicy';
import RentalTerms from './pages/RentalTerms';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';

function App() {
  return (
    <Routes>
      {/* Auth Pages (without public header/footer) */}
      <Route
        path="/login"
        element={
          <PublicLayout hideHeaderFooter>
            <Login />
          </PublicLayout>
        }
      />
      <Route
        path="/register"
        element={
          <PublicLayout hideHeaderFooter>
            <Register />
          </PublicLayout>
        }
      />

      {/* Public Storefront & Informational Pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/packages/:slug" element={<PackageDetails />} />
        <Route path="/rent" element={<Rent />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/payment-method" element={<PaymentMethod />} />
        <Route path="/success" element={<Success />} />
        <Route path="/blog" element={<BlogPosts />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="verify-otp" element={<VerifyOTP />} />
        <Route path="/refund-policy" element={<RefundPolicy />} />
        <Route path="/delivery-policy" element={<DeliveryPolicy />} />
        <Route path="/rental-terms" element={<RentalTerms />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />
        <Route path="reset-password" element={<ResetPassword />} />
      </Route>

      {/* Authenticated Customer Account */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <UserDashboard />
          </ProtectedRoute>
        }
      />

      {/* Admin Portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="categories" element={<Categories />} />
        <Route path="packages" element={<Packages />} />
        <Route path="sales-products" element={<SalesProducts />} />
        <Route path="rental-products" element={<RentalProducts />} />
        <Route path="rental-orders" element={<RentalOrders />} />
        <Route path="sales-orders" element={<SalesOrders />} />
        <Route path="support-tickets" element={<AdminSupportTickets />} />
        <Route path="feedback" element={<AdminFeedback />} />
        <Route path="blog-posts" element={<AdminBlogPosts />} />
        <Route path="users" element={<UsersList />} />
      </Route>
    </Routes>
  );
}

export default App;
