import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { GuestOnlyRoute } from './components/GuestOnlyRoute';
import { LiveUpdateWatcher } from './components/LiveUpdateWatcher';
import { NotFoundView } from './components/NotFoundView';
import { SeoManager } from './components/SeoManager';
import { UserGuideProvider } from './components/UserGuideModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { UserRole } from './types/gratoz';
import { AuthPromptProvider } from './context/AuthPromptContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { FeatureFlagProvider } from './context/FeatureFlagContext';
import { ToastProvider } from './context/ToastContext';
import { NativeBridge } from './native/NativeBridge';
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
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { ManagementPortalPage } from './pages/operations/ManagementPortalPage';
import { MarketingPortalPage } from './pages/operations/MarketingPortalPage';
import { PublicPartnerPage } from './pages/PublicPartnerPage';
import { TermsPage } from './pages/TermsPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { VoucherQrPage } from './pages/VoucherQrPage';
import { VouchersPage } from './pages/VouchersPage';
import { WalletPage } from './pages/WalletPage';

function MainShellLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function RoleRouteGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex-1 min-h-[60vh] flex items-center justify-center bg-[#F7FAF8]">
        <div className="w-8 h-8 rounded-full border-3 border-[#0B7A4B]/30 border-t-[#0B7A4B] animate-spin" />
      </div>
    );
  }
  if (!user || !allowedRoles.includes(user.role)) {
    return <NotFoundView />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <SeoManager />
      <NativeBridge />
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <FeatureFlagProvider>
              <AuthPromptProvider>
              <UserGuideProvider>
                <LiveUpdateWatcher />
              <Routes>
            <Route path="/welcome" element={<Navigate to="/" replace />} />
            <Route element={<MainShellLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/category/:slug" element={<CategoryOffersPage />} />
              <Route path="/offers/:slug" element={<OfferDetailPage />} />
              <Route path="/mitra/:slug" element={<PublicPartnerPage />} />
              <Route path="/vouchers" element={<VouchersPage />} />
              <Route path="/vouchers/:id" element={<VoucherQrPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/help" element={<HelpCenterPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/terms-and-conditions" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/login" element={<GuestOnlyRoute><AuthPage /></GuestOnlyRoute>} />
              <Route path="/register" element={<GuestOnlyRoute><AuthPage /></GuestOnlyRoute>} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/wallet" element={<WalletPage />} />
              <Route
                path="/business"
                element={
                  <RoleRouteGuard allowedRoles={['partner_owner', 'partner_staff', 'admin', 'superadmin']}>
                    <BusinessPortalPage />
                  </RoleRouteGuard>
                }
              />
              <Route path="/business/staff-login" element={<GuestOnlyRoute><StaffLoginPage /></GuestOnlyRoute>} />
              <Route
                path="/marketing"
                element={
                  <RoleRouteGuard allowedRoles={['marketing', 'admin', 'superadmin']}>
                    <MarketingPortalPage />
                  </RoleRouteGuard>
                }
              />
              <Route
                path="/management"
                element={
                  <RoleRouteGuard allowedRoles={['management', 'admin', 'superadmin']}>
                    <ManagementPortalPage />
                  </RoleRouteGuard>
                }
              />
              <Route
                path="/admin"
                element={
                  <RoleRouteGuard allowedRoles={['admin', 'superadmin']}>
                    <AdminPortalPage />
                  </RoleRouteGuard>
                }
              />
              <Route path="*" element={<NotFoundView />} />
            </Route>
            <Route path="*" element={<NotFoundView />} />
              </Routes>
            </UserGuideProvider>
          </AuthPromptProvider>
          </FeatureFlagProvider>
        </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
