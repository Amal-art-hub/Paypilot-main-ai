import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest } from '../../lib/api';
import type { SalaryRevisionItem } from '../../components/SalaryRevisionModal';

interface EmployeeSummary {
  id: string;
  name: string;
  employeeCode: string;
  designation: string;
  department: string;
}

type StatusTab = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';
const PAGE_LIMIT = 20;

// formats currency values as rounded INR
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function SalaryApprovalsPage() {
  const [revisions, setRevisions] = useState<SalaryRevisionItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [tab, setTab] = useState<StatusTab>('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Approve / Reject Modal state
  const [activeReview, setActiveReview] = useState<{
    revision: SalaryRevisionItem;
    action: 'APPROVE' | 'REJECT';
  } | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // loads revision requests (payroll-service) and employees (workforce-service) for names
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ revisions: SalaryRevisionItem[] }>('/salary-revisions'),
      apiRequest<{ employees: EmployeeSummary[] }>('/employees'),
    ])
      .then(([revRes, empRes]) => {
        if (!active) return;
        setRevisions(Array.isArray(revRes?.revisions) ? revRes.revisions : []);
        setEmployees(Array.isArray(empRes?.employees) ? empRes.employees : []);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : 'Failed to load revision requests');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // quick id -> employee lookup for rendering names inside each revision card
  const employeeById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  // filters cards by selected status tab and search term
  const filteredRevisions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return revisions.filter((r) => {
      if (tab !== 'ALL' && r.status !== tab) return false;
      if (!q) return true;
      const emp = employeeById.get(r.employeeId);
      return (
        (emp?.name.toLowerCase().includes(q) ?? false) ||
        (emp?.employeeCode.toLowerCase().includes(q) ?? false) ||
        (emp?.department.toLowerCase().includes(q) ?? false) ||
        (emp?.designation.toLowerCase().includes(q) ?? false) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [revisions, employeeById, tab, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRevisions.length / PAGE_LIMIT));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_LIMIT;
  const paginatedRevisions = filteredRevisions.slice(startIdx, startIdx + PAGE_LIMIT);

  const today = new Date().toISOString().slice(0, 10);

  // opens approve/reject modal with a fresh comment field
  const openReviewModal = (revision: SalaryRevisionItem, action: 'APPROVE' | 'REJECT') => {
    setActiveReview({ revision, action });
    setComment('');
    setModalError(null);
  };

  // PATCH /salary-revisions/:id/approve or /reject (rejection needs a reason)
  const handleConfirmReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeReview) return;

    if (activeReview.action === 'REJECT' && comment.trim().length < 3) {
      setModalError('Please provide a rejection reason (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    setModalError(null);
    setSuccess(null);

    try {
      const endpoint =
        activeReview.action === 'APPROVE'
          ? `/salary-revisions/${activeReview.revision.id}/approve`
          : `/salary-revisions/${activeReview.revision.id}/reject`;

      const res = await apiRequest<{ revision: SalaryRevisionItem }>(endpoint, {
        method: 'PATCH',
        body: JSON.stringify({ comment: comment.trim() }),
      });

      setRevisions((prev) =>
        prev.map((item) => (item.id === res.revision.id ? res.revision : item)),
      );

      const empName = employeeById.get(res.revision.employeeId)?.name || 'employee';
      if (activeReview.action === 'APPROVE') {
        setSuccess(
          res.revision.appliedToStructure
            ? `Approved and applied new salary immediately for ${empName}.`
            : `Approved for ${empName}. Scheduled to take effect on ${res.revision.effectiveDate}.`,
        );
      } else {
        setSuccess(`Rejected salary revision request for ${empName}.`);
      }

      setActiveReview(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to submit review decision');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: { key: StatusTab; label: string; count: number }[] = [
    {
      key: 'PENDING',
      label: 'Pending',
      count: revisions.filter((r) => r.status === 'PENDING').length,
    },
    {
      key: 'APPROVED',
      label: 'Approved',
      count: revisions.filter((r) => r.status === 'APPROVED').length,
    },
    {
      key: 'REJECTED',
      label: 'Rejected',
      count: revisions.filter((r) => r.status === 'REJECTED').length,
    },
    { key: 'ALL', label: 'All', count: revisions.length },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Salary Revision Approvals</h1>
        <p className="text-sm text-gray-500 mt-1">
          Compare previous vs proposed compensation and approve or reject HR revision requests.
        </p>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
                tab === t.key
                  ? 'bg-[#0E836C] text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by employee name, code, or reason..."
            className="w-full px-3.5 py-2 pr-8 text-xs border border-gray-200 rounded-xl bg-white text-gray-700 focus:outline-none focus:border-[#0E836C]"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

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

      {/* Revisions List */}
      {loading ? (
        <div className="rounded-2xl bg-white border border-gray-100 p-8 text-center text-xs text-gray-400">
          Loading salary revision requests...
        </div>
      ) : filteredRevisions.length === 0 ? (
        <div className="rounded-2xl bg-white border border-gray-100 p-10 text-center text-xs text-gray-500">
          No {tab === 'ALL' ? '' : tab.toLowerCase()} salary revision requests found
          {search.trim() ? ' matching your search.' : '.'}
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedRevisions.map((rev) => {
            const emp = employeeById.get(rev.employeeId);
            const isFuture = rev.effectiveDate > today;
            const statusColor =
              rev.status === 'APPROVED'
                ? 'bg-emerald-50 text-[#0E836C]'
                : rev.status === 'REJECTED'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-amber-50 text-amber-700';

            return (
              <div
                key={rev.id}
                className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-base font-bold text-gray-900">
                        {emp ? `${emp.name} (${emp.employeeCode})` : rev.employeeId}
                      </h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusColor}`}
                      >
                        {rev.status}
                      </span>
                      {rev.status === 'APPROVED' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">
                          {rev.appliedToStructure
                            ? 'Applied to Salary'
                            : `Scheduled (${rev.effectiveDate})`}
                        </span>
                      )}
                    </div>
                    {emp && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        {emp.designation} · {emp.department}
                      </p>
                    )}
                  </div>

                  <div className="text-xs sm:text-right">
                    <p className="text-gray-500">
                      Effective Date:{' '}
                      <span className="font-semibold text-gray-800">{rev.effectiveDate}</span>
                    </p>
                    {rev.status === 'PENDING' && (
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {isFuture
                          ? 'Will be scheduled for future effective date'
                          : 'Will apply immediately upon approval'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Previous vs Proposed Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs mb-4">
                  <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-3.5">
                    <p className="text-[11px] font-semibold uppercase text-gray-400 mb-1.5">
                      Previous Salary
                    </p>
                    <p className="text-base font-bold text-gray-700">
                      {formatINR(rev.previousSalary.netSalary)}{' '}
                      <span className="text-[11px] font-normal">/mo net</span>
                    </p>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Basic {formatINR(rev.previousSalary.basic)} · HRA{' '}
                      {formatINR(rev.previousSalary.hra)} · Allow{' '}
                      {formatINR(rev.previousSalary.allowances)} · Ded -
                      {formatINR(rev.previousSalary.deductions)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-emerald-50/40 border border-[#0E836C]/20 p-3.5">
                    <p className="text-[11px] font-semibold uppercase text-[#0E836C] mb-1.5">
                      Proposed Salary
                    </p>
                    <p className="text-base font-bold text-[#0E836C]">
                      {formatINR(rev.proposedSalary.netSalary)}{' '}
                      <span className="text-[11px] font-normal">/mo net</span>
                    </p>
                    <p className="text-[11px] text-gray-600 mt-1">
                      Basic {formatINR(rev.proposedSalary.basic)} · HRA{' '}
                      {formatINR(rev.proposedSalary.hra)} · Allow{' '}
                      {formatINR(rev.proposedSalary.allowances)} · Ded -
                      {formatINR(rev.proposedSalary.deductions)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-3.5 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-gray-400 mb-1">
                        Net Change
                      </p>
                      <p
                        className={`text-base font-bold ${
                          rev.netDelta >= 0 ? 'text-[#0E836C]' : 'text-red-600'
                        }`}
                      >
                        {rev.netDelta >= 0 ? '+' : ''}
                        {formatINR(rev.netDelta)} ({rev.netDelta >= 0 ? '+' : ''}
                        {rev.percentageChange}%)
                      </p>
                    </div>
                    <p className="text-[11px] text-gray-600 mt-1.5">
                      <span className="font-semibold">Reason:</span> {rev.reason}
                    </p>
                  </div>
                </div>

                {/* Reviewer Comment (if already reviewed) OR Action Buttons (if PENDING) */}
                {rev.reviewerComment && (
                  <p className="text-xs text-gray-600 bg-gray-50 rounded-lg px-3.5 py-2 mb-3">
                    <span className="font-semibold text-gray-800">Reviewer Note:</span>{' '}
                    {rev.reviewerComment}
                  </p>
                )}

                {rev.status === 'PENDING' && (
                  <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => openReviewModal(rev, 'REJECT')}
                      className="px-4 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer transition"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openReviewModal(rev, 'APPROVE')}
                      className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer transition"
                    >
                      Approve Revision
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <div className="rounded-2xl bg-white border border-gray-100 px-5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
            <span>
              Showing {startIdx + 1}–{Math.min(startIdx + PAGE_LIMIT, filteredRevisions.length)} of{' '}
              {filteredRevisions.length} requests
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Prev
              </button>
              <span className="font-semibold text-gray-700">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve / Reject Confirmation Modal */}
      {activeReview && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">
              {activeReview.action === 'APPROVE'
                ? 'Approve Salary Revision'
                : 'Reject Salary Revision'}
            </h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              {employeeById.get(activeReview.revision.employeeId)?.name ||
                activeReview.revision.employeeId}{' '}
              · {formatINR(activeReview.revision.previousSalary.netSalary)} ➔{' '}
              {formatINR(activeReview.revision.proposedSalary.netSalary)} (Effective{' '}
              {activeReview.revision.effectiveDate})
            </p>

            {modalError && (
              <div
                role="alert"
                className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleConfirmReview(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {activeReview.action === 'APPROVE'
                    ? 'Reviewer Comment (Optional)'
                    : 'Rejection Reason *'}
                </label>
                <textarea
                  rows={3}
                  required={activeReview.action === 'REJECT'}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    activeReview.action === 'APPROVE'
                      ? 'e.g. Approved as per annual appraisal budget'
                      : 'e.g. Exceeds Q4 department budget, please revise'
                  }
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveReview(null)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
                    activeReview.action === 'APPROVE'
                      ? 'bg-[#0E836C] hover:bg-[#0B6B58]'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {submitting
                    ? 'Saving...'
                    : activeReview.action === 'APPROVE'
                      ? 'Confirm Approval'
                      : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
