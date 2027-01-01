import { useEffect, useState, type FormEvent } from 'react';
import type { CompanyPlan, OnboardingRequestStatus } from '@paypilot/shared';
import { apiRequest } from '../../lib/api';

interface OnboardingRequestItem {
  id: string;
  companyName: string;
  officialEmail: string;
  adminName: string;
  businessPhone: string;
  industry?: string;
  companySize?: string;
  companyWebsite?: string;
  registrationNumber: string;
  requestedPlan: CompanyPlan;
  status: OnboardingRequestStatus;
  reviewNotes?: string;
  rejectionReason?: string;
  createdCompanyId?: string;
  reviewedAt?: string;
  createdAt: string;
}

const ITEMS_PER_PAGE = 20;

export default function SuperAdminRequestsPage() {
  const [requests, setRequests] = useState<OnboardingRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OnboardingRequestStatus>('PENDING');
  const [page, setPage] = useState(1);

  // approve modal state
  const [approveTarget, setApproveTarget] = useState<OnboardingRequestItem | null>(null);
  const [approvePlan, setApprovePlan] = useState<CompanyPlan>('GROWTH');
  const [approveDays, setApproveDays] = useState(365);
  const [approveNotes, setApproveNotes] = useState('');

  // reject modal state
  const [rejectTarget, setRejectTarget] = useState<OnboardingRequestItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectNotes, setRejectNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // GET /auth/platform/onboarding-requests -> fetches kyb requests from landing page
  useEffect(() => {
    let active = true;
    apiRequest<{ requests: OnboardingRequestItem[] }>('/auth/platform/onboarding-requests')
      .then((res) => {
        if (active && Array.isArray(res.requests)) {
          setRequests(res.requests);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load onboarding requests');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const openApproveModal = (item: OnboardingRequestItem) => {
    setApproveTarget(item);
    setApprovePlan(item.requestedPlan);
    setApproveDays(365);
    setApproveNotes('');
    setModalError(null);
  };

  const openRejectModal = (item: OnboardingRequestItem) => {
    setRejectTarget(item);
    setRejectionReason('');
    setRejectNotes('');
    setModalError(null);
  };

  // PATCH /auth/platform/onboarding-requests/:id (APPROVE) -> provisions company + temp password email
  const handleApproveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setModalError(null);
    setBanner(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ message: string; request: OnboardingRequestItem }>(
        `/auth/platform/onboarding-requests/${approveTarget.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            action: 'APPROVE',
            plan: approvePlan,
            subscriptionDays: Number(approveDays),
            reviewNotes: approveNotes,
          }),
        },
      );
      setRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setBanner(res.message);
      setApproveTarget(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to approve request');
    } finally {
      setSubmitting(false);
    }
  };

  // PATCH /auth/platform/onboarding-requests/:id (REJECT) -> stores rejection reason
  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setModalError(null);
    setBanner(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ message: string; request: OnboardingRequestItem }>(
        `/auth/platform/onboarding-requests/${rejectTarget.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            action: 'REJECT',
            rejectionReason,
            reviewNotes: rejectNotes,
          }),
        },
      );
      setRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
      setBanner(res.message);
      setRejectTarget(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to reject request');
    } finally {
      setSubmitting(false);
    }
  };

  const counts = {
    PENDING: requests.filter((r) => r.status === 'PENDING').length,
    APPROVED: requests.filter((r) => r.status === 'APPROVED').length,
    REJECTED: requests.filter((r) => r.status === 'REJECTED').length,
    ALL: requests.length,
  };

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = requests.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (!normalizedSearch) return true;
    return (
      r.companyName.toLowerCase().includes(normalizedSearch) ||
      r.officialEmail.toLowerCase().includes(normalizedSearch) ||
      r.registrationNumber.toLowerCase().includes(normalizedSearch) ||
      (r.companyWebsite || '').toLowerCase().includes(normalizedSearch)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">KYB Onboarding Requests</h1>
        <p className="text-sm text-gray-500 mt-1">
          Verify company registration details submitted from the landing page before provisioning a
          tenant workspace.
        </p>
      </div>

      {banner && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#0E836C]">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-semibold hover:underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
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

      {/* Search + Status Filter Bar */}
      <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by company, official email, GSTIN, or website..."
          className="w-full lg:max-w-sm bg-[#F8FAFC] border border-gray-200 rounded-lg px-3.5 py-2 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'PENDING', label: `Pending (${counts.PENDING})` },
              { key: 'APPROVED', label: `Approved (${counts.APPROVED})` },
              { key: 'REJECTED', label: `Rejected (${counts.REJECTED})` },
              { key: 'ALL', label: `All (${counts.ALL})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                statusFilter === tab.key
                  ? 'bg-[#0D3830] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Requests Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Company &amp; Contact</th>
                <th className="py-3 px-4">KYB Details</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Status &amp; Notes</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    Loading onboarding requests...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} onboarding
                    requests found.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50/70 align-top">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-gray-900">{r.companyName}</p>
                      <p className="text-[11px] text-gray-600">{r.adminName}</p>
                      <p className="text-[11px] text-gray-500">{r.officialEmail}</p>
                      <p className="text-[11px] text-gray-400">{r.businessPhone}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-[11px] font-semibold text-gray-800">
                        {r.registrationNumber}
                      </p>
                      {r.companyWebsite ? (
                        <p className="text-[11px] text-[#0E836C] break-all mt-0.5">
                          {r.companyWebsite}
                        </p>
                      ) : (
                        <p className="text-[11px] text-gray-400 mt-0.5">No website provided</p>
                      )}
                      {(r.industry || r.companySize) && (
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {[r.industry, r.companySize ? `${r.companySize} staff` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-[#0E836C] border border-emerald-200">
                        {r.requestedPlan}
                      </span>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {new Date(r.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[220px]">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-50 text-[#0E836C]'
                            : r.status === 'REJECTED'
                              ? 'bg-red-50 text-red-600'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {r.status}
                      </span>
                      {r.rejectionReason && (
                        <p className="text-[11px] text-red-600 mt-1.5 break-words">
                          Reason: {r.rejectionReason}
                        </p>
                      )}
                      {r.reviewNotes && (
                        <p className="text-[11px] text-gray-500 mt-1 break-words">
                          Note: {r.reviewNotes}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {r.status === 'PENDING' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openApproveModal(r)}
                            className="px-3 py-1.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-[11px] font-semibold cursor-pointer transition"
                          >
                            Approve &amp; Onboard
                          </button>
                          <button
                            type="button"
                            onClick={() => openRejectModal(r)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-semibold cursor-pointer transition"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-gray-400">
                          {r.reviewedAt
                            ? `Reviewed ${new Date(r.reviewedAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                              })}`
                            : 'Completed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
          <span>
            Showing {filtered.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)} of {filtered.length} requests
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-gray-200 font-semibold disabled:opacity-50 cursor-pointer"
              >
                Prev
              </button>
              <span className="px-1 font-medium">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-gray-200 font-semibold disabled:opacity-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Approve & Onboard Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">Approve &amp; Onboard Company</h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Provision <strong>{approveTarget.companyName}</strong> and send a temporary password
              to <strong>{approveTarget.officialEmail}</strong>.
            </p>

            <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-3 text-[11px] text-gray-600 mb-4 space-y-1">
              <p>
                <span className="font-semibold text-gray-800">KYB Reg No:</span>{' '}
                {approveTarget.registrationNumber}
              </p>
              {approveTarget.companyWebsite && (
                <p>
                  <span className="font-semibold text-gray-800">Website:</span>{' '}
                  {approveTarget.companyWebsite}
                </p>
              )}
            </div>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleApproveSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Plan *</label>
                  <select
                    value={approvePlan}
                    onChange={(e) => setApprovePlan(e.target.value as CompanyPlan)}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  >
                    <option value="STARTER">Starter (10 seats)</option>
                    <option value="GROWTH">Growth (100 seats)</option>
                    <option value="ENTERPRISE">Enterprise (1,000 seats)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Validity (Days) *
                  </label>
                  <input
                    type="number"
                    required
                    min={7}
                    max={3650}
                    value={approveDays}
                    onChange={(e) => setApproveDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Review Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={approveNotes}
                  onChange={(e) => setApproveNotes(e.target.value)}
                  placeholder="e.g. GSTIN verified and annual invoice confirmed"
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setApproveTarget(null)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {submitting ? 'Approving...' : 'Approve & Send Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">Reject Onboarding Request</h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Record a reason for rejecting <strong>{rejectTarget.companyName}</strong>. No tenant
              workspace will be created.
            </p>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleRejectSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Rejection Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Unable to verify GSTIN / unverified domain"
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Internal Notes (optional)
                </label>
                <input
                  type="text"
                  value={rejectNotes}
                  onChange={(e) => setRejectNotes(e.target.value)}
                  placeholder="Optional follow-up note"
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {submitting ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
