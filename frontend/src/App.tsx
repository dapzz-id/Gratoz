import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AccountPage } from './pages/AccountPage';
import { AdminPortalPage } from './pages/admin/AdminPortalPage';
import { AuthPage } from './pages/AuthPage';
import { BusinessPortalPage } from './pages/business/BusinessPortalPage';
import { StaffLoginPage } from './pages/business/StaffLoginPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryOffersPage } from './pages/CategoryOffersPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HelpCenterPage } from './pages/HelpCenterPage';
import { HomePage } from './pages/HomePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OfferDetailPage } from './pages/OfferDetailPage';
import { ManagementPortalPage } from './pages/operations/ManagementPortalPage';
import { MarketingPortalPage } from './pages/operations/MarketingPortalPage';
import { VoucherQrPage } from './pages/VoucherQrPage';
import { VouchersPage } from './pages/VouchersPage';
import { WelcomePage } from './pages/WelcomePage';

function MainShellLayout() {
  const { user, loading, hasEntered } = useAuth();
  const location = useLocation();

  if (location.pathname === '/' && !user && !hasEntered) {
    if (loading) {
      return (
        <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-4 border-[#0B7A4B] border-t-transparent animate-spin" />
        </div>
      );
    }
    return <WelcomePage />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route element={<MainShellLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/category/:slug" element={<CategoryOffersPage />} />
              <Route path="/offers/:slug" element={<OfferDetailPage />} />
              <Route path="/vouchers" element={<VouchersPage />} />
              <Route path="/vouchers/:id" element={<VoucherQrPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/help" element={<HelpCenterPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/register" element={<AuthPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/business" element={<BusinessPortalPage />} />
              <Route path="/business/staff-login" element={<StaffLoginPage />} />
              <Route path="/marketing" element={<MarketingPortalPage />} />
              <Route path="/management" element={<ManagementPortalPage />} />
              <Route path="/admin" element={<AdminPortalPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
