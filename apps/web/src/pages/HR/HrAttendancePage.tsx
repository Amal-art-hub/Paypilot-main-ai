import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { loadStoredSession } from '../../lib/auth';

interface MonthlyReportRow {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  month: string;
  workingDays: number;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  lopDays: number;
  payableDays: number;
  totalWorkingHours: number;
  totalOvertimeHours: number;
  pendingOvertimeHours?: number;
  lateDays: number;
  totalLateMinutes: number;
}

interface MonthlyReportResponse {
  month: string;
  workingDays: number;
  summary: {
    totalEmployees: number;
    totalPresentDays: number;
    totalPaidLeaveDays: number;
    totalUnpaidLeaveDays: number;
    totalOvertimeHours: number;
    totalLateDays: number;
  };
  report: MonthlyReportRow[];
  pagination?: PaginationMeta;
}

interface DailyAttendanceItem {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  date: string;
  checkInAt?: string;
  checkOutAt?: string;
  workingHours: number;
  lateMinutes: number;
  isLate: boolean;
  overtimeHours: number;
  overtimeStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  status: 'PRESENT' | 'HALF_DAY' | 'ON_LEAVE' | 'UNPAID_LEAVE' | 'ABSENT';
  note?: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type ActiveTab = 'MONTHLY' | 'DAILY';
type OtFilter = 'ALL' | 'PENDING';

const MONTHLY_PAGE_LIMIT = 20;
const DAILY_PAGE_LIMIT = 20;

const STATUS_BADGE: Record<DailyAttendanceItem['status'], string> = {
  PRESENT: 'bg-emerald-50 text-[#0E836C]',
  HALF_DAY: 'bg-amber-50 text-amber-700',
  ON_LEAVE: 'bg-blue-50 text-blue-700',
  UNPAID_LEAVE: 'bg-red-50 text-red-600',
  ABSENT: 'bg-gray-100 text-gray-600',
};

// returns current month as YYYY-MM for the month picker default
function getCurrentMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

// formats iso timestamp as local hh:mm am/pm
function formatTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function HrAttendancePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('MONTHLY');
  const [month, setMonth] = useState(getCurrentMonth);

  // Monthly report state
  const [monthlySearchInput, setMonthlySearchInput] = useState('');
  const [debouncedMonthlySearch, setDebouncedMonthlySearch] = useState('');
  const [monthlyPage, setMonthlyPage] = useState(1);
  const [loadedMonthlyKey, setLoadedMonthlyKey] = useState<string | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlyReportResponse | null>(null);
  const [monthlyPagination, setMonthlyPagination] = useState<PaginationMeta>({
    page: 1,
    limit: MONTHLY_PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });

