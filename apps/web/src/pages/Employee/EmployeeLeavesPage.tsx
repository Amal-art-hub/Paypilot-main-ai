import { useEffect, useState, type FormEvent } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../lib/api';

interface LeaveBalanceItem {
  leaveTypeId: string;
  name: string;
  code: string;
  isPaid: boolean;
  annualQuota: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number | null; // null = Unlimited (Unpaid/LOP)
}

interface LeaveRequestItem {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  leaveTypeName: string;
  leaveTypeCode: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reviewerComment?: string;
  createdAt: string;
}

const STATUS_BADGE: Record<LeaveRequestItem['status'], string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-[#0E836C]',
  REJECTED: 'bg-red-50 text-red-600',
  CANCELLED: 'bg-gray-100 text-gray-600',
};

// inclusive day count between start and end dates (uses UTC to avoid DST off-by-one)
function calcInclusiveDays(start: string, end: string): number {
  if (!start || !end || end < start) return 0;
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const diff = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd);
  return Math.round(diff / 86_400_000) + 1;
}

export default function EmployeeLeavesPage() {
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Apply for Leave Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Cancel Pending Leave ConfirmDialog state
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestItem | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // loads leave balances and the employee's leave history together
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ balances: LeaveBalanceItem[] }>('/leaves/balance'),
      apiRequest<{ leaveRequests: LeaveRequestItem[] }>('/leaves'),
    ])
      .then(([balRes, reqRes]) => {
        if (!active) return;
        setBalances(Array.isArray(balRes?.balances) ? balRes.balances : []);
        setRequests(Array.isArray(reqRes?.leaveRequests) ? reqRes.leaveRequests : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load leave data');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // resets the leave modal with today's date and first leave type
  const openApplyModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setLeaveTypeId(balances[0]?.leaveTypeId || '');
    setStartDate(today);
    setEndDate(today);
    setReason('');
    setModalError(null);
    setModalOpen(true);
  };

  const previewDays = calcInclusiveDays(startDate, endDate);
  const selectedBalance = balances.find((b) => b.leaveTypeId === leaveTypeId);

  // POST /leaves -> creates pending request and refreshes balances
  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!leaveTypeId) {
      setModalError('Please select a leave category.');
      return;
    }
    if (endDate < startDate) {
      setModalError('End date cannot be before start date.');
      return;
    }
    if (reason.trim().length < 3) {
      setModalError('Please enter a brief reason (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    setModalError(null);
    setSuccess(null);

    try {
      const res = await apiRequest<{ leaveRequest: LeaveRequestItem }>('/leaves', {
        method: 'POST',
        body: JSON.stringify({
          leaveTypeId,
          startDate,
          endDate,
          reason: reason.trim(),
        }),
      });

      setRequests((prev) => [res.leaveRequest, ...prev]);

      // Refresh balances immediately so Pending & Remaining update live
      const balRes = await apiRequest<{ balances: LeaveBalanceItem[] }>('/leaves/balance').catch(
        () => null,
      );
      if (balRes?.balances) {
        setBalances(balRes.balances);
      }

      setSuccess(
        `Applied for ${res.leaveRequest.totalDays} day(s) of ${res.leaveRequest.leaveTypeName} (Pending HR Approval).`,
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to submit leave application');
    } finally {
      setSubmitting(false);
    }
  };

  // PATCH /leaves/:id/cancel -> cancels a pending request and frees held days
  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);
    setSuccess(null);

    try {
      const res = await apiRequest<{ leaveRequest: LeaveRequestItem }>(
        `/leaves/${cancelTarget.id}/cancel`,
        { method: 'PATCH' },
      );

      setRequests((prev) =>
        prev.map((item) => (item.id === res.leaveRequest.id ? res.leaveRequest : item)),
      );

      // Refresh balances immediately so held pending days are released back
      const balRes = await apiRequest<{ balances: LeaveBalanceItem[] }>('/leaves/balance').catch(
        () => null,
      );
      if (balRes?.balances) {
        setBalances(balRes.balances);
      }

      setSuccess(
        `Cancelled ${res.leaveRequest.totalDays} day(s) of ${res.leaveRequest.leaveTypeName}. Balance restored.`,
      );
      setCancelTarget(null);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Failed to cancel leave request');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Leaves</h1>
          <p className="text-sm text-gray-500 mt-1">
            View your remaining leave balances, submit new leave applications, and track HR approval
            status.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || balances.length === 0}
          onClick={openApplyModal}
          className="px-4 py-2.5 rounded-xl bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-xs transition"
        >
          + Apply for Leave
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

      {/* Leave Balance Cards */}
      <div>
        <h2 className="text-sm font-bold text-gray-900 mb-3">
          Leave Balances ({new Date().getFullYear()})
        </h2>
        {loading ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-8 text-center text-xs text-gray-400">
            Loading leave balances...
          </div>
        ) : balances.length === 0 ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-8 text-center text-xs text-gray-500">
            No leave categories configured by HR yet. Please contact your HR Manager.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {balances.map((bal) => (
              <div
                key={bal.leaveTypeId}
                className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-gray-900 truncate">{bal.name}</p>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                      bal.isPaid ? 'bg-emerald-50 text-[#0E836C]' : 'bg-red-50 text-red-600'
                    }`}
                  >
                    {bal.isPaid ? bal.code : 'LOP'}
                  </span>
                </div>

                <p className="text-2xl font-bold text-[#0E836C] mt-3">
                  {bal.isPaid ? (
                    <>
                      {bal.remainingDays}{' '}
                      <span className="text-xs font-normal text-gray-400">days left</span>
                    </>
                  ) : (
                    <span className="text-lg text-gray-800">Unpaid</span>
                  )}
                </p>

                <p className="text-[11px] text-gray-500 mt-2">
                  {bal.isPaid
                    ? `Quota: ${bal.annualQuota} · Used: ${bal.usedDays} · Pending: ${bal.pendingDays}`
                    : `Used: ${bal.usedDays}d · Pending: ${bal.pendingDays}d`}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Leave History Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900">Leave History</h2>
        </div>

        {loading ? (
          <p className="p-8 text-center text-xs text-gray-400">Loading leave history...</p>
        ) : requests.length === 0 ? (
          <p className="p-10 text-center text-xs text-gray-500">
            You haven&apos;t applied for any leave yet. Click &quot;+ Apply for Leave&quot; to
            submit a request.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-3">Leave Type</th>
                  <th className="px-5 py-3">Dates</th>
                  <th className="px-5 py-3">Days</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">HR Note</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {requests.map((req) => (
                  <tr key={req.id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-gray-900">{req.leaveTypeName}</p>
                      <p className="text-[10px] text-gray-400">
                        {req.isPaid ? 'Paid' : 'Unpaid (LOP)'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-gray-700 whitespace-nowrap">
                      {req.startDate === req.endDate
                        ? req.startDate
                        : `${req.startDate} ➔ ${req.endDate}`}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-gray-900">{req.totalDays}d</td>
                    <td className="px-5 py-3.5 text-gray-600 max-w-xs truncate">{req.reason}</td>
                    <td className="px-5 py-3.5 max-w-xs">
                      {req.reviewerComment ? (
                        <span
                          className={
                            req.status === 'REJECTED' ? 'text-red-600 font-medium' : 'text-gray-600'
                          }
                        >
                          {req.reviewerComment}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[req.status]}`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {req.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelError(null);
                            setCancelTarget(req);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer transition"
                        >
                          Cancel
                        </button>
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

      {/* Apply for Leave Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">Apply for Leave</h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Your request will be sent to HR for approval.
            </p>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleApply(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Leave Category *
                </label>
                <select
                  required
                  value={leaveTypeId}
                  onChange={(e) => setLeaveTypeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C] bg-white"
                >
                  {balances.map((b) => (
                    <option key={b.leaveTypeId} value={b.leaveTypeId}>
                      {b.name} ({b.code}) —{' '}
                      {b.isPaid ? `${b.remainingDays} days left` : 'Unpaid / LOP'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (e.target.value > endDate) setEndDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              {/* Live Days Summary */}
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-gray-500">Total Leave Duration</span>
                <span className="font-bold text-[#0E836C]">
                  {previewDays} day{previewDays === 1 ? '' : 's'}
                  {selectedBalance?.isPaid && selectedBalance.remainingDays !== null
                    ? ` (Available: ${selectedBalance.remainingDays}d)`
                    : ''}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Family function out of town"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Leave Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Cancel Pending Leave Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Leave Request?"
        message={
          cancelTarget
            ? `Are you sure you want to cancel your ${cancelTarget.totalDays}-day ${cancelTarget.leaveTypeName} request (${cancelTarget.startDate} to ${cancelTarget.endDate})? The held days will be returned to your balance.`
            : ''
        }
        confirmLabel="Cancel Leave"
        variant="danger"
        loading={cancelling}
        error={cancelError}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => {
          setCancelTarget(null);
          setCancelError(null);
        }}
      />
    </div>
  );
}
