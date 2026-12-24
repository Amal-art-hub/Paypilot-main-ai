import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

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
  status: 'PRESENT' | 'HALF_DAY' | 'ON_LEAVE' | 'UNPAID_LEAVE' | 'ABSENT';
  note?: string;
}

type ActiveTab = 'MONTHLY' | 'DAILY';

const STATUS_BADGE: Record<DailyAttendanceItem['status'], string> = {
  PRESENT: 'bg-emerald-50 text-[#0E836C]',
  HALF_DAY: 'bg-amber-50 text-amber-700',
  ON_LEAVE: 'bg-blue-50 text-blue-700',
  UNPAID_LEAVE: 'bg-red-50 text-red-600',
  ABSENT: 'bg-gray-100 text-gray-600',
};

function getCurrentMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function HrAttendancePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('MONTHLY');
  const [month, setMonth] = useState(getCurrentMonth);
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null);

  const [monthlyData, setMonthlyData] = useState<MonthlyReportResponse | null>(null);
  const [dailyRecords, setDailyRecords] = useState<DailyAttendanceItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<MonthlyReportResponse>(`/attendance/monthly-report?month=${month}`),
      apiRequest<{ records: DailyAttendanceItem[] }>(`/attendance/daily?month=${month}`),
    ])
      .then(([reportRes, dailyRes]) => {
        if (!active) return;
        setMonthlyData(reportRes);
        setDailyRecords(Array.isArray(dailyRes?.records) ? dailyRes.records : []);
        setError(null);
        setLoadedMonth(month);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load attendance report');
        setLoadedMonth(month);
      });

    return () => {
      active = false;
    };
  }, [month]);

  const loading = loadedMonth !== month;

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

  const rows = monthlyData?.report ?? [];
  const summary = monthlyData?.summary;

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
              setMonth(e.target.value);
            }}
            className="px-3 py-2 text-xs font-semibold border border-gray-200 rounded-xl bg-white text-gray-700 focus:outline-none focus:border-[#0E836C]"
          />
          <button
            type="button"
            disabled={loading || syncing || rows.length === 0}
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
          Monthly Payroll Report ({rows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('DAILY')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'DAILY' ? 'bg-[#0E836C] text-white' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Daily Attendance Logs ({dailyRecords.length})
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
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Working Days ({month})</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {loading ? '—' : (monthlyData?.workingDays ?? 0)}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Mon–Fri business days</p>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Total Present Days</p>
              <p className="text-2xl font-bold text-[#0E836C] mt-2">
                {loading ? '—' : (summary?.totalPresentDays ?? 0)}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Paid Leaves: {loading ? '—' : (summary?.totalPaidLeaveDays ?? 0)}d
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Unpaid Leave (LOP)</p>
              <p className="text-2xl font-bold text-red-600 mt-2">
                {loading ? '—' : `${summary?.totalUnpaidLeaveDays ?? 0}d`}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Deducted during monthly payroll</p>
            </div>

            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Total Overtime</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {loading ? '—' : `${summary?.totalOvertimeHours ?? 0}h`}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Late instances: {loading ? '—' : (summary?.totalLateDays ?? 0)}
              </p>
            </div>
          </div>

          {/* Monthly Report Table */}
          <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-bold text-gray-900">
                Payroll-Ready Monthly Summary ({month})
              </h2>
              <span className="text-[11px] text-gray-500">
                Formula: <strong>Payable Days = Working Days − Unpaid Leave (LOP) − Absent</strong>
              </span>
            </div>

            {loading ? (
              <p className="p-8 text-center text-xs text-gray-400">
                Calculating monthly attendance report...
              </p>
            ) : rows.length === 0 ? (
              <p className="p-10 text-center text-xs text-gray-500">
                No active employees found for this company.
              </p>
            ) : (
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
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 2: DAILY ATTENDANCE LOGS */}
      {activeTab === 'DAILY' && (
        <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-bold text-gray-900">
              Company Daily Attendance Logs ({month})
            </h2>
          </div>

          {loading ? (
            <p className="p-8 text-center text-xs text-gray-400">Loading daily logs...</p>
          ) : dailyRecords.length === 0 ? (
            <p className="p-10 text-center text-xs text-gray-500">
              No daily attendance or approved leave entries recorded for {month}.
            </p>
          ) : (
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
