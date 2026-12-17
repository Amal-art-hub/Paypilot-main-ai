import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AcceptInvitePage from './pages/AcceptInvitePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RoleWorkspacePage from './pages/RoleWorkspacePage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['COMPANY_ADMIN']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hr"
          element={
            <ProtectedRoute allowedRoles={['HR_MANAGER']}>
              <RoleWorkspacePage
                portalLabel="HR Portal"
                title="HR Manager Dashboard"
                subtitle="Manage employee onboarding, salary structures, attendance, and leave approvals."
                responsibilities={[
                  'Onboard and manage company employee profiles',
                  'Configure salary structures and revision requests',
                  'Record monthly attendance and approve leave requests',
                  'Scoped strictly to your company tenant',
                ]}
              />
            </ProtectedRoute>
          }
        />

        <Route
          path="/finance"
          element={
            <ProtectedRoute allowedRoles={['FINANCE_MANAGER']}>
              <RoleWorkspacePage
                portalLabel="Finance Portal"
                title="Finance Manager Dashboard"
                subtitle="Generate monthly payroll runs, investigate AI audit anomalies, and approve payouts."
                responsibilities={[
                  'Generate monthly payroll calculations',
                  'Review AI payroll anomaly & risk audit reports',
                  'Approve or reject payroll runs and record payment status',
                  'Scoped strictly to your company tenant',
                ]}
              />
            </ProtectedRoute>
          }
        />

        <Route
          path="/employee"
          element={
            <ProtectedRoute allowedRoles={['EMPLOYEE']}>
              <RoleWorkspacePage
                portalLabel="Employee Portal"
                title="Employee Self-Service"
                subtitle="View your personal profile, attendance history, leave balances, and payslips."
                responsibilities={[
                  'View personal employment profile and salary summary',
                  'Track daily and monthly attendance records',
                  'Submit leave applications and view balances',
                  'Download approved monthly payslips',
                ]}
              />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