  // Daily logs server-side pagination + filter + debounced search state
  const [otFilter, setOtFilter] = useState<OtFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dailyPage, setDailyPage] = useState(1);
  const [loadedDailyKey, setLoadedDailyKey] = useState<string | null>(null);
  const [dailyRecords, setDailyRecords] = useState<DailyAttendanceItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: DAILY_PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [reviewingOtId, setReviewingOtId] = useState<string | null>(null);

  const session = loadStoredSession();
  const canApproveOvertime =
    session?.user.role === 'COMPANY_ADMIN' || session?.user.role === 'HR_MANAGER';

  // debounce monthly report search so typing doesn't fire a request per keystroke
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedMonthlySearch(monthlySearchInput.trim());
      setMonthlyPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [monthlySearchInput]);

  // debounce daily logs search so typing fires one request instead of one per key
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setDailyPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // GET /attendance/monthly-report with server-side pagination and search
  const monthlyKey = `${month}|${monthlyPage}|${debouncedMonthlySearch}`;

  useEffect(() => {
    let active = true;

    const params = new URLSearchParams({
      month,
      page: String(monthlyPage),
      limit: String(MONTHLY_PAGE_LIMIT),
    });
    if (debouncedMonthlySearch) {
      params.set('search', debouncedMonthlySearch);
    }

    apiRequest<MonthlyReportResponse>(`/attendance/monthly-report?${params.toString()}`)
      .then((reportRes) => {
        if (!active) return;
        const list = Array.isArray(reportRes?.report) ? reportRes.report : [];
        setMonthlyData(reportRes);
        setMonthlyPagination(
          reportRes?.pagination ?? {
            page: monthlyPage,
            limit: MONTHLY_PAGE_LIMIT,
            total: list.length,
            totalPages: 1,
          },
        );
        setError(null);
        setLoadedMonthlyKey(monthlyKey);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load attendance report');
        setLoadedMonthlyKey(monthlyKey);
      });

    return () => {
      active = false;
    };
  }, [month, monthlyPage, debouncedMonthlySearch, monthlyKey]);

  // GET /attendance/daily with server-side pagination, search, and pending OT filter
  const dailyKey = `${month}|${dailyPage}|${otFilter}|${debouncedSearch}`;

  useEffect(() => {
    let active = true;

    const params = new URLSearchParams({
      month,
      page: String(dailyPage),
      limit: String(DAILY_PAGE_LIMIT),
    });
    if (otFilter === 'PENDING') {
      params.set('overtimeStatus', 'PENDING');
    }
    if (debouncedSearch) {
      params.set('search', debouncedSearch);
    }

    apiRequest<{ records: DailyAttendanceItem[]; pagination?: PaginationMeta }>(
      `/attendance/daily?${params.toString()}`,
    )
      .then((dailyRes) => {
        if (!active) return;
        const list = Array.isArray(dailyRes?.records) ? dailyRes.records : [];
        setDailyRecords(list);
        setPagination(
          dailyRes?.pagination ?? {
            page: dailyPage,
            limit: DAILY_PAGE_LIMIT,
            total: list.length,
            totalPages: 1,
          },
        );
        setError(null);
        setLoadedDailyKey(dailyKey);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load daily attendance logs');
        setLoadedDailyKey(dailyKey);
      });

    return () => {
      active = false;
    };
  }, [month, dailyPage, otFilter, debouncedSearch, dailyKey]);

  const monthlyLoading = loadedMonthlyKey !== monthlyKey;
  const dailyLoading = loadedDailyKey !== dailyKey;

  // POST /attendance/monthly-report/sync -> bulk upserts monthly summary for payroll
  const handleSyncToPayroll = async () => {
    setSyncing(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ month: string; syncedCount: number }>(
        `/attendance/monthly-report/sync?month=${month}`,
        { method: 'POST' },
      );
      setSuccess(
        `Synced monthly payroll attendance for ${res.syncedCount} active employee(s) for ${res.month}. Data is ready for the Payroll Engine!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync monthly attendance');
    } finally {
      setSyncing(false);
    }
  };

  // PATCH /attendance/daily/:id/overtime -> updates row and refreshes monthly KPI totals
  const handleReviewOvertime = async (recordId: string, action: 'APPROVE' | 'REJECT') => {
    setReviewingOtId(recordId);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ record: DailyAttendanceItem }>(
        `/attendance/daily/${recordId}/overtime`,
        {
          method: 'PATCH',
          body: JSON.stringify({ action }),
        },
      );
      setDailyRecords((prev) =>
        otFilter === 'PENDING'
          ? prev.filter((item) => item.id !== res.record.id)
          : prev.map((item) => (item.id === res.record.id ? res.record : item)),
      );
      if (otFilter === 'PENDING') {
        setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      }
      const monthlyParams = new URLSearchParams({
        month,
        page: String(monthlyPage),
        limit: String(MONTHLY_PAGE_LIMIT),
      });
      if (debouncedMonthlySearch) {
        monthlyParams.set('search', debouncedMonthlySearch);
      }
      const refreshed = await apiRequest<MonthlyReportResponse>(
        `/attendance/monthly-report?${monthlyParams.toString()}`,
      ).catch(() => null);
      if (refreshed) {
        setMonthlyData(refreshed);
        if (refreshed.pagination) setMonthlyPagination(refreshed.pagination);
      }

      setSuccess(
        action === 'APPROVE'
          ? `Approved ${res.record.overtimeHours}h overtime for ${res.record.employeeName || 'employee'}.`
          : `Rejected ${res.record.overtimeHours}h overtime for ${res.record.employeeName || 'employee'} (excluded from payroll).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to review overtime');
    } finally {
      setReviewingOtId(null);
    }
  };

  const rows = monthlyData?.report ?? [];
  const summary = monthlyData?.summary;
  const monthlyStartItem =
    monthlyPagination.total === 0 ? 0 : (monthlyPagination.page - 1) * monthlyPagination.limit + 1;
  const monthlyEndItem = Math.min(
    monthlyPagination.page * monthlyPagination.limit,
    monthlyPagination.total,
  );
  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance &amp; Monthly Report</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review daily logs, unpaid leave (LOP) deductions, and payroll-ready payable days for
            every employee.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setSuccess(null);
              setMonthlyPage(1);
              setDailyPage(1);
              setMonth(e.target.value);
            }}
            className="px-3 py-2 text-xs font-semibold border border-gray-200 rounded-xl bg-white text-gray-700 focus:outline-none focus:border-[#0E836C]"
          />
          <button
            type="button"
            disabled={monthlyLoading || syncing || rows.length === 0}
            onClick={() => void handleSyncToPayroll()}
            className="px-4 py-2 rounded-xl bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-xs transition"
          >
            {syncing ? 'Syncing...' : 'Sync to Payroll'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-white border border-gray-200 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('MONTHLY')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'MONTHLY'
              ? 'bg-[#0E836C] text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Monthly Payroll Report ({summary?.totalEmployees ?? monthlyPagination.total})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('DAILY')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'DAILY' ? 'bg-[#0E836C] text-white' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Daily Attendance Logs ({pagination.total})
        </button>
      </div>

      {/* Banners */}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#0E836C]">
          {success}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* TAB 1: MONTHLY PAYROLL REPORT */}
      {activeTab === 'MONTHLY' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Working Days ({month})</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {monthlyLoading ? '—' : (monthlyData?.workingDays ?? 0)}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Mon–Fri business days</p>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Total Present Days</p>
              <p className="text-2xl font-bold text-[#0E836C] mt-2">
                {monthlyLoading ? '—' : (summary?.totalPresentDays ?? 0)}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Paid Leaves: {monthlyLoading ? '—' : (summary?.totalPaidLeaveDays ?? 0)}d
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Unpaid Leave (LOP)</p>
              <p className="text-2xl font-bold text-red-600 mt-2">
                {monthlyLoading ? '—' : `${summary?.totalUnpaidLeaveDays ?? 0}d`}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Deducted during monthly payroll</p>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Total Approved Overtime</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {monthlyLoading ? '—' : `${summary?.totalOvertimeHours ?? 0}h`}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Late instances: {monthlyLoading ? '—' : (summary?.totalLateDays ?? 0)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  Payroll-Ready Monthly Summary ({month})
                </h2>
                <span className="text-[11px] text-gray-500">
                  Formula:{' '}
                  <strong>Payable Days = Working Days − Unpaid Leave (LOP) − Absent</strong>
                </span>
              </div>
              <input
                type="text"
                value={monthlySearchInput}
                onChange={(e) => setMonthlySearchInput(e.target.value)}
                placeholder="Search employee name, code, or dept..."
                className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C] w-full md:w-64"
              />
            </div>

            {monthlyLoading ? (
              <p className="p-8 text-center text-xs text-gray-400">
                Calculating monthly attendance report...
              </p>
            ) : rows.length === 0 ? (
              <p className="p-10 text-center text-xs text-gray-500">
                {debouncedMonthlySearch
                  ? `No active employees matching "${debouncedMonthlySearch}".`
                  : 'No active employees found for this company.'}
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        <th className="px-5 py-3">Employee</th>
                        <th className="px-5 py-3">Working</th>
                        <th className="px-5 py-3">Present</th>
                        <th className="px-5 py-3">Paid Leave</th>
                        <th className="px-5 py-3">Unpaid (LOP)</th>
                        <th className="px-5 py-3">Payable Days</th>
                        <th className="px-5 py-3">Late</th>
                        <th className="px-5 py-3">Hours / OT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {rows.map((row) => (
                        <tr key={row.employeeId} className="hover:bg-gray-50/70">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-gray-900">{row.employeeName}</p>
                            <p className="text-[10px] text-gray-400">
                              {row.employeeCode} · {row.department}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-gray-700">
                            {row.workingDays}d
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-gray-900">
                            {row.presentDays}d
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">
                              {row.paidLeaveDays}d
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            {row.lopDays > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-600">
                                {row.lopDays}d LOP
                              </span>
                            ) : (
                              <span className="text-gray-400">0d</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-bold text-[#0E836C]">
                            {row.payableDays} / {row.workingDays}
                          </td>
                          <td className="px-5 py-3.5">
                            {row.lateDays > 0 ? (
                              <span className="text-amber-700 font-semibold">
                                {row.lateDays}d ({row.totalLateMinutes}m)
                              </span>
                            ) : (
                              <span className="text-gray-400">On Time</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span className="font-semibold text-gray-900">
                              {row.totalWorkingHours}h
                            </span>
                            {row.totalOvertimeHours > 0 && (
                              <span className="ml-1.5 text-[#0E836C] font-semibold">
                                (+{row.totalOvertimeHours}h OT)
                              </span>
                            )}
                            {(row.pendingOvertimeHours ?? 0) > 0 && (
                              <span className="ml-1.5 text-amber-600 font-semibold text-[10px]">
                                ({row.pendingOvertimeHours}h pending)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Monthly Report Server-Side Pagination Controls */}
                <div className="px-5 py-3.5 border-t border-gray-100 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-gray-600">
                  <span>
                    Showing{' '}
                    <strong>
                      {monthlyStartItem}–{monthlyEndItem}
                    </strong>{' '}
                    of <strong>{monthlyPagination.total}</strong> employees · Page{' '}
                    <strong>{monthlyPagination.page}</strong> of{' '}
                    <strong>{monthlyPagination.totalPages}</strong>
                  </span>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={monthlyPagination.page <= 1}
                      onClick={() => setMonthlyPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 font-semibold cursor-pointer"
                    >
                      ← Previous
                    </button>
                    <button
                      type="button"
                      disabled={monthlyPagination.page >= monthlyPagination.totalPages}
                      onClick={() =>
                        setMonthlyPage((p) => Math.min(monthlyPagination.totalPages, p + 1))
                      }
                      className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 font-semibold cursor-pointer"
                    >
                      Next →
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* TAB 2: DAILY ATTENDANCE LOGS (Paginated + Search + Pending OT Filter) */}
      {activeTab === 'DAILY' && (
        <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <h2 className="text-sm font-bold text-gray-900">
              Company Daily Attendance Logs ({month})
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Debounced Employee Search */}
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search employee name or code..."
                className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C] w-56"
              />

              {/* Quick Filter Pills */}
              <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setOtFilter('ALL');
                    setDailyPage(1);
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                    otFilter === 'ALL'
                      ? 'bg-[#0E836C] text-white'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All Logs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtFilter('PENDING');
                    setDailyPage(1);
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                    otFilter === 'PENDING'
                      ? 'bg-amber-600 text-white'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Pending OT
                </button>
              </div>
            </div>
          </div>

          {dailyLoading ? (
            <p className="p-8 text-center text-xs text-gray-400">Loading daily logs...</p>
          ) : dailyRecords.length === 0 ? (
            <p className="p-10 text-center text-xs text-gray-500">
              {otFilter === 'PENDING'
                ? `No pending overtime entries for ${month}.`
                : debouncedSearch
                  ? `No attendance logs matching "${debouncedSearch}" in ${month}.`
                  : `No daily attendance or approved leave entries recorded for ${month}.`}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      <th className="px-5 py-3">Employee</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Check-In / Out</th>
                      <th className="px-5 py-3">Hours / OT</th>
                      <th className="px-5 py-3">Late</th>
                      <th className="px-5 py-3">Note</th>
                      <th className="px-5 py-3 text-right">OT Approval</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {dailyRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-gray-900">{rec.employeeName || '—'}</p>
                          <p className="text-[10px] font-mono text-gray-400">
                            {rec.employeeCode || ''}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-gray-800 whitespace-nowrap">
                          {rec.date}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[rec.status]}`}
                          >
                            {rec.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-gray-600 whitespace-nowrap">
                          {rec.checkInAt
                            ? `${formatTime(rec.checkInAt)} ➔ ${formatTime(rec.checkOutAt)}`
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="font-semibold text-gray-900">
                            {rec.workingHours > 0 ? `${rec.workingHours}h` : '—'}
                          </span>
                          {rec.overtimeHours > 0 && (
                            <span className="ml-1 text-[#0E836C] font-semibold">
                              (+{rec.overtimeHours}h)
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {rec.isLate ? (
                            <span className="text-amber-700 font-semibold">{rec.lateMinutes}m</span>
                          ) : (
                            <span className="text-gray-400">On Time</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-gray-500">{rec.note || '—'}</td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {rec.overtimeHours > 0 ? (
                            rec.overtimeStatus === 'PENDING' ? (
                              canApproveOvertime ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={reviewingOtId === rec.id}
                                    onClick={() => void handleReviewOvertime(rec.id, 'APPROVE')}
                                    className="px-2.5 py-1 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Approve OT
                                  </button>
                                  <button
                                    type="button"
                                    disabled={reviewingOtId === rec.id}
                                    onClick={() => void handleReviewOvertime(rec.id, 'REJECT')}
                                    className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 text-[11px] font-semibold cursor-pointer"
                                  >
                                    Reject OT
                                  </button>
                                </div>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700">
                                  OT PENDING
                                </span>
                              )
                            ) : (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  rec.overtimeStatus === 'APPROVED'
                                    ? 'bg-emerald-50 text-[#0E836C]'
                                    : 'bg-red-50 text-red-600'
                                }`}
                              >
                                OT {rec.overtimeStatus}
                              </span>
                            )
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Server-Side Pagination Controls */}
              <div className="px-5 py-3.5 border-t border-gray-100 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-gray-600">
                <span>
                  Showing{' '}
                  <strong>
                    {startItem}–{endItem}
                  </strong>{' '}
                  of <strong>{pagination.total}</strong> records · Page{' '}
                  <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
                </span>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setDailyPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 font-semibold cursor-pointer"
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setDailyPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 font-semibold cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
