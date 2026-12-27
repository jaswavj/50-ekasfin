import { lazy, Suspense, type ReactElement } from 'react';
import { HashRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import Login from '../login/Login';
import SavingsPage from '../billing/pages/loans/SavingsPage';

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
const BankMasterPage = lazy(() => import('../billing/pages/accounts/BankMasterPage'));
const ExpenseEntryPage = lazy(() => import('../billing/pages/accounts/ExpenseEntryPage'));
const CashDepositPage = lazy(() => import('../billing/pages/accounts/CashDepositPage'));
const BankTransferPage = lazy(() => import('../billing/pages/accounts/BankTransferPage'));
const CashBookPage = lazy(() => import('../billing/pages/accounts/CashBookPage'));
const BankBookPage = lazy(() => import('../billing/pages/accounts/BankBookPage'));
const LedgerPage = lazy(() => import('../billing/pages/accounts/LedgerPage'));
const DayEndPage = lazy(() => import('../billing/pages/accounts/DayEndPage'));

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
              <Route path="savings" element={<SavingsPage />} />
              <Route element={<ModuleAccessGuard />}>
                <Route path="loans/new" element={<NewLoanApplicationPage />} />
                <Route path="loans/tracker" element={<LoanTrackerPage />} />
                <Route path="loans/report" element={<BorrowerReportPage />} />
                <Route path="loans/date-report" element={<LoanDateReportPage />} />
                <Route path="loans/payments" element={<PaymentHistoryPage />} />
                <Route path="accounts/banks" element={<BankMasterPage />} />
                <Route path="accounts/expense" element={<ExpenseEntryPage />} />
                <Route path="accounts/cash-deposit" element={<CashDepositPage />} />
                <Route path="accounts/transfer" element={<BankTransferPage />} />
                <Route path="accounts/cash-book" element={<CashBookPage />} />
                <Route path="accounts/bank-book" element={<BankBookPage />} />
                <Route path="accounts/ledger" element={<LedgerPage />} />
                <Route path="accounts/day-end" element={<DayEndPage />} />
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
