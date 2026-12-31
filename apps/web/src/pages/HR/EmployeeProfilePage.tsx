import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ConfirmDialog from '../../components/ConfirmDialog';
import SalaryHistoryModal, { type SalaryHistoryItem } from '../../components/SalaryHistoryModal';
import { apiRequest } from '../../lib/api';

interface EmployeeDetail {
  id: string;
  companyId: string;
  employeeCode: string;
  name: string;
  email: string;
  departmentId?: string;
  department: string;
  designation: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  phone?: string;
  joiningDate?: string;
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  userId?: string;
}

interface DepartmentDetail {
  id: string;
  name: string;
  code?: string;
  description?: string;
}

interface RelatedEmployee {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  designation: string;
  department: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

interface EmployeeProfileResponse {
  employee: EmployeeDetail;
  department: DepartmentDetail | null;
  reportingManager: RelatedEmployee | null;
  directReports: RelatedEmployee[];
}

interface EmployeeCompensationResponse {
  salaryStructure: {
    id: string;
    basic: number;
    hra: number;
    allowances: number;
    deductions: number;
    grossSalary: number;
    netSalary: number;
    effectiveFrom: string;
  } | null;
  history: SalaryHistoryItem[];
}

// formats currency values as rounded INR
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

const STATUS_BADGE: Record<EmployeeDetail['status'], string> = {
  ACTIVE: 'bg-emerald-50 text-[#0E836C]',
  ON_LEAVE: 'bg-amber-50 text-amber-700',
  INACTIVE: 'bg-red-50 text-red-600',
};

const TYPE_LABEL: Record<EmployeeDetail['employmentType'], string> = {
  FULL_TIME: 'Full Time',
  PART_TIME: 'Part Time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
};

// picks up to two initials for the avatar badge
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function EmployeeProfilePage() {
  // reads employee id from /hr/employees/:id
  const { id } = useParams<{ id: string }>();

  const [profile, setProfile] = useState<EmployeeProfileResponse | null>(null);
  const [compensation, setCompensation] = useState<EmployeeCompensationResponse | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resendingInvite, setResendingInvite] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // loads employee profile and optional salary summary from workforce and payroll services
  useEffect(() => {
    if (!id) return undefined;
    let active = true;

    Promise.all([
      apiRequest<EmployeeProfileResponse>(`/employees/${id}`),
      apiRequest<EmployeeCompensationResponse>(`/salary-structures/${id}`).catch(() => null),
    ])
      .then(([res, compRes]) => {
        if (!active) return;
        setProfile(res);
        setCompensation(compRes);
        setError(null);
        setLoadedId(id);
      })
      .catch((err) => {
        if (!active) return;
        setProfile(null);
        setCompensation(null);
        setError(err instanceof Error ? err.message : 'Failed to load employee profile');
        setLoadedId(id);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const loading = Boolean(id) && loadedId !== id;

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center text-xs text-gray-400 shadow-xs">
        Loading employee profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="rounded-2xl bg-white border border-gray-100 p-8 shadow-xs text-center">
        <p className="text-sm font-bold text-gray-900 mb-2">Unable to load employee profile</p>
        <p className="text-xs text-red-600 mb-5">{error || 'Employee not found'}</p>
        <Link
          to="/hr/employees"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-[#0E836C] text-white text-xs font-semibold"
        >
          ← Back to Employee Directory
        </Link>
      </div>
    );
  }

  const { employee, department, reportingManager, directReports } = profile;

  const isInactive = employee.status === 'INACTIVE';

  // PATCH /employees/:id/deactivate or /reactivate
  const handleToggleStatus = async () => {
    setToggling(true);
    setActionError(null);
    try {
      const endpoint = isInactive
        ? `/employees/${employee.id}/reactivate`
        : `/employees/${employee.id}/deactivate`;
      const res = await apiRequest<{ employee: EmployeeDetail }>(endpoint, {
        method: 'PATCH',
      });
      setProfile((prev) => (prev ? { ...prev, employee: res.employee } : prev));
      setConfirmOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update employee status');
    } finally {
      setToggling(false);
    }
  };

  // POST /auth/users/:userId/resend-invite -> rotates pending employee invite code
  const handleResendInvite = async () => {
    if (!employee.userId) return;
    setResendingInvite(true);
    setInviteFeedback(null);
    try {
      await apiRequest<{ message: string; email: string }>(
        `/auth/users/${employee.userId}/resend-invite`,
        { method: 'POST' },
      );
      setInviteFeedback({
        type: 'success',
        text: 'Invitation resent. Check your terminal for the new 6-digit invite code.',
      });
    } catch (err) {
      setInviteFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to resend invitation',
      });
    } finally {
      setResendingInvite(false);
    }
  };

  return (
    <div>
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#D8F3EC] text-[#0D3830] font-bold text-lg flex items-center justify-center shrink-0">
            {getInitials(employee.name)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-gray-900">{employee.name}</h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[employee.status]}`}
              >
                {employee.status}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-0.5">
              {employee.designation} · {employee.department} ·{' '}
              <span className="font-semibold text-gray-700">{employee.employeeCode}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/hr/employees"
            className="px-3.5 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600"
          >
            ← Back to Directory
          </Link>
          <Link
            to={`/hr/employees/${employee.id}/edit`}
            className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold shadow-xs transition"
          >
            Edit Profile
          </Link>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setConfirmOpen(true);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer ${
              isInactive
                ? 'border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#0E836C]'
                : 'border border-red-200 bg-red-50 hover:bg-red-100 text-red-600'
            }`}
          >
            {isInactive ? 'Reactivate' : 'Deactivate'}
          </button>
        </div>
      </div>

      {/* Main 2-Column Profile Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 cols): Employment & Contact Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
            <h2 className="text-sm font-bold text-gray-900 mb-4">Employee Information</h2>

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
                <dt className="text-gray-400 font-medium">Phone Number</dt>
                <dd className="text-gray-900 font-semibold mt-1">
                  {employee.phone || 'Not added'}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400 font-medium">Employment Type</dt>
                <dd className="text-gray-900 font-semibold mt-1">
                  {TYPE_LABEL[employee.employmentType] ?? employee.employmentType}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400 font-medium">Department</dt>
                <dd className="text-gray-900 font-semibold mt-1">
                  {department ? (
                    <>
                      {department.name}
                      {department.code ? ` (${department.code})` : ''}
                    </>
                  ) : (
                    employee.department
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400 font-medium">Designation</dt>
                <dd className="text-gray-900 font-semibold mt-1">{employee.designation}</dd>
              </div>
              <div>
                <dt className="text-gray-400 font-medium">Joining Date</dt>
                <dd className="text-gray-900 font-semibold mt-1">
                  {employee.joiningDate || 'Not specified'}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400 font-medium">Identity Login Account</dt>
                <dd className="mt-1">
                  {employee.userId ? (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C]">
                          Linked (Invite Sent)
                        </span>
                        <button
                          type="button"
                          disabled={resendingInvite}
                          onClick={() => void handleResendInvite()}
                          className="px-2.5 py-0.5 rounded-lg border border-[#0E836C] text-[#0E836C] hover:bg-emerald-50 disabled:opacity-60 text-[11px] font-semibold cursor-pointer transition"
                        >
                          {resendingInvite ? 'Sending...' : 'Resend Invite'}
                        </button>
                      </div>
                      {inviteFeedback && (
                        <p
                          className={`text-[11px] font-medium ${
                            inviteFeedback.type === 'success' ? 'text-[#0E836C]' : 'text-red-600'
                          }`}
                        >
                          {inviteFeedback.text}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-600">
                      Directory Only
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Compensation Summary Card */}
          <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Compensation Summary</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Current active salary structure and historical revision ledger
                </p>
              </div>
              <Link
                to="/hr/salaries"
                className="text-xs font-semibold text-[#0E836C] hover:underline"
              >
                Manage in Salaries →
              </Link>
            </div>

            {compensation?.salaryStructure ? (
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 mb-4 border-b border-gray-100">
                  <div>
                    <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                      Monthly Net Salary
                    </p>
                    <p className="text-2xl font-bold text-[#0E836C] mt-1">
                      {formatINR(compensation.salaryStructure.netSalary)}
                    </p>
                  </div>
                  <div className="text-xs sm:text-right">
                    <p className="text-gray-600">
                      Gross:{' '}
                      <span className="font-semibold text-gray-900">
                        {formatINR(compensation.salaryStructure.grossSalary)}
                      </span>
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Effective from {compensation.salaryStructure.effectiveFrom}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs mb-4">
                  <div>
                    <dt className="text-gray-400 font-medium">Basic</dt>
                    <dd className="text-gray-900 font-semibold mt-1">
                      {formatINR(compensation.salaryStructure.basic)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400 font-medium">HRA</dt>
                    <dd className="text-gray-900 font-semibold mt-1">
                      {formatINR(compensation.salaryStructure.hra)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400 font-medium">Allowances</dt>
                    <dd className="text-gray-900 font-semibold mt-1">
                      {formatINR(compensation.salaryStructure.allowances)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400 font-medium">Deductions</dt>
                    <dd className="text-red-600 font-semibold mt-1">
                      -{formatINR(compensation.salaryStructure.deductions)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                  <p className="text-[11px] text-gray-500">
                    {compensation.history.length} historical snapshot
                    {compensation.history.length === 1 ? '' : 's'} recorded
                  </p>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#0E836C] text-[#0E836C] hover:bg-emerald-50 text-xs font-semibold cursor-pointer transition"
                  >
                    View Salary History & Audit Trail
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <p className="text-gray-500">No salary structure assigned yet.</p>
                <Link to="/hr/salaries" className="font-semibold text-[#0E836C] hover:underline">
                  Assign Salary →
                </Link>
              </div>
            )}
          </div>

          {/* Direct Reports Section */}
          <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Direct Reports</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Employees who report directly to {employee.name}
                </p>
              </div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C]">
                {directReports.length}
              </span>
            </div>

            {directReports.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200">
                No direct reports assigned to this employee.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {directReports.map((member) => (
                  <Link
                    key={member.id}
                    to={`/hr/employees/${member.id}`}
                    className="py-3 flex items-center justify-between gap-4 hover:bg-gray-50/70 px-2 rounded-lg transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-[11px] flex items-center justify-center shrink-0">
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-900 truncate">
                          {member.name}{' '}
                          <span className="font-normal text-gray-400">({member.employeeCode})</span>
                        </p>
                        <p className="text-[11px] text-gray-500 truncate">
                          {member.designation} · {member.department}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${STATUS_BADGE[member.status]}`}
                    >
                      {member.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right (1 col): Reporting Manager + Department Card */}
        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
            <h2 className="text-sm font-bold text-gray-900 mb-3">Reporting Manager</h2>
            {reportingManager ? (
              <Link
                to={`/hr/employees/${reportingManager.id}`}
                className="block rounded-xl bg-[#F8FAFC] border border-gray-200 hover:border-[#0E836C] p-4 transition"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-xs flex items-center justify-center shrink-0">
                    {getInitials(reportingManager.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 truncate">
                      {reportingManager.name}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {reportingManager.designation}
                    </p>
                    <p className="text-[11px] text-[#0E836C] font-medium mt-0.5">
                      View manager profile →
                    </p>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200 p-4 text-xs text-gray-500">
                No reporting manager assigned (Top-level).
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
            <h2 className="text-sm font-bold text-gray-900 mb-3">Department Details</h2>
            <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-4 text-xs space-y-1.5">
              <p className="font-bold text-gray-900">{department?.name || employee.department}</p>
              {department?.code && <p className="text-gray-500">Code: {department.code}</p>}
              {department?.description && (
                <p className="text-gray-500 leading-relaxed">{department.description}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {historyOpen && (
        <SalaryHistoryModal
          employee={{
            id: employee.id,
            name: employee.name,
            employeeCode: employee.employeeCode,
            designation: employee.designation,
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={isInactive ? 'Reactivate Employee?' : 'Deactivate Employee?'}
        message={
          isInactive
            ? `Are you sure you want to reactivate ${employee.name} (${employee.employeeCode})? Their status will change back to ACTIVE.`
            : `Are you sure you want to deactivate ${employee.name} (${employee.employeeCode})? Their historical records will be preserved, and their status will change to INACTIVE.`
        }
        confirmLabel={isInactive ? 'Reactivate Employee' : 'Deactivate Employee'}
        variant={isInactive ? 'primary' : 'danger'}
        loading={toggling}
        error={actionError}
        onConfirm={() => void handleToggleStatus()}
        onCancel={() => {
          setConfirmOpen(false);
          setActionError(null);
        }}
      />
    </div>
  );
}
