import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../lib/api';

interface DepartmentOption {
  id: string;
  name: string;
}

interface EmployeeItem {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  reportingManagerName?: string;
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

const STATUS_BADGE: Record<EmployeeItem['status'], string> = {
  ACTIVE: 'bg-emerald-50 text-[#0E836C]',
  ON_LEAVE: 'bg-amber-50 text-amber-700',
  INACTIVE: 'bg-red-50 text-red-600',
};

const TYPE_LABEL: Record<EmployeeItem['employmentType'], string> = {
  FULL_TIME: 'Full Time',
  PART_TIME: 'Part Time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
};

const PAGE_LIMIT = 20;

// picks up to two initials for the row avatar
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function EmployeeDirectoryPage() {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [targetEmp, setTargetEmp] = useState<EmployeeItem | null>(null);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  // PATCH /employees/:id/deactivate or /reactivate and update row in place
  const handleConfirmToggle = async () => {
    if (!targetEmp) return;
    setToggling(true);
    setToggleError(null);
    try {
      const isInactive = targetEmp.status === 'INACTIVE';
      const endpoint = isInactive
        ? `/employees/${targetEmp.id}/reactivate`
        : `/employees/${targetEmp.id}/deactivate`;
      const res = await apiRequest<{ employee: EmployeeItem }>(endpoint, {
        method: 'PATCH',
      });
      setEmployees((prev) => prev.map((item) => (item.id === targetEmp.id ? res.employee : item)));
      setTargetEmp(null);
    } catch (err) {
      setToggleError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setToggling(false);
    }
  };

  // GET /departments -> populates the department filter dropdown
  useEffect(() => {
    let active = true;
    apiRequest<{ departments: DepartmentOption[] }>('/departments')
      .then((res) => {
        if (active && Array.isArray(res?.departments)) {
          setDepartments(res.departments);
        }
      })
      .catch(() => {
        // Keep directory usable even if departments fail
      });
    return () => {
      active = false;
    };
  }, []);

  // debounced GET /employees query whenever search or filters change
  useEffect(() => {
    let active = true;

    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (departmentId) params.set('departmentId', departmentId);
      if (status) params.set('status', status);

      const queryString = params.toString();
      const path = queryString ? `/employees?${queryString}` : '/employees';

      apiRequest<{ employees: EmployeeItem[] }>(path)
        .then((res) => {
          if (active && Array.isArray(res?.employees)) {
            setEmployees(res.employees);
          }
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Failed to load employees');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, departmentId, status]);

  const hasFilters = Boolean(search.trim() || departmentId || status);

  // client-side 20-row slice over the filtered directory results
  const totalPages = Math.max(1, Math.ceil(employees.length / PAGE_LIMIT));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_LIMIT;
  const paginatedEmployees = employees.slice(startIdx, startIdx + PAGE_LIMIT);

  return (
    <div>
      {/* Header Row (+ Add Employee button right inside Employees page!) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employee Directory</h1>
          <p className="text-sm text-gray-500 mt-1">
            Search, filter, and manage all employees across your organization.
          </p>
        </div>
        <Link
          to="/hr/employees/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold shadow-xs transition"
        >
          + Add Employee
        </Link>
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-xs mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <svg
              className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
              />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, code, or designation..."
              className="w-full pl-9 pr-3.5 py-2 text-xs text-gray-900 placeholder-gray-400 bg-[#F8FAFC] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            />
          </div>

          {/* Department Filter */}
          <div className="md:col-span-3">
            <select
              aria-label="Filter by department"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs text-gray-700 bg-[#F8FAFC] border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs text-gray-700 bg-[#F8FAFC] border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>

          {/* Clear Filters / Count */}
          <div className="md:col-span-2 flex items-center justify-end">
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDepartmentId('');
                  setStatus('');
                  setPage(1);
                }}
                className="text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58] cursor-pointer"
              >
                Clear filters
              </button>
            ) : (
              <span className="text-xs text-gray-400">
                {loading
                  ? '...'
                  : `${employees.length} employee${employees.length === 1 ? '' : 's'}`}
              </span>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* Employee Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-xs text-gray-400">Loading employees...</p>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-gray-800">
              {hasFilters ? 'No matching employees found' : 'No employees added yet'}
            </p>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              {hasFilters
                ? 'Try clearing or adjusting your search and filters.'
                : 'Add your first employee to populate your company directory.'}
            </p>
            {!hasFilters && (
              <Link
                to="/hr/employees/new"
                className="inline-flex items-center px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold"
              >
                + Add First Employee
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    <th className="px-5 py-3.5">Employee</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Reporting Manager</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {paginatedEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-gray-50/70 transition">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-[11px] flex items-center justify-center shrink-0">
                            {getInitials(emp.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate">
                              {emp.name}{' '}
                              <span className="text-[11px] font-normal text-gray-400">
                                ({emp.employeeCode})
                              </span>
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {emp.designation} · {emp.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-gray-700">{emp.department}</td>
                      <td className="px-5 py-3.5 text-gray-500">
                        {emp.reportingManagerName || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-gray-500">
                        {TYPE_LABEL[emp.employmentType] ?? emp.employmentType}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[emp.status] ?? 'bg-gray-100 text-gray-600'}`}
                        >
                          {emp.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2">
                        <Link
                          to={`/hr/employees/${emp.id}`}
                          className="inline-block px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700"
                        >
                          View
                        </Link>
                        <Link
                          to={`/hr/employees/${emp.id}/edit`}
                          className="inline-block px-3 py-1.5 rounded-lg border border-emerald-200 hover:bg-emerald-50 text-xs font-semibold text-[#0E836C]"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setToggleError(null);
                            setTargetEmp(emp);
                          }}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            emp.status === 'INACTIVE'
                              ? 'border-emerald-200 hover:bg-emerald-50 text-[#0E836C]'
                              : 'border-red-200 hover:bg-red-50 text-red-600'
                          }`}
                        >
                          {emp.status === 'INACTIVE' ? 'Reactivate' : 'Deactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-gray-100 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
              <span>
                Showing {startIdx + 1}–{Math.min(startIdx + PAGE_LIMIT, employees.length)} of{' '}
                {employees.length} employees
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Prev
                </button>
                <span className="font-semibold text-gray-700">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(targetEmp)}
        title={targetEmp?.status === 'INACTIVE' ? 'Reactivate Employee?' : 'Deactivate Employee?'}
        message={
          targetEmp
            ? targetEmp.status === 'INACTIVE'
              ? `Reactivate ${targetEmp.name} (${targetEmp.employeeCode}) back to ACTIVE status?`
              : `Deactivate ${targetEmp.name} (${targetEmp.employeeCode})? Their status will become INACTIVE.`
            : ''
        }
        confirmLabel={targetEmp?.status === 'INACTIVE' ? 'Reactivate' : 'Deactivate'}
        variant={targetEmp?.status === 'INACTIVE' ? 'primary' : 'danger'}
        loading={toggling}
        error={toggleError}
        onConfirm={() => void handleConfirmToggle()}
        onCancel={() => {
          setTargetEmp(null);
          setToggleError(null);
        }}
      />
    </div>
  );
}
