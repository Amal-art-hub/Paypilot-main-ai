import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';

interface EmployeeSelfProfileResponse {
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    email: string;
    department: string;
    designation: string;
    phone?: string;
    joiningDate?: string;
    employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
    status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  };
  department: {
    id: string;
    name: string;
    code?: string;
  } | null;
  reportingManager: {
    id: string;
    name: string;
    designation: string;
    employeeCode: string;
  } | null;
}

const TYPE_LABEL: Record<EmployeeSelfProfileResponse['employee']['employmentType'], string> = {
  FULL_TIME: 'Full Time',
  PART_TIME: 'Part Time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
};

export default function EmployeeDashboardPage() {
  const [profile, setProfile] = useState<EmployeeSelfProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // GET /employees/me -> loads the logged-in employee's linked profile
  useEffect(() => {
    let active = true;

    apiRequest<EmployeeSelfProfileResponse>('/employees/me')
      .then((res) => {
        if (active) setProfile(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load your employee profile');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-gray-100 p-10 text-center text-xs text-gray-400">
        Loading your workspace...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div
        role="alert"
        className="rounded-2xl bg-white border border-red-200 p-6 text-xs text-red-700"
      >
        <p className="font-bold text-sm mb-1">Employee profile not linked</p>
        <p>
          {error || 'Please ask your HR Manager to link your login account to an employee record.'}
        </p>
      </div>
    );
  }

  const { employee, department, reportingManager } = profile;

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome, {employee.name}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {employee.designation} · {department?.name || employee.department} ·{' '}
            <span className="font-semibold text-gray-700">{employee.employeeCode}</span>
          </p>
        </div>
        <span className="inline-flex items-center self-start px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-[#0E836C]">
          {employee.status}
        </span>
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/employee/attendance"
          className="rounded-2xl bg-white border border-gray-100 hover:border-[#0E836C] p-5 shadow-xs transition block"
        >
          <p className="text-xs font-semibold text-[#0E836C] uppercase tracking-wider">
            Attendance
          </p>
          <p className="text-base font-bold text-gray-900 mt-1">Daily Check-In & Check-Out</p>
          <p className="text-xs text-gray-500 mt-1">
            Mark today&apos;s attendance, track working hours, late arrivals, and overtime.
          </p>
        </Link>

        <Link
          to="/employee/leaves"
          className="rounded-2xl bg-white border border-gray-100 hover:border-[#0E836C] p-5 shadow-xs transition block"
        >
          <p className="text-xs font-semibold text-[#0E836C] uppercase tracking-wider">Leaves</p>
          <p className="text-base font-bold text-gray-900 mt-1">Leave Balance & Applications</p>
          <p className="text-xs text-gray-500 mt-1">
            Check remaining leave quota, apply for leave, and track HR approval status.
          </p>
        </Link>
      </div>

      {/* Profile Details + Reporting Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
          <h2 className="text-sm font-bold text-gray-900 mb-4">My Employment Profile</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-xs">
            <div>
              <dt className="text-gray-400 font-medium">Employee Code</dt>
              <dd className="text-gray-900 font-semibold mt-1">{employee.employeeCode}</dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Work Email</dt>
              <dd className="text-gray-900 font-semibold mt-1">{employee.email}</dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Department</dt>
              <dd className="text-gray-900 font-semibold mt-1">
                {department?.name || employee.department}
                {department?.code ? ` (${department.code})` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Designation</dt>
              <dd className="text-gray-900 font-semibold mt-1">{employee.designation}</dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Employment Type</dt>
              <dd className="text-gray-900 font-semibold mt-1">
                {TYPE_LABEL[employee.employmentType] ?? employee.employmentType}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Joining Date</dt>
              <dd className="text-gray-900 font-semibold mt-1">
                {employee.joiningDate || 'Not specified'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
          <h2 className="text-sm font-bold text-gray-900 mb-3">Reporting Manager</h2>
          {reportingManager ? (
            <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-4 text-xs">
              <p className="font-bold text-gray-900">{reportingManager.name}</p>
              <p className="text-gray-500 mt-0.5">{reportingManager.designation}</p>
              <p className="text-[11px] text-gray-400 mt-1">{reportingManager.employeeCode}</p>
            </div>
          ) : (
            <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200 p-4 text-xs text-gray-500">
              No reporting manager assigned.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
