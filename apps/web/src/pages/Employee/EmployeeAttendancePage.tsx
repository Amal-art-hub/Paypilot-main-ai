import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

interface DailyAttendanceItem {
  id: string;
  companyId: string;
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

interface DailyAttendanceResponse {
  records: DailyAttendanceItem[];
  todayRecord: DailyAttendanceItem | null;
}

const STATUS_BADGE: Record<DailyAttendanceItem['status'], string> = {
  PRESENT: 'bg-emerald-50 text-[#0E836C]',
  HALF_DAY: 'bg-amber-50 text-amber-700',
  ON_LEAVE: 'bg-blue-50 text-blue-700',
  UNPAID_LEAVE: 'bg-red-50 text-red-600',
  ABSENT: 'bg-gray-100 text-gray-600',
};

// returns current month as YYYY-MM for the month input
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

export default function EmployeeAttendancePage() {
  const [month, setMonth] = useState(getCurrentMonth);
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null);
  const [records, setRecords] = useState<DailyAttendanceItem[]>([]);
  const [todayRecord, setTodayRecord] = useState<DailyAttendanceItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkOutNote, setCheckOutNote] = useState('');
  const [clock, setClock] = useState(() => new Date());

  // ticks live clock every second
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // GET /attendance/daily?month=... -> reloads log whenever month changes
  useEffect(() => {
    let active = true;

    apiRequest<DailyAttendanceResponse>(`/attendance/daily?month=${month}`)
      .then((res) => {
        if (!active) return;
        setRecords(Array.isArray(res?.records) ? res.records : []);
        setTodayRecord(res?.todayRecord ?? null);
        setError(null);
        setLoadedMonth(month);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load attendance records');
        setLoadedMonth(month);
      });

    return () => {
      active = false;
    };
  }, [month]);

  const loading = loadedMonth !== month;

  // POST /attendance/check-in -> server records timestamp and calculates late minutes
  const handleCheckIn = async () => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ record: DailyAttendanceItem }>('/attendance/check-in', {
        method: 'POST',
      });
      setTodayRecord(res.record);
      if (res.record.date.startsWith(month)) {
        setRecords((prev) => [res.record, ...prev.filter((r) => r.id !== res.record.id)]);
      }
      setSuccess(
        res.record.isLate
          ? `Checked in at ${formatTime(res.record.checkInAt)} (Late by ${res.record.lateMinutes} mins).`
          : `Checked in on time at ${formatTime(res.record.checkInAt)}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  // POST /attendance/check-out -> sends optional note; overtime stays pending for HR
  const handleCheckOut = async () => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ record: DailyAttendanceItem }>('/attendance/check-out', {
        method: 'POST',
        body: JSON.stringify({ note: checkOutNote.trim() || undefined }),
      });
      setCheckOutNote('');
      setTodayRecord(res.record);
      setRecords((prev) => prev.map((r) => (r.id === res.record.id ? res.record : r)));
      setSuccess(
        `Checked out at ${formatTime(res.record.checkOutAt)}. Working hours: ${res.record.workingHours}h, Overtime: ${res.record.overtimeHours}h${res.record.overtimeHours > 0 ? ' (Pending HR Approval)' : ''}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-out failed');
    } finally {
      setSubmitting(false);
    }
  };

  const presentDays = records.filter(
    (r) => r.status === 'PRESENT' || r.status === 'HALF_DAY',
  ).length;
  const totalWorkingHours = Number(records.reduce((sum, r) => sum + r.workingHours, 0).toFixed(2));
  const totalOvertimeHours = Number(
    records
      .filter((r) => r.overtimeStatus === 'APPROVED')
      .reduce((sum, r) => sum + r.overtimeHours, 0)
      .toFixed(2),
  );
  const lateDays = records.filter((r) => r.isLate).length;

  const isOnLeaveToday =
    todayRecord?.status === 'ON_LEAVE' || todayRecord?.status === 'UNPAID_LEAVE';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Daily Attendance</h1>
          <p className="text-sm text-gray-500 mt-1">
            Check in and check out daily. Shift starts at 09:30 AM · Standard workday is 8 hours.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="attendance-month" className="text-xs font-semibold text-gray-600">
            Month:
          </label>
          <input
            id="attendance-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
          />
        </div>
      </div>

      {/* Feedback Banners */}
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

      {/* Today's Live Check-In / Check-Out Card */}
      <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {clock.toLocaleDateString('en-IN', {
              weekday: 'long',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </p>
          <p className="text-3xl font-bold text-gray-900 mt-1 tabular-nums">
            {clock.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true,
            })}
          </p>

          {todayRecord?.checkInAt && (
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-600">
              <span>
                In: <strong className="text-gray-900">{formatTime(todayRecord.checkInAt)}</strong>
              </span>
              {todayRecord.checkOutAt && (
                <span>
                  · Out:{' '}
                  <strong className="text-gray-900">{formatTime(todayRecord.checkOutAt)}</strong>
                </span>
              )}
              {todayRecord.isLate ? (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                  Late by {todayRecord.lateMinutes} min
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C]">
                  On Time
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isOnLeaveToday ? (
            <span className="px-4 py-2.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold">
              On Approved Leave Today
            </span>
          ) : !todayRecord?.checkInAt ? (
            <button
              type="button"
              disabled={submitting || loading}
              onClick={() => void handleCheckIn()}
              className="px-6 py-3 rounded-xl bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer shadow-xs transition"
            >
              {submitting ? 'Checking In...' : 'Check In Now'}
            </button>
          ) : !todayRecord.checkOutAt ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                value={checkOutNote}
                onChange={(e) => setCheckOutNote(e.target.value)}
                placeholder="Optional note (e.g. OT reason)"
                className="px-3 py-2.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-[#0E836C] w-full sm:w-56"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCheckOut()}
                className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer shadow-xs transition shrink-0"
              >
                {submitting ? 'Checking Out...' : 'Check Out Now'}
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-[#0D3830]">
              <p className="font-bold text-[#0E836C]">Day Completed</p>
              <p className="mt-0.5">
                Worked <strong>{todayRecord.workingHours}h</strong> · Overtime{' '}
                <strong>{todayRecord.overtimeHours}h</strong>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Monthly KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Present Days ({month})</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">{loading ? '—' : presentDays}</p>
          <p className="text-[11px] text-amber-600 font-medium mt-1">
            Late arrivals: {loading ? '—' : lateDays}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Working Hours</p>
          <p className="text-2xl font-bold text-[#0E836C] mt-2">
            {loading ? '—' : `${totalWorkingHours}h`}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">Standard shift: 8h / day</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Overtime</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : `${totalOvertimeHours}h`}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">Approved overtime beyond 8h / day</p>
        </div>
      </div>

      {/* Daily Attendance Log Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900">Attendance Log ({month})</h2>
        </div>

        {loading ? (
          <p className="p-8 text-center text-xs text-gray-400">Loading attendance log...</p>
        ) : records.length === 0 ? (
          <p className="p-10 text-center text-xs text-gray-500">
            No attendance records found for {month}. Click &quot;Check In Now&quot; to record
            today&apos;s attendance.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Check-In</th>
                  <th className="px-5 py-3">Check-Out</th>
                  <th className="px-5 py-3">Working Hrs</th>
                  <th className="px-5 py-3">Late</th>
                  <th className="px-5 py-3">Overtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-3.5 font-semibold text-gray-900">{rec.date}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[rec.status]}`}
                      >
                        {rec.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-gray-700">{formatTime(rec.checkInAt)}</td>
                    <td className="px-5 py-3.5 text-gray-700">{formatTime(rec.checkOutAt)}</td>
                    <td className="px-5 py-3.5 font-semibold text-gray-900">
                      {rec.workingHours > 0 ? `${rec.workingHours}h` : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      {rec.isLate ? (
                        <span className="text-amber-700 font-semibold">{rec.lateMinutes} min</span>
                      ) : (
                        <span className="text-gray-400">On Time</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-semibold">
                      {rec.overtimeHours > 0 ? (
                        <span
                          className={
                            rec.overtimeStatus === 'APPROVED'
                              ? 'text-[#0E836C]'
                              : rec.overtimeStatus === 'REJECTED'
                                ? 'text-red-500 line-through'
                                : 'text-amber-600'
                          }
                        >
                          +{rec.overtimeHours}h{' '}
                          <span className="text-[10px]">
                            (
                            {rec.overtimeStatus === 'APPROVED'
                              ? 'Approved'
                              : rec.overtimeStatus === 'REJECTED'
                                ? 'Rejected'
                                : 'Pending'}
                            )
                          </span>
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
