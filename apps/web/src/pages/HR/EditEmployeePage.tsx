import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  name: string;
  designation: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

interface EmployeeProfileResponse {
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    email: string;
    phone?: string;
    designationId?: string;
    designation: string;
    departmentId?: string;
    department: string;
    reportingManagerId?: string;
    employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
    joiningDate?: string;
    status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  };
}

export default function EditEmployeePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [designations, setDesignations] = useState<DesignationOption[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [employeeCode, setEmployeeCode] = useState('');
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form fields (പഴയ details pre-fill ആകും)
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
  const [joiningDate, setJoiningDate] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'ON_LEAVE' | 'INACTIVE'>('ACTIVE');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Employee details + Departments + Active Managers ഒരുമിച്ച് load ചെയ്യുന്നു
  useEffect(() => {
    if (!id) return undefined;
    let active = true;

    Promise.all([
      apiRequest<EmployeeProfileResponse>(`/employees/${id}`),
      apiRequest<{ departments: DepartmentOption[] }>('/departments'),
      apiRequest<{ designations: DesignationOption[] }>('/designations'),
      apiRequest<{ employees: ManagerOption[] }>('/employees'),
    ])
      .then(([profileRes, deptRes, desigRes, empRes]) => {
        if (!active) return;
        const emp = profileRes.employee;
        const deptList = Array.isArray(deptRes?.departments) ? deptRes.departments : [];
        const desigList = Array.isArray(desigRes?.designations) ? desigRes.designations : [];
        const empList = Array.isArray(empRes?.employees) ? empRes.employees : [];

        setDepartments(deptList);
        setDesignations(desigList);
        // സ്വന്തം പേരും (e.id !== id) INACTIVE ആയവരെയും manager list-ൽ നിന്ന് ഒഴിവാക്കുന്നു
        setManagers(empList.filter((e) => e.id !== id && e.status !== 'INACTIVE'));

        setEmployeeCode(emp.employeeCode);
        setName(emp.name);
        setEmail(emp.email);
        setPhone(emp.phone ?? '');
        setDesignation(emp.designation);

        const matchedDesig =
          emp.designationId ||
          desigList.find((d) => d.title.toLowerCase() === emp.designation.toLowerCase())?.id ||
          '';
        setDesignationId(matchedDesig);

        // departmentId ഇല്ലെങ്കിൽ പേര് വെച്ച് match ചെയ്യുന്ന department കണ്ടെത്തുന്നു
        const matchedDept =
          emp.departmentId ||
          deptList.find((d) => d.name.toLowerCase() === emp.department.toLowerCase())?.id ||
          '';
        setDepartmentId(matchedDept);
        setReportingManagerId(emp.reportingManagerId ?? '');
        setEmploymentType(emp.employmentType);
        setJoiningDate(emp.joiningDate ?? '');
        setStatus(emp.status);
        setLoadError(null);
        setLoadedId(id);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load employee details');
        setLoadedId(id);
      });

    return () => {
      active = false;
    };
  }, [id]);

  // 2. "Save Changes" ക്ലിക്ക് ചെയ്യുമ്പോൾ PATCH /api/employees/:id അയയ്ക്കുന്നു
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;

    setError(null);
    setSaving(true);

    try {
      await apiRequest(`/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          email,
          phone,
          designationId: designationId || undefined,
          designation: designationId ? undefined : designation,
          departmentId: departmentId || undefined,
          reportingManagerId: reportingManagerId || '',
          employmentType,
          joiningDate: joiningDate || '',
          status,
        }),
      });
      navigate(`/hr/employees/${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update employee');
    } finally {
      setSaving(false);
    }
  };

  const loading = Boolean(id) && loadedId !== id;

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center text-xs text-gray-400 shadow-xs">
        Loading employee form...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl bg-white border border-gray-100 p-8 shadow-xs text-center">
        <p className="text-sm font-bold text-gray-900 mb-2">Unable to load employee</p>
        <p className="text-xs text-red-600 mb-5">{loadError}</p>
        <Link
          to="/hr/employees"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-[#0E836C] text-white text-xs font-semibold"
        >
          ← Back to Directory
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Edit Employee{' '}
            {employeeCode && (
              <span className="text-base font-medium text-gray-400">({employeeCode})</span>
            )}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Update employee details, reassign department, assign a reporting manager, or change
            employment status.
          </p>
        </div>
        <Link
          to={`/hr/employees/${id}`}
          className="px-3.5 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600 shrink-0"
        >
          ← Back to Profile
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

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
                required={Boolean(designationId) || !designation}
                value={designationId}
                onChange={(e) => {
                  setDesignationId(e.target.value);
                  const found = designations.find((d) => d.id === e.target.value);
                  if (found) setDesignation(found.title);
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
              >
                {!designationId && designation && <option value="">Current: {designation}</option>}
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
                className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
              />
            )}
          </div>

          <div>
            <label htmlFor="phone" className="block text-xs font-semibold text-gray-700 mb-1.5">
              Phone Number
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
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            >
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                  {dept.code ? ` (${dept.code})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="reportingManagerId"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Reporting Manager
            </label>
            <select
              id="reportingManagerId"
              value={reportingManagerId}
              onChange={(e) => setReportingManagerId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

          <div>
            <label htmlFor="status" className="block text-xs font-semibold text-gray-700 mb-1.5">
              Employment Status
            </label>
            <select
              id="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE')}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
            >
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to={`/hr/employees/${id}`}
            className="px-4 py-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            {saving ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
