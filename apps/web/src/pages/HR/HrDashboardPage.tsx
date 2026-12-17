import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import { loadStoredSession } from '../../lib/auth';

interface EmployeeSummary {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  status?: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HrDashboardPage() {
  const session = loadStoredSession();
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    apiRequest<{ employees: EmployeeSummary[] }>('/employees')
      .then((res) => {
        if (active && Array.isArray(res.employees)) {
          setEmployees(res.employees);
        }
      })
      .catch(() => {
        // Keep dashboard visible if workforce-service is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const departmentCount = useMemo(() => {
    const names = new Set(employees.map((e) => e.department?.trim()).filter(Boolean));
    return names.size;
  }, [employees]);

  const activeCount = useMemo(
    () => employees.filter((e) => (e.status ?? 'ACTIVE') === 'ACTIVE').length,
    [employees],
  );

  const firstName = (session?.user.name || 'HR Manager').trim().split(/\s+/)[0];
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: '2-digit',
    year: 'numeric',
  });

  return (
    <div>
      {/* Greeting Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {getGreeting()}, {firstName}!
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage departments, employee onboarding, reporting structure, and workforce directory.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-lg bg-white border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-600 shadow-xs">
          <span>{todayFormatted}</span>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Employees</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : employees.length}
          </p>
          <p className="text-[11px] font-semibold text-[#0E836C] mt-1">Company directory</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Active Employees</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">{loading ? '—' : activeCount}</p>
          <p className="text-[11px] text-gray-500 mt-1">Currently active staff</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Departments</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : String(departmentCount).padStart(2, '0')}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">Active teams</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Tenant Isolation</p>
          <p className="text-sm font-bold text-[#0E836C] mt-3 truncate">
            {session?.user.companyId ?? 'Scoped'}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">JWT company-scoped access</p>
        </div>
      </div>

      {/* Quick Actions + Recent Employees */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
          <h3 className="text-sm font-bold text-gray-900">Quick Actions</h3>
          <p className="text-xs text-gray-500 mt-0.5 mb-4">Common HR workflows</p>

          <div className="space-y-2.5">
            <Link
              to="/hr/departments"
              className="block rounded-xl border border-gray-200 hover:border-[#0E836C] hover:bg-emerald-50/40 p-3.5 transition"
            >
              <p className="text-xs font-semibold text-gray-900">Manage Departments →</p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Create, edit, or delete company departments
              </p>
            </Link>

            <Link
              to="/hr/employees/new"
              className="block rounded-xl border border-gray-200 hover:border-[#0E836C] hover:bg-emerald-50/40 p-3.5 transition"
            >
              <p className="text-xs font-semibold text-gray-900">Add New Employee →</p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Onboard an employee and send login invite
              </p>
            </Link>

            <Link
              to="/hr/employees"
              className="block rounded-xl border border-gray-200 hover:border-[#0E836C] hover:bg-emerald-50/40 p-3.5 transition"
            >
              <p className="text-xs font-semibold text-gray-900">View Employee Directory →</p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Search, filter by department/status, or edit profiles
              </p>
            </Link>
          </div>
        </div>

        {/* Recent Employees */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Recent Employees</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Latest employees in your company directory
              </p>
            </div>
            <Link
              to="/hr/employees"
              className="text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58]"
            >
              View all →
            </Link>
          </div>

          {loading ? (
            <p className="text-xs text-gray-400 py-8 text-center">Loading employees...</p>
          ) : employees.length === 0 ? (
            <div className="py-10 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200">
              <p className="text-xs font-semibold text-gray-700">No employees added yet</p>
              <p className="text-[11px] text-gray-400 mt-1 mb-4">
                Start by creating a department and adding your first employee.
              </p>
              <Link
                to="/hr/employees/new"
                className="inline-flex items-center px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold transition"
              >
                + Add First Employee
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {employees.slice(0, 5).map((emp) => (
                <div key={emp.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-900 truncate">{emp.name}</p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {emp.designation} · {emp.department} · {emp.email}
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C] shrink-0">
                    {emp.status ?? 'ACTIVE'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
