import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest } from '../../lib/api';
import SalaryRevisionModal, { type SalaryRevisionItem } from '../../components/SalaryRevisionModal';
import SalaryHistoryModal from '../../components/SalaryHistoryModal';

interface EmployeeItem {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
}

interface SalaryStructureItem {
  id: string;
  companyId: string;
  employeeId: string;
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  grossSalary: number;
  netSalary: number;
  effectiveFrom: string;
}

type ActiveTab = 'SALARIES' | 'REVISIONS';
type SalaryFilter = 'ALL' | 'ASSIGNED' | 'UNASSIGNED';
type RevisionFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
const PAGE_LIMIT = 20;

// formats currency values as rounded INR
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function SalariesPage() {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [salaries, setSalaries] = useState<SalaryStructureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<SalaryRevisionItem[]>([]);
  const [revisionEmp, setRevisionEmp] = useState<EmployeeItem | null>(null);
  const [historyEmp, setHistoryEmp] = useState<EmployeeItem | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('SALARIES');
  const [salarySearch, setSalarySearch] = useState('');
  const [salaryFilter, setSalaryFilter] = useState<SalaryFilter>('ALL');
  const [salaryPage, setSalaryPage] = useState(1);
  const [revisionSearch, setRevisionSearch] = useState('');
  const [revisionFilter, setRevisionFilter] = useState<RevisionFilter>('ALL');
  const [revisionPage, setRevisionPage] = useState(1);

  // Assign Initial Salary Modal state
  const [selectedEmp, setSelectedEmp] = useState<EmployeeItem | null>(null);
  const [basic, setBasic] = useState('');
  const [hra, setHra] = useState('');
  const [allowances, setAllowances] = useState('');
  const [deductions, setDeductions] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // loads employees (workforce-service) plus salaries and revisions (payroll-service)
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ employees: EmployeeItem[] }>('/employees'),
      apiRequest<{ salaryStructures: SalaryStructureItem[] }>('/salary-structures'),
      apiRequest<{ revisions: SalaryRevisionItem[] }>('/salary-revisions'),
    ])
      .then(([empRes, salRes, revRes]) => {
        if (!active) return;
        setEmployees(Array.isArray(empRes?.employees) ? empRes.employees : []);
        setSalaries(Array.isArray(salRes?.salaryStructures) ? salRes.salaryStructures : []);
        setRevisions(Array.isArray(revRes?.revisions) ? revRes.revisions : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load salary data');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // lookup maps so table rows don't linearly scan arrays
  const salaryByEmployeeId = useMemo(
    () => new Map(salaries.map((s) => [s.employeeId, s])),
    [salaries],
  );

  const employeeById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  const pendingRevisionByEmployeeId = useMemo(
    () => new Map(revisions.filter((r) => r.status === 'PENDING').map((r) => [r.employeeId, r])),
    [revisions],
  );

  // resets modal form for assigning an employee's initial salary
  const openAssignModal = (emp: EmployeeItem) => {
    setSelectedEmp(emp);
    setBasic('');
    setHra('');
    setAllowances('');
    setDeductions('0');
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
    setModalError(null);
  };

  // live gross/net preview as HR types
  const numBasic = Number(basic) || 0;
  const numHra = Number(hra) || 0;
  const numAllowances = Number(allowances) || 0;
  const numDeductions = Number(deductions) || 0;
  const previewGross = numBasic + numHra + numAllowances;
  const previewNet = previewGross - numDeductions;

  // POST /salary-structures -> saves initial salary (backend returns 409 if already assigned)
  const handleSaveSalary = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;

    if (numDeductions > previewGross) {
      setModalError('Deductions cannot be greater than Gross Salary.');
      return;
    }

    setSaving(true);
    setModalError(null);
    setSuccess(null);

    try {
      const res = await apiRequest<{ salaryStructure: SalaryStructureItem }>('/salary-structures', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: selectedEmp.id,
          basic: numBasic,
          hra: numHra,
          allowances: numAllowances,
          deductions: numDeductions,
          effectiveFrom,
        }),
      });

      setSalaries((prev) => {
        const exists = prev.some((s) => s.employeeId === selectedEmp.id);
        return exists
          ? prev.map((s) => (s.employeeId === selectedEmp.id ? res.salaryStructure : s))
          : [res.salaryStructure, ...prev];
      });
      setSuccess(
        `Salary structure saved for ${selectedEmp.name} (Net: ${formatINR(res.salaryStructure.netSalary)}/mo).`,
      );
      setSelectedEmp(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save salary structure');
    } finally {
      setSaving(false);
    }
  };

  const assignedCount = employees.filter((e) => salaryByEmployeeId.has(e.id)).length;
  const pendingCount = employees.length - assignedCount;
  const totalMonthlyNet = salaries.reduce((sum, s) => sum + s.netSalary, 0);
  const pendingRevisionsCount = revisions.filter((r) => r.status === 'PENDING').length;

  // client-side search, filter, and 20-row slice for the employee salaries tab
  const filteredEmployees = useMemo(() => {
    const q = salarySearch.trim().toLowerCase();
    return employees.filter((emp) => {
      const hasSalary = salaryByEmployeeId.has(emp.id);
      if (salaryFilter === 'ASSIGNED' && !hasSalary) return false;
      if (salaryFilter === 'UNASSIGNED' && hasSalary) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q)
      );
    });
  }, [employees, salaryByEmployeeId, salaryFilter, salarySearch]);

  const salaryTotalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_LIMIT));
  const safeSalaryPage = Math.min(salaryPage, salaryTotalPages);
  const salaryStartIdx = (safeSalaryPage - 1) * PAGE_LIMIT;
  const paginatedEmployees = filteredEmployees.slice(salaryStartIdx, salaryStartIdx + PAGE_LIMIT);

  // client-side search, status filter, and 20-row slice for the revisions tab
  const filteredRevisions = useMemo(() => {
    const q = revisionSearch.trim().toLowerCase();
    return revisions.filter((rev) => {
      if (revisionFilter !== 'ALL' && rev.status !== revisionFilter) return false;
      if (!q) return true;
      const emp = employeeById.get(rev.employeeId);
      return (
        (emp?.name.toLowerCase().includes(q) ?? false) ||
        (emp?.employeeCode.toLowerCase().includes(q) ?? false) ||
        rev.reason.toLowerCase().includes(q)
      );
    });
  }, [revisions, employeeById, revisionFilter, revisionSearch]);

  const revisionTotalPages = Math.max(1, Math.ceil(filteredRevisions.length / PAGE_LIMIT));
  const safeRevisionPage = Math.min(revisionPage, revisionTotalPages);
  const revisionStartIdx = (safeRevisionPage - 1) * PAGE_LIMIT;
  const paginatedRevisions = filteredRevisions.slice(
    revisionStartIdx,
    revisionStartIdx + PAGE_LIMIT,
  );

  return (
    <div>
      {/* Header Row */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Salary Structures</h1>
        <p className="text-sm text-gray-500 mt-1">
          Define Basic, HRA, Other Allowances, and Deductions for each employee.
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Assigned Salaries</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">{loading ? '—' : assignedCount}</p>
          <p className="text-[11px] font-semibold text-[#0E836C] mt-1">
            Out of {employees.length} employees
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Pending Assignment</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">{loading ? '—' : pendingCount}</p>
          <p className="text-[11px] text-amber-600 font-medium mt-1">Awaiting salary setup</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Monthly Net Payroll</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : formatINR(totalMonthlyNet)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">Across assigned employees</p>
        </div>
      </div>

      {/* Feedback Banners */}
      {success && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#0E836C]">
          {success}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-4 inline-flex rounded-xl bg-white border border-gray-200 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('SALARIES')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'SALARIES'
              ? 'bg-[#0E836C] text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Employee Salaries ({employees.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('REVISIONS')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'REVISIONS'
              ? 'bg-[#0E836C] text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <span>Revision Requests ({revisions.length})</span>
          {pendingRevisionsCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'REVISIONS' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {pendingRevisionsCount} pending
            </span>
          )}
        </button>
      </div>

      {/* Employees & Salary Table */}
      {activeTab === 'SALARIES' && (
        <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
          <div className="border-b border-gray-100 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <input
                type="text"
                value={salarySearch}
                onChange={(e) => {
                  setSalarySearch(e.target.value);
                  setSalaryPage(1);
                }}
                placeholder="Search by name, code, or department..."
                className="w-full px-3.5 py-2 pr-8 text-xs border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:border-[#0E836C]"
              />
              {salarySearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSalarySearch('');
                    setSalaryPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `All (${employees.length})` },
                  { id: 'ASSIGNED', label: `Assigned (${assignedCount})` },
                  { id: 'UNASSIGNED', label: `Not Assigned (${pendingCount})` },
                ] as { id: SalaryFilter; label: string }[]
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setSalaryFilter(pill.id);
                    setSalaryPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    salaryFilter === pill.id
                      ? 'bg-[#0E836C] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <p className="p-8 text-center text-xs text-gray-400">Loading salary structures...</p>
          ) : employees.length === 0 ? (
            <p className="p-10 text-center text-xs text-gray-500">
              No employees found yet. Add employees first before assigning salaries.
            </p>
          ) : filteredEmployees.length === 0 ? (
            <p className="p-10 text-center text-xs text-gray-500">
              No employees match your current search or filter.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      <th className="px-5 py-3.5">Employee</th>
                      <th className="px-5 py-3.5">Basic</th>
                      <th className="px-5 py-3.5">HRA</th>
                      <th className="px-5 py-3.5">Allowances</th>
                      <th className="px-5 py-3.5">Deductions</th>
                      <th className="px-5 py-3.5">Net Salary</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {paginatedEmployees.map((emp) => {
                      const sal = salaryByEmployeeId.get(emp.id);
                      return (
                        <tr key={emp.id} className="hover:bg-gray-50/70 transition">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-gray-900">
                              {emp.name}{' '}
                              <span className="text-[11px] font-normal text-gray-400">
                                ({emp.employeeCode})
                              </span>
                            </p>
                            <p className="text-[11px] text-gray-500">
                              {emp.designation} · {emp.department}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-gray-700">
                            {sal ? formatINR(sal.basic) : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-gray-700">
                            {sal ? formatINR(sal.hra) : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-gray-700">
                            {sal ? formatINR(sal.allowances) : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-red-600">
                            {sal ? `-${formatINR(sal.deductions)}` : '—'}
                          </td>
                          <td className="px-5 py-3.5">
                            {sal ? (
                              <div>
                                <p className="font-bold text-[#0E836C]">
                                  {formatINR(sal.netSalary)}
                                </p>
                                <p className="text-[10px] text-gray-400">
                                  From {sal.effectiveFrom}
                                </p>
                              </div>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                                Not Assigned
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {!sal ? (
                                <button
                                  type="button"
                                  onClick={() => openAssignModal(emp)}
                                  className="px-3 py-1.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer transition"
                                >
                                  Assign Salary
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setHistoryEmp(emp)}
                                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold cursor-pointer transition"
                                  >
                                    History
                                  </button>
                                  {pendingRevisionByEmployeeId.has(emp.id) ? (
                                    <span className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-semibold">
                                      Revision Pending
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setRevisionEmp(emp)}
                                      className="px-3 py-1.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer transition"
                                    >
                                      Request Revision
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-gray-100 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                <span>
                  Showing {salaryStartIdx + 1}–
                  {Math.min(salaryStartIdx + PAGE_LIMIT, filteredEmployees.length)} of{' '}
                  {filteredEmployees.length} employees
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeSalaryPage <= 1}
                    onClick={() => setSalaryPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Prev
                  </button>
                  <span className="font-semibold text-gray-700">
                    Page {safeSalaryPage} of {salaryTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeSalaryPage >= salaryTotalPages}
                    onClick={() => setSalaryPage((p) => Math.min(salaryTotalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Salary Revision Requests Section */}
      {activeTab === 'REVISIONS' && (
        <div>
          <div className="mb-3">
            <h2 className="text-lg font-bold text-gray-900">Salary Revision Requests</h2>
            <p className="text-xs text-gray-500">
              Submitted raise requests awaiting reviewer approval. Current salaries remain unchanged
              until approved.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
            <div className="border-b border-gray-100 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  value={revisionSearch}
                  onChange={(e) => {
                    setRevisionSearch(e.target.value);
                    setRevisionPage(1);
                  }}
                  placeholder="Search by employee or reason..."
                  className="w-full px-3.5 py-2 pr-8 text-xs border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:border-[#0E836C]"
                />
                {revisionSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setRevisionSearch('');
                      setRevisionPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'PENDING', label: 'Pending' },
                    { id: 'APPROVED', label: 'Approved' },
                    { id: 'REJECTED', label: 'Rejected' },
                  ] as { id: RevisionFilter; label: string }[]
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setRevisionFilter(pill.id);
                      setRevisionPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                      revisionFilter === pill.id
                        ? 'bg-[#0E836C] text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>
            {revisions.length === 0 ? (
              <p className="p-8 text-center text-xs text-gray-500">
                No salary revision requests submitted yet. Click &quot;Request Revision&quot; on any
                assigned employee.
              </p>
            ) : filteredRevisions.length === 0 ? (
              <p className="p-8 text-center text-xs text-gray-500">
                No revision requests match your current search or filter.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        <th className="px-5 py-3">Employee</th>
                        <th className="px-5 py-3">Previous ➔ Proposed Net</th>
                        <th className="px-5 py-3">Change</th>
                        <th className="px-5 py-3">Effective Date</th>
                        <th className="px-5 py-3">Reason</th>
                        <th className="px-5 py-3">Reviewer Note</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {paginatedRevisions.map((rev) => {
                        const emp = employeeById.get(rev.employeeId);
                        const statusStyle =
                          rev.status === 'APPROVED'
                            ? 'bg-emerald-50 text-[#0E836C]'
                            : rev.status === 'REJECTED'
                              ? 'bg-red-50 text-red-600'
                              : 'bg-amber-50 text-amber-700';
                        return (
                          <tr key={rev.id} className="hover:bg-gray-50/70">
                            <td className="px-5 py-3.5 font-semibold text-gray-900">
                              {emp ? `${emp.name} (${emp.employeeCode})` : rev.employeeId}
                            </td>
                            <td className="px-5 py-3.5 text-gray-700">
                              {formatINR(rev.previousSalary.netSalary)} ➔{' '}
                              <span className="font-bold text-[#0E836C]">
                                {formatINR(rev.proposedSalary.netSalary)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`font-semibold ${
                                  rev.netDelta >= 0 ? 'text-[#0E836C]' : 'text-red-600'
                                }`}
                              >
                                {rev.netDelta >= 0 ? '+' : ''}
                                {formatINR(rev.netDelta)} ({rev.netDelta >= 0 ? '+' : ''}
                                {rev.percentageChange}%)
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-gray-600">{rev.effectiveDate}</td>
                            <td className="px-5 py-3.5 text-gray-600 max-w-xs truncate">
                              {rev.reason}
                            </td>
                            <td className="px-5 py-3.5 max-w-xs">
                              {rev.reviewerComment ? (
                                <span
                                  className={`text-xs ${
                                    rev.status === 'REJECTED'
                                      ? 'text-red-600 font-medium'
                                      : 'text-gray-600'
                                  }`}
                                >
                                  {rev.reviewerComment}
                                </span>
                              ) : (
                                <span className="text-gray-400">—</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusStyle}`}
                              >
                                {rev.status}
                              </span>
                              {rev.status === 'APPROVED' && (
                                <p className="text-[10px] text-gray-400 mt-0.5">
                                  {rev.appliedToStructure
                                    ? 'Applied'
                                    : `Scheduled (${rev.effectiveDate})`}
                                </p>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-gray-100 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                  <span>
                    Showing {revisionStartIdx + 1}–
                    {Math.min(revisionStartIdx + PAGE_LIMIT, filteredRevisions.length)} of{' '}
                    {filteredRevisions.length} requests
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeRevisionPage <= 1}
                      onClick={() => setRevisionPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Prev
                    </button>
                    <span className="font-semibold text-gray-700">
                      Page {safeRevisionPage} of {revisionTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeRevisionPage >= revisionTotalPages}
                      onClick={() => setRevisionPage((p) => Math.min(revisionTotalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Salary History & Revision Audit Trail Modal */}
      {historyEmp && (
        <SalaryHistoryModal employee={historyEmp} onClose={() => setHistoryEmp(null)} />
      )}

      {/* Request Salary Revision Modal */}
      {revisionEmp && salaryByEmployeeId.get(revisionEmp.id) && (
        <SalaryRevisionModal
          employee={revisionEmp}
          currentSalary={salaryByEmployeeId.get(revisionEmp.id)!}
          onClose={() => setRevisionEmp(null)}
          onCreated={(newRev) => {
            setRevisions((prev) => [newRev, ...prev]);
            setSuccess(`Revision request submitted for ${revisionEmp.name} (Pending Approval).`);
            setRevisionEmp(null);
          }}
        />
      )}

      {/* Assign Initial Salary Modal */}
      {selectedEmp && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">Assign Salary Structure</h2>
            <p className="text-xs text-gray-500 mt-1 mb-5">
              {selectedEmp.name} ({selectedEmp.employeeCode}) · {selectedEmp.designation}
            </p>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveSalary(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Basic Salary (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={basic}
                    onChange={(e) => setBasic(e.target.value)}
                    placeholder="e.g. 40000"
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    HRA (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={hra}
                    onChange={(e) => setHra(e.target.value)}
                    placeholder="e.g. 10000"
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Other Allowances (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={allowances}
                    onChange={(e) => setAllowances(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Deductions (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={deductions}
                    onChange={(e) => setDeductions(e.target.value)}
                    placeholder="e.g. 3000"
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Effective From Date
                </label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              {/* Live Gross & Net Calculator Box */}
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4 flex items-center justify-between text-xs">
                <div>
                  <p className="text-gray-500">Gross Salary</p>
                  <p className="text-sm font-bold text-gray-900 mt-0.5">
                    {formatINR(previewGross)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-gray-500">Net Take-Home / Month</p>
                  <p
                    className={`text-base font-bold mt-0.5 ${previewNet < 0 ? 'text-red-600' : 'text-[#0E836C]'}`}
                  >
                    {formatINR(previewNet)}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedEmp(null)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Salary Structure'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
