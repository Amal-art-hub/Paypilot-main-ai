import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './components/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { HR_NAV_ITEMS } from './config/hrNav';
import AcceptInvitePage from './pages/AcceptInvitePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HrDashboardPage from './pages/HR/HrDashboardPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RoleWorkspacePage from './pages/RoleWorkspacePage';
import DepartmentsPage from './pages/HR/DepartmentsPage';
import DesignationsPage from './pages/HR/DesignationsPage';
import AddEmployeePage from './pages/HR/AddEmployeePage';
import EmployeeDirectoryPage from './pages/HR/EmployeeDirectoryPage';
import EmployeeProfilePage from './pages/HR/EmployeeProfilePage';
import EditEmployeePage from './pages/HR/EditEmployeePage';
import SalariesPage from './pages/HR/SalariesPage';
import { FINANCE_NAV_ITEMS } from './config/financeNav';
import FinanceDashboardPage from './pages/Finance/FinanceDashboardPage';
import SalaryApprovalsPage from './pages/Finance/SalaryApprovalsPage';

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

        {/* HR Portal — Nested Routes inside Reusable DashboardLayout */}
        <Route
          path="/hr"
          element={
            <ProtectedRoute allowedRoles={['HR_MANAGER']}>
              <DashboardLayout
                portalName="HR Portal"
                roleLabel="HR Manager"
                navItems={HR_NAV_ITEMS}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<HrDashboardPage />} />

          <Route path="departments" element={<DepartmentsPage />} />
          <Route path="designations" element={<DesignationsPage />} />
          <Route path="employees" element={<EmployeeDirectoryPage />} />
          <Route path="employees/new" element={<AddEmployeePage />} />
          <Route path="employees/:id" element={<EmployeeProfilePage />} />
          <Route path="employees/:id/edit" element={<EditEmployeePage />} />
          <Route path="salaries" element={<SalariesPage />} />
          <Route path="*" element={<Navigate to="/hr" replace />} />
        </Route>

        {/* Finance Portal — Nested Routes inside Reusable DashboardLayout */}
        <Route
          path="/finance"
          element={
            <ProtectedRoute allowedRoles={['FINANCE_MANAGER']}>
              <DashboardLayout
                portalName="Finance Portal"
                roleLabel="Finance Manager"
                navItems={FINANCE_NAV_ITEMS}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<FinanceDashboardPage />} />
          <Route path="revisions" element={<SalaryApprovalsPage />} />
          <Route path="*" element={<Navigate to="/finance" replace />} />
        </Route>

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
