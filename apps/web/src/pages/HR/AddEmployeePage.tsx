import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';

interface DepartmentOption {
  id: string;
  name: string;
  code?: string;
}

interface DesignationOption {
  id: string;
  title: string;
  code?: string;
  level?: string;
}

interface ManagerOption {
  id: string;
  employeeCode?: string;
  name: string;
  designation: string;
  status?: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

interface CreateEmployeeResponse {
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    email: string;
    department: string;
    designation: string;
  };
  inviteStatus: 'NOT_REQUESTED' | 'SENT' | 'ALREADY_EXISTS' | 'FAILED';
}

export default function AddEmployeePage() {
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [designations, setDesignations] = useState<DesignationOption[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [designation, setDesignation] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [employmentType, setEmploymentType] = useState<
    'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN'
  >('FULL_TIME');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [sendInvite, setSendInvite] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<CreateEmployeeResponse | null>(null);

  // loads departments, designations, and active managers for the form dropdowns
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ departments: DepartmentOption[] }>('/departments'),
      apiRequest<{ designations: DesignationOption[] }>('/designations'),
      apiRequest<{ employees: ManagerOption[] }>('/employees'),
    ])
      .then(([deptRes, desigRes, empRes]) => {
        if (!active) return;
        const deptList = Array.isArray(deptRes?.departments) ? deptRes.departments : [];
        const desigList = Array.isArray(desigRes?.designations) ? desigRes.designations : [];
        const empList = Array.isArray(empRes?.employees) ? empRes.employees : [];
        setDepartments(deptList);
        setDesignations(desigList);
        setManagers(empList.filter((e) => (e.status ?? 'ACTIVE') !== 'INACTIVE'));
        if (deptList.length > 0) {
          setDepartmentId(deptList[0].id);
        }
        if (desigList.length > 0) {
          setDesignationId(desigList[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load form options');
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // POST /employees -> creates employee profile and optionally triggers identity invite
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedResult(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<CreateEmployeeResponse>('/employees', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          phone,
          designationId: designations.length > 0 ? designationId || undefined : undefined,
          designation: designations.length > 0 ? undefined : designation,
          departmentId,
          reportingManagerId: reportingManagerId || undefined,
          employmentType,
          joiningDate: joiningDate || undefined,
          sendInvite,
        }),
      });

      setCreatedResult(res);
      // add the newly created employee so they can be picked as a manager right away
      setManagers((prev) => [
        {
          id: res.employee.id,
          employeeCode: res.employee.employeeCode,
          name: res.employee.name,
          designation: res.employee.designation,
          status: 'ACTIVE',
        },
        ...prev,
      ]);

      // clear fields for quick back-to-back onboarding
      setName('');
      setEmail('');
      setPhone('');
      setDesignation('');
      setReportingManagerId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add employee');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Add New Employee</h1>
          <p className="text-sm text-gray-500 mt-1">
            Create an employee profile, assign a department &amp; reporting manager, and optionally
            send a PayPilot login invitation.
          </p>
        </div>
        <Link
          to="/hr"
          className="px-3.5 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600 shrink-0"
        >
          ← Back
        </Link>
      </div>

      {/* No department warning */}
      {!loadingOptions && departments.length === 0 && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 flex items-center justify-between gap-4">
          <span>
            You haven&apos;t created any departments yet. Create a department (e.g., Engineering)
            before adding employees.
          </span>
          <Link
            to="/hr/departments"
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold shrink-0"
          >
            Go to Departments →
          </Link>
        </div>
      )}

      {/* Success Banner */}
      {createdResult && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-[#0E836C] space-y-1">
          <p className="font-bold">
            Employee {createdResult.employee.name} ({createdResult.employee.employeeCode}) added to{' '}
            {createdResult.employee.department}!
          </p>
          {createdResult.inviteStatus === 'SENT' && (
            <p>
              Login invitation sent via Identity Service — check your terminal for the 6-digit
              invite code and activation link.
            </p>
          )}
          {createdResult.inviteStatus === 'ALREADY_EXISTS' && (
            <p className="text-amber-700">
              Note: A login account with this email already exists in Identity Service.
            </p>
          )}
          {createdResult.inviteStatus === 'FAILED' && (
            <p className="text-amber-700">
              Employee profile saved, but Identity Service invite could not be sent right now.
            </p>
          )}
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* Employee Form Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl bg-white border border-gray-100 p-6 sm:p-8 shadow-xs space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="name" className="block text-xs font-semibold text-gray-700 mb-1.5">
              Full Name <span className="text-gray-400">*</span>
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Arjun Menon"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-gray-700 mb-1.5">
              Work Email <span className="text-gray-400">*</span>
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="arjun@company.com"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor={designations.length > 0 ? 'designationId' : 'designation'}
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Designation <span className="text-gray-400">*</span>
            </label>
            {designations.length > 0 ? (
              <select
                id="designationId"
                required
                disabled={loadingOptions}
                value={designationId}
                onChange={(e) => setDesignationId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] disabled:bg-gray-50"
              >
                {designations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                    {item.level ? ` (${item.level})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="designation"
                type="text"
                required
                minLength={2}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Senior Software Engineer"
                className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
              />
            )}
          </div>

          <div>
            <label htmlFor="phone" className="block text-xs font-semibold text-gray-700 mb-1.5">
              Phone Number (Optional)
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="departmentId"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Department <span className="text-gray-400">*</span>
            </label>
            <select
              id="departmentId"
              required
              disabled={loadingOptions || departments.length === 0}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] disabled:bg-gray-50"
            >
              {departments.length === 0 ? (
                <option value="">No departments available</option>
              ) : (
                departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                    {dept.code ? ` (${dept.code})` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="reportingManagerId"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Reporting Manager (Optional)
            </label>
            <select
              id="reportingManagerId"
              disabled={loadingOptions}
              value={reportingManagerId}
              onChange={(e) => setReportingManagerId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] disabled:bg-gray-50"
            >
              <option value="">None (Top-level / No manager)</option>
              {managers.map((mgr) => (
                <option key={mgr.id} value={mgr.id}>
                  {mgr.name} — {mgr.designation}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="employmentType"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Employment Type
            </label>
            <select
              id="employmentType"
              value={employmentType}
              onChange={(e) =>
                setEmploymentType(
                  e.target.value as 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN',
                )
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            >
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="joiningDate"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Joining Date
            </label>
            <input
              id="joiningDate"
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            />
          </div>
        </div>

        {/* Identity Service Invitation Checkbox */}
        <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={sendInvite}
              onChange={(e) => setSendInvite(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#0E836C] focus:ring-[#0E836C]"
            />
            <div>
              <p className="text-xs font-semibold text-gray-900">
                Send PayPilot login invitation (Identity Service)
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Automatically creates an EMPLOYEE account in Identity Service and sends a 6-digit
                activation code so they can set their password and access the Employee Portal.
              </p>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to="/hr"
            className="px-4 py-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || departments.length === 0}
            className="px-5 py-2.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            {submitting ? 'Adding Employee...' : 'Add Employee'}
          </button>
        </div>
      </form>
    </div>
  );
}
