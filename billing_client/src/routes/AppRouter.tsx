import { lazy, Suspense, type ReactElement } from 'react';
import { HashRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import Login from '../login/Login';

const MainLayout = lazy(() => import('../main-layout/MainLayout'));
const AuthGuard = lazy(() => import('../auth-guard/AuthGuard'));
const SidebarProvider = lazy(() =>
  import('../context/SidebarContext').then((m) => ({ default: m.SidebarProvider }))
);
const BillingLayout = lazy(() => import('../billing/BillingLayout'));
const ModuleAccessGuard = lazy(() => import('../billing/components/ModuleAccessGuard'));
const DefaultAppRedirect = lazy(() =>
  import('../billing/components/ModuleAccessGuard').then((m) => ({ default: m.DefaultAppRedirect }))
);
const CreateUserPage = lazy(() => import('../billing/pages/users/CreateUserPage'));
const ModulePermissionPage = lazy(() => import('../billing/pages/users/PermissionPage'));
const ChangePasswordPage = lazy(() => import('../billing/pages/users/ChangePasswordPage'));
const CompanyDetailsPage = lazy(() => import('../billing/pages/admin/CompanyDetailsPage'));
const NewLoanApplicationPage = lazy(() => import('../billing/pages/loans/NewLoanApplicationPage'));
const LoanTrackerPage = lazy(() => import('../billing/pages/loans/LoanTrackerPage'));
const BorrowerReportPage = lazy(() => import('../billing/pages/loans/BorrowerReportPage'));
const LoanDateReportPage = lazy(() => import('../billing/pages/loans/LoanDateReportPage'));
const PaymentHistoryPage = lazy(() => import('../billing/pages/loans/PaymentHistoryPage'));
const DashboardPage = lazy(() => import('../billing/pages/loans/DashboardPage'));

const guard = (element: ReactElement) => <AuthGuard component={element} />;

const AppRouter = () => {
  return (
    <Router>
      <Suspense fallback={<div style={{ padding: 24, textAlign: 'center' }}>Loading…</div>}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route
            element={guard(
              <SidebarProvider>
                <MainLayout />
              </SidebarProvider>
            )}
          >
            <Route path="/app" element={<BillingLayout />}>
              <Route path="users/change-password" element={<ChangePasswordPage />} />
              <Route path="home" element={<DashboardPage />} />
              <Route element={<ModuleAccessGuard />}>
                <Route path="loans/new" element={<NewLoanApplicationPage />} />
                <Route path="loans/tracker" element={<LoanTrackerPage />} />
                <Route path="loans/report" element={<BorrowerReportPage />} />
                <Route path="loans/date-report" element={<LoanDateReportPage />} />
                <Route path="loans/payments" element={<PaymentHistoryPage />} />
                <Route path="users/create" element={<CreateUserPage />} />
                <Route path="users/permission" element={<ModulePermissionPage />} />
                <Route path="admin/company-details" element={<CompanyDetailsPage />} />
              </Route>
              <Route index element={<DefaultAppRedirect />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
};

export default AppRouter;
