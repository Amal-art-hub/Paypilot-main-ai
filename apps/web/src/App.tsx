import { SUPER_ADMIN_NAV_ITEMS } from './config/superAdminNav';
import SuperAdminDashboardPage from './pages/SuperAdmin/SuperAdminDashboardPage';
import SuperAdminCompaniesPage from './pages/SuperAdmin/SuperAdminCompaniesPage';
import SuperAdminRequestsPage from './pages/SuperAdmin/SuperAdminRequestsPage';

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './components/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { HR_NAV_ITEMS } from './config/hrNav';
import AcceptInvitePage from './pages/AcceptInvitePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HrDashboardPage from './pages/HR/HrDashboardPage';
import LoginPage from './pages/LoginPage';
import LandingPage from './pages/LandingPage';

import DepartmentsPage from './pages/HR/DepartmentsPage';
import DesignationsPage from './pages/HR/DesignationsPage';
import AddEmployeePage from './pages/HR/AddEmployeePage';
import EmployeeDirectoryPage from './pages/HR/EmployeeDirectoryPage';
import EmployeeProfilePage from './pages/HR/EmployeeProfilePage';
import EditEmployeePage from './pages/HR/EditEmployeePage';
import SalariesPage from './pages/HR/SalariesPage';
import HrLeavesPage from './pages/HR/HrLeavesPage';
import HrAttendancePage from './pages/HR/HrAttendancePage';
import { FINANCE_NAV_ITEMS } from './config/financeNav';
import FinanceDashboardPage from './pages/Finance/FinanceDashboardPage';
import SalaryApprovalsPage from './pages/Finance/SalaryApprovalsPage';

import { EMPLOYEE_NAV_ITEMS } from './config/employeeNav';
import EmployeeDashboardPage from './pages/Employee/EmployeeDashboardPage';
import EmployeeAttendancePage from './pages/Employee/EmployeeAttendancePage';
import EmployeeLeavesPage from './pages/Employee/EmployeeLeavesPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<Navigate to="/#request-onboarding" replace />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />

        {/* Platform Admin Portal */}
        <Route
          path="/super-admin"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout
                portalName="Platform Admin"
                roleLabel="Super Admin"
                navItems={SUPER_ADMIN_NAV_ITEMS}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<SuperAdminDashboardPage />} />
          <Route path="companies" element={<SuperAdminCompaniesPage />} />
          <Route path="requests" element={<SuperAdminRequestsPage />} />
          <Route path="*" element={<Navigate to="/super-admin" replace />} />
        </Route>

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
          <Route path="leaves" element={<HrLeavesPage />} />
          <Route path="attendance" element={<HrAttendancePage />} />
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
          <Route path="attendance" element={<HrAttendancePage />} />
          <Route path="*" element={<Navigate to="/finance" replace />} />
        </Route>

        {/* Employee Portal — Nested Routes inside Reusable DashboardLayout */}
        <Route
          path="/employee"
          element={
            <ProtectedRoute allowedRoles={['EMPLOYEE']}>
              <DashboardLayout
                portalName="Employee Portal"
                roleLabel="Employee"
                navItems={EMPLOYEE_NAV_ITEMS}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<EmployeeDashboardPage />} />
          <Route path="attendance" element={<EmployeeAttendancePage />} />
          <Route path="leaves" element={<EmployeeLeavesPage />} />
          <Route path="*" element={<Navigate to="/employee" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
