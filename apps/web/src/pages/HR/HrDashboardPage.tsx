import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import { loadStoredSession } from '../../lib/auth';

interface EmployeeSummary {
  id: string;
  employeeCode?: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  status?: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

interface DepartmentSummary {
  id: string;
  name: string;
  code?: string;
  employeeCount: number;
}

const BAR_SHADES = ['bg-[#0E836C]', 'bg-[#3B9B87]', 'bg-[#63B4A3]', 'bg-[#89C9BB]', 'bg-[#A8D8CE]'];

const STATUS_BADGE: Record<'ACTIVE' | 'ON_LEAVE' | 'INACTIVE', string> = {
  ACTIVE: 'bg-emerald-50 text-[#0E836C]',
  ON_LEAVE: 'bg-amber-50 text-amber-700',
  INACTIVE: 'bg-red-50 text-red-600',
};

// returns greeting text based on local hour
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HrDashboardPage() {
  const session = loadStoredSession();
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // loads employees and departments from workforce-service for dashboard metrics
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ employees: EmployeeSummary[] }>('/employees'),
      apiRequest<{ departments: DepartmentSummary[] }>('/departments'),
    ])
      .then(([empRes, deptRes]) => {
        if (!active) return;
        if (Array.isArray(empRes?.employees)) {
          setEmployees(empRes.employees);
        }
        if (Array.isArray(deptRes?.departments)) {
          setDepartments(deptRes.departments);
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

  // headcount breakdown by status
  const activeCount = useMemo(
    () => employees.filter((e) => (e.status ?? 'ACTIVE') === 'ACTIVE').length,
    [employees],
  );

  const onLeaveCount = useMemo(
    () => employees.filter((e) => e.status === 'ON_LEAVE').length,
    [employees],
  );

  const inactiveCount = useMemo(
    () => employees.filter((e) => e.status === 'INACTIVE').length,
    [employees],
  );

  // prefers department counts from backend, falls back to grouping employees client-side
  const departmentDistribution = useMemo(() => {
    if (departments.length > 0) {
      return [...departments]
        .sort((a, b) => b.employeeCount - a.employeeCount)
        .map((d) => ({ name: d.name, count: d.employeeCount }));
    }

    const counts = new Map<string, number>();
    for (const emp of employees) {
      const dept = emp.department?.trim() || 'General';
      counts.set(dept, (counts.get(dept) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [departments, employees]);

  const maxDeptCount = Math.max(1, ...departmentDistribution.map((d) => d.count));
  const departmentCount =
    departments.length > 0 ? departments.length : departmentDistribution.length;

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
          <p className="text-[11px] text-gray-500 mt-1">
            {loading ? 'Loading...' : `${onLeaveCount} on leave · ${inactiveCount} inactive`}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Departments</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : String(departmentCount).padStart(2, '0')}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">Across the organization</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Tenant Isolation</p>
          <p className="text-sm font-bold text-[#0E836C] mt-3 truncate">
            {session?.user.companyId ?? 'Scoped'}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">JWT company-scoped access</p>
        </div>
      </div>

      {/* Department Overview + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-gray-900">Department Overview</h3>
            <Link
              to="/hr/departments"
              className="text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58]"
            >
              Manage →
            </Link>
          </div>
          <p className="text-xs text-gray-500">Employee distribution across departments</p>

          {loading ? (
            <p className="text-xs text-gray-400 py-8 text-center">Loading departments...</p>
          ) : departmentDistribution.length === 0 ? (
            <div className="mt-6 py-8 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200">
              <p className="text-xs font-semibold text-gray-700">No departments created yet</p>
              <p className="text-[11px] text-gray-400 mt-1">
                Create departments to see headcount distribution here.
              </p>
            </div>
          ) : (
            <div className="space-y-4 mt-5">
              {departmentDistribution.slice(0, 5).map((dept, index) => {
                const pct =
                  dept.count === 0 ? 0 : Math.max(8, Math.round((dept.count / maxDeptCount) * 100));
                const barColor = BAR_SHADES[index % BAR_SHADES.length];

                return (
                  <div key={dept.name} className="flex items-center gap-4">
                    <span className="w-36 text-xs font-medium text-gray-700 truncate">
                      {dept.name}
                    </span>
                    <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-xs font-semibold text-gray-700">
                      {dept.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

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
      </div>

      {/* Recent Employees */}
      <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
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
            {employees.slice(0, 5).map((emp) => {
              const empStatus = emp.status ?? 'ACTIVE';
              return (
                <Link
                  key={emp.id}
                  to={`/hr/employees/${emp.id}`}
                  className="py-3 px-2 -mx-2 rounded-lg hover:bg-gray-50/70 flex items-center justify-between gap-4 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-900 truncate">
                      {emp.name}{' '}
                      {emp.employeeCode && (
                        <span className="font-normal text-gray-400">({emp.employeeCode})</span>
                      )}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {emp.designation} · {emp.department} · {emp.email}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${STATUS_BADGE[empStatus]}`}
                  >
                    {empStatus}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
