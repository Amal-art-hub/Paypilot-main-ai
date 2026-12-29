import { useEffect, useState, type FormEvent } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../lib/api';

interface LeaveTypeItem {
  id: string;
  companyId: string;
  name: string;
  code: string;
  annualQuota: number;
  isPaid: boolean;
  description?: string;
}

interface LeaveRequestItem {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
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

type ActiveTab = 'REQUESTS' | 'CATEGORIES';
type StatusFilter = 'PENDING' | 'ALL' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
type ReviewAction = 'APPROVE' | 'REJECT';
const PAGE_LIMIT = 20;

const STATUS_BADGE: Record<LeaveRequestItem['status'], string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-[#0E836C]',
  REJECTED: 'bg-red-50 text-red-600',
  CANCELLED: 'bg-gray-100 text-gray-600',
};

export default function HrLeavesPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('REQUESTS');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('PENDING');
  const [requestSearch, setRequestSearch] = useState('');
  const [requestPage, setRequestPage] = useState(1);

  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Approve / Reject Review Modal state
  const [reviewTarget, setReviewTarget] = useState<LeaveRequestItem | null>(null);
  const [reviewAction, setReviewAction] = useState<ReviewAction>('APPROVE');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Add / Edit Leave Category Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveTypeItem | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [annualQuota, setAnnualQuota] = useState('12');
  const [isPaid, setIsPaid] = useState(true);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete Leave Category ConfirmDialog state
  const [deleteTarget, setDeleteTarget] = useState<LeaveTypeItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // loads leave categories and all company leave requests together
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ leaveTypes: LeaveTypeItem[] }>('/leaves/types'),
      apiRequest<{ leaveRequests: LeaveRequestItem[] }>('/leaves'),
    ])
      .then(([typesRes, reqsRes]) => {
        if (!active) return;
        setLeaveTypes(Array.isArray(typesRes?.leaveTypes) ? typesRes.leaveTypes : []);
        setRequests(Array.isArray(reqsRes?.leaveRequests) ? reqsRes.leaveRequests : []);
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

  // --- Approve / Reject Handlers ---
  // opens the approve/reject dialog with a fresh note input
  const openReviewModal = (req: LeaveRequestItem, action: ReviewAction) => {
    setReviewTarget(req);
    setReviewAction(action);
    setReviewComment('');
    setReviewError(null);
  };

  // PATCH /leaves/:id/approve or /reject (approve also syncs DailyAttendance on the backend)
  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;

    if (reviewAction === 'REJECT' && reviewComment.trim().length < 3) {
      setReviewError('Please enter a rejection reason (at least 3 characters).');
      return;
    }

    setReviewSubmitting(true);
    setReviewError(null);
    setSuccess(null);

    try {
      const endpoint =
        reviewAction === 'APPROVE'
          ? `/leaves/${reviewTarget.id}/approve`
          : `/leaves/${reviewTarget.id}/reject`;

      const res = await apiRequest<{
        leaveRequest: LeaveRequestItem;
        syncedAttendanceDays?: number;
      }>(endpoint, {
        method: 'PATCH',
        body: JSON.stringify({ comment: reviewComment.trim() }),
      });

      setRequests((prev) =>
        prev.map((item) => (item.id === res.leaveRequest.id ? res.leaveRequest : item)),
      );

      if (reviewAction === 'APPROVE') {
        const attendanceLabel = res.leaveRequest.isPaid ? 'ON_LEAVE' : 'UNPAID_LEAVE';
        setSuccess(
          `Approved ${res.leaveRequest.totalDays} day(s) of ${res.leaveRequest.leaveTypeName} for ${res.leaveRequest.employeeName || 'employee'}. Synced ${res.syncedAttendanceDays ?? res.leaveRequest.totalDays} day(s) into Daily Attendance as ${attendanceLabel}.`,
        );
      } else {
        setSuccess(
          `Rejected ${res.leaveRequest.leaveTypeName} request for ${res.leaveRequest.employeeName || 'employee'}. Held balance has been restored.`,
        );
      }

      setReviewTarget(null);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Failed to process leave review');
    } finally {
      setReviewSubmitting(false);
    }
  };

  // --- Leave Category Handlers ---
  // resets modal fields for adding a new leave category
  const openCreateModal = () => {
    setEditingType(null);
    setName('');
    setCode('');
    setAnnualQuota('12');
    setIsPaid(true);
    setDescription('');
    setModalError(null);
    setModalOpen(true);
  };

  // pre-fills modal fields with the selected leave category
  const openEditModal = (item: LeaveTypeItem) => {
    setEditingType(item);
    setName(item.name);
    setCode(item.code);
    setAnnualQuota(String(item.annualQuota));
    setIsPaid(item.isPaid);
    setDescription(item.description || '');
    setModalError(null);
    setModalOpen(true);
  };

  // POST /leaves/types/seed-defaults -> adds missing default categories idempotently
  const handleSeedDefaults = async () => {
    setSeeding(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ leaveTypes: LeaveTypeItem[]; createdCount: number }>(
        '/leaves/types/seed-defaults',
        { method: 'POST' },
      );
      setLeaveTypes(res.leaveTypes);
      setSuccess(
        res.createdCount > 0
          ? `Added ${res.createdCount} default leave categories.`
          : 'All default leave categories already exist.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load default categories');
    } finally {
      setSeeding(false);
    }
  };

  // PATCH /leaves/types/:id when editing, POST /leaves/types when creating
  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    setSuccess(null);

    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      annualQuota: isPaid ? Number(annualQuota) || 0 : 0,
      isPaid,
      description: description.trim(),
    };

    try {
      if (editingType) {
        const res = await apiRequest<{ leaveType: LeaveTypeItem }>(
          `/leaves/types/${editingType.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify(payload),
          },
        );
        setLeaveTypes((prev) =>
          prev.map((item) => (item.id === res.leaveType.id ? res.leaveType : item)),
        );
        setSuccess(`Updated leave category "${res.leaveType.name}".`);
      } else {
        const res = await apiRequest<{ leaveType: LeaveTypeItem }>('/leaves/types', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setLeaveTypes((prev) => [...prev, res.leaveType]);
        setSuccess(`Created leave category "${res.leaveType.name}".`);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save leave category');
    } finally {
      setSaving(false);
    }
  };

  // DELETE /leaves/types/:id -> removes unused leave category
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    setSuccess(null);

    try {
      await apiRequest<{ message: string }>(`/leaves/types/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      setLeaveTypes((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setSuccess(`Deleted leave category "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete leave category');
    } finally {
      setDeleting(false);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;
  // filters leave requests by status pill and search term, then slices 20 rows per page
  const requestQuery = requestSearch.trim().toLowerCase();
  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (!requestQuery) return true;
    return (
      (r.employeeName?.toLowerCase().includes(requestQuery) ?? false) ||
      (r.employeeCode?.toLowerCase().includes(requestQuery) ?? false) ||
      r.leaveTypeName.toLowerCase().includes(requestQuery) ||
      r.leaveTypeCode.toLowerCase().includes(requestQuery) ||
      r.reason.toLowerCase().includes(requestQuery)
    );
  });
  const requestTotalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_LIMIT));
  const safeRequestPage = Math.min(requestPage, requestTotalPages);
  const requestStartIdx = (safeRequestPage - 1) * PAGE_LIMIT;
  const paginatedRequests = filteredRequests.slice(requestStartIdx, requestStartIdx + PAGE_LIMIT);

  const paidCount = leaveTypes.filter((t) => t.isPaid).length;
  const unpaidCount = leaveTypes.length - paidCount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leave Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review employee leave requests (approved leaves auto-sync to attendance) and manage
            company leave categories.
          </p>
        </div>
        {activeTab === 'CATEGORIES' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDefaults()}
              className="px-3.5 py-2 rounded-xl border border-[#0E836C] text-[#0E836C] hover:bg-emerald-50 disabled:opacity-60 text-xs font-semibold cursor-pointer transition"
            >
              {seeding ? 'Loading...' : 'Load Default Categories'}
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer shadow-xs transition"
            >
              + Add Category
            </button>
          </div>
        )}
      </div>

      {/* Main Tabs */}
      <div className="inline-flex rounded-xl bg-white border border-gray-200 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('REQUESTS')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'REQUESTS'
              ? 'bg-[#0E836C] text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <span>Leave Requests</span>
          {pendingCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'REQUESTS' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {pendingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('CATEGORIES')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'CATEGORIES'
              ? 'bg-[#0E836C] text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Leave Categories ({leaveTypes.length})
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

      {/* TAB 1: LEAVE REQUESTS QUEUE */}
      {activeTab === 'REQUESTS' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Pending Approvals</p>
              <p className="text-2xl font-bold text-amber-600 mt-2">
                {loading ? '—' : pendingCount}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Awaiting HR review</p>
            </div>
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Approved Leaves</p>
              <p className="text-2xl font-bold text-[#0E836C] mt-2">
                {loading ? '—' : approvedCount}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Synced to Daily Attendance</p>
            </div>
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Total Requests</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {loading ? '—' : requests.length}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">All company leave applications</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  value={requestSearch}
                  onChange={(e) => {
                    setRequestSearch(e.target.value);
                    setRequestPage(1);
                  }}
                  placeholder="Search by employee, leave type, or reason..."
                  className="w-full px-3.5 py-2 pr-8 text-xs border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:border-[#0E836C]"
                />
                {requestSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setRequestSearch('');
                      setRequestPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['PENDING', 'ALL', 'APPROVED', 'REJECTED', 'CANCELLED'] as StatusFilter[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStatusFilter(st);
                        setRequestPage(1);
                      }}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                        statusFilter === st
                          ? 'bg-[#0E836C] text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {st === 'ALL' ? 'All' : st}
                    </button>
                  ),
                )}
              </div>
            </div>

            {loading ? (
              <p className="p-8 text-center text-xs text-gray-400">Loading leave requests...</p>
            ) : filteredRequests.length === 0 ? (
              <p className="p-10 text-center text-xs text-gray-500">
                No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} leave requests found
                {requestSearch.trim() ? ' matching your search.' : '.'}
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        <th className="px-5 py-3">Employee</th>
                        <th className="px-5 py-3">Leave Type</th>
                        <th className="px-5 py-3">Dates</th>
                        <th className="px-5 py-3">Days</th>
                        <th className="px-5 py-3">Reason</th>
                        <th className="px-5 py-3">HR Note</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {paginatedRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-gray-50/70">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-gray-900">{req.employeeName || '—'}</p>
                            <p className="text-[10px] font-mono text-gray-400">
                              {req.employeeCode || ''}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-gray-900">{req.leaveTypeName}</p>
                            <p
                              className={`text-[10px] font-medium ${
                                req.isPaid ? 'text-[#0E836C]' : 'text-red-600'
                              }`}
                            >
                              {req.isPaid ? 'Paid' : 'Unpaid (LOP)'}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-gray-700 whitespace-nowrap">
                            {req.startDate === req.endDate
                              ? req.startDate
                              : `${req.startDate} ➔ ${req.endDate}`}
                          </td>
                          <td className="px-5 py-3.5 font-bold text-gray-900">{req.totalDays}d</td>
                          <td className="px-5 py-3.5 text-gray-600 max-w-xs truncate">
                            {req.reason}
                          </td>
                          <td className="px-5 py-3.5 max-w-xs">
                            {req.reviewerComment ? (
                              <span
                                className={
                                  req.status === 'REJECTED'
                                    ? 'text-red-600 font-medium'
                                    : 'text-gray-600'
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
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openReviewModal(req, 'APPROVE')}
                                  className="px-3 py-1.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer transition"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openReviewModal(req, 'REJECT')}
                                  className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer transition"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-gray-100 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                  <span>
                    Showing {requestStartIdx + 1}–
                    {Math.min(requestStartIdx + PAGE_LIMIT, filteredRequests.length)} of{' '}
                    {filteredRequests.length} requests
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeRequestPage <= 1}
                      onClick={() => setRequestPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Prev
                    </button>
                    <span className="font-semibold text-gray-700">
                      Page {safeRequestPage} of {requestTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeRequestPage >= requestTotalPages}
                      onClick={() => setRequestPage((p) => Math.min(requestTotalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* TAB 2: LEAVE CATEGORIES */}
      {activeTab === 'CATEGORIES' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Total Leave Categories</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {loading ? '—' : leaveTypes.length}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Configured for your company</p>
            </div>
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Paid Categories</p>
              <p className="text-2xl font-bold text-[#0E836C] mt-2">{loading ? '—' : paidCount}</p>
              <p className="text-[11px] text-gray-400 mt-1">No salary deduction</p>
            </div>
            <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
              <p className="text-xs font-medium text-gray-500">Unpaid / LOP Categories</p>
              <p className="text-2xl font-bold text-red-600 mt-2">{loading ? '—' : unpaidCount}</p>
              <p className="text-[11px] text-gray-400 mt-1">Counted as Loss of Pay in payroll</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-bold text-gray-900">Leave Categories</h2>
            </div>

            {loading ? (
              <p className="p-8 text-center text-xs text-gray-400">Loading leave categories...</p>
            ) : leaveTypes.length === 0 ? (
              <div className="p-10 text-center text-xs text-gray-500 space-y-3">
                <p>No leave categories configured yet.</p>
                <p className="text-gray-400">
                  Click <strong>Load Default Categories</strong> to quickly add Casual, Sick,
                  Earned, and Unpaid (LOP) leaves.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Code</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Annual Quota</th>
                      <th className="px-5 py-3">Description</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {leaveTypes.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-3.5 font-semibold text-gray-900">{item.name}</td>
                        <td className="px-5 py-3.5 font-mono text-gray-600">{item.code}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              item.isPaid
                                ? 'bg-emerald-50 text-[#0E836C]'
                                : 'bg-red-50 text-red-600'
                            }`}
                          >
                            {item.isPaid ? 'Paid' : 'Unpaid (LOP)'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-gray-800">
                          {item.isPaid ? `${item.annualQuota} days / year` : 'Unlimited (Unpaid)'}
                        </td>
                        <td className="px-5 py-3.5 text-gray-500 max-w-xs truncate">
                          {item.description || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(item);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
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

      {/* Approve / Reject Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">
              {reviewAction === 'APPROVE' ? 'Approve Leave Request' : 'Reject Leave Request'}
            </h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              {reviewAction === 'APPROVE'
                ? `Approving will automatically mark ${reviewTarget.startDate} to ${reviewTarget.endDate} as ${reviewTarget.isPaid ? 'ON_LEAVE' : 'UNPAID_LEAVE'} in Daily Attendance.`
                : 'Rejecting will release the held days back to the employee’s leave balance.'}
            </p>

            {/* Request Summary Card */}
            <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-3.5 mb-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Employee</span>
                <span className="font-semibold text-gray-900">
                  {reviewTarget.employeeName} ({reviewTarget.employeeCode})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Leave Type</span>
                <span className="font-semibold text-gray-900">
                  {reviewTarget.leaveTypeName} ({reviewTarget.isPaid ? 'Paid' : 'Unpaid / LOP'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Duration</span>
                <span className="font-semibold text-[#0E836C]">
                  {reviewTarget.startDate === reviewTarget.endDate
                    ? reviewTarget.startDate
                    : `${reviewTarget.startDate} ➔ ${reviewTarget.endDate}`}{' '}
                  ({reviewTarget.totalDays}d)
                </span>
              </div>
              <div className="pt-1 border-t border-gray-200 text-gray-600">
                <span className="text-gray-400">Reason: </span>
                {reviewTarget.reason}
              </div>
            </div>

            {reviewError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {reviewError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {reviewAction === 'APPROVE' ? 'HR Note (Optional)' : 'Rejection Reason *'}
                </label>
                <textarea
                  rows={3}
                  required={reviewAction === 'REJECT'}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={
                    reviewAction === 'APPROVE'
                      ? 'e.g. Approved, enjoy your time off.'
                      : 'e.g. Critical sprint delivery scheduled on these dates.'
                  }
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
                    reviewAction === 'APPROVE'
                      ? 'bg-[#0E836C] hover:bg-[#0B6B58]'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {reviewSubmitting
                    ? 'Processing...'
                    : reviewAction === 'APPROVE'
                      ? 'Confirm Approval'
                      : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Leave Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">
              {editingType ? 'Edit Leave Category' : 'Add Leave Category'}
            </h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Define leave quota and whether this category is paid or unpaid (Loss of Pay).
            </p>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Casual Leave"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Code *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. CL"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] border border-gray-200 px-3.5 py-3">
                <div>
                  <p className="text-xs font-semibold text-gray-800">Paid Leave</p>
                  <p className="text-[11px] text-gray-500">
                    Uncheck for Unpaid / Loss of Pay (LOP) leave
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="w-4 h-4 accent-[#0E836C] cursor-pointer"
                />
              </div>

              {isPaid && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Annual Quota (Days / Year) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={annualQuota}
                    onChange={(e) => setAnnualQuota(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short policy note..."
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
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : editingType ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Leave Category?"
        message={`Are you sure you want to delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete Category"
        variant="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
