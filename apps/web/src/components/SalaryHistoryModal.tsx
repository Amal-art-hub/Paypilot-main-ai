import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { SalaryRevisionItem } from './SalaryRevisionModal';

export interface SalaryHistoryItem {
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
  effectiveTo?: string;
  source: 'INITIAL' | 'DIRECT_UPDATE' | 'REVISION';
  revisionId?: string;
  changedBy?: string;
  note?: string;
  createdAt: string;
}

interface SalaryHistoryResponse {
  salaryStructure: {
    id: string;
    basic: number;
    hra: number;
    allowances: number;
    deductions: number;
    grossSalary: number;
    netSalary: number;
    effectiveFrom: string;
  } | null;
  history: SalaryHistoryItem[];
  revisions: SalaryRevisionItem[];
}

interface SalaryHistoryModalProps {
  employee: { id: string; name: string; employeeCode: string; designation: string };
  onClose: () => void;
}

type ModalTab = 'HISTORY' | 'AUDIT';

// formats currency values as rounded INR
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

// formats iso timestamps into readable local date/time
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const SOURCE_STYLE: Record<SalaryHistoryItem['source'], { label: string; className: string }> = {
  INITIAL: { label: 'Initial', className: 'bg-blue-50 text-blue-700' },
  DIRECT_UPDATE: { label: 'Direct Update', className: 'bg-gray-100 text-gray-700' },
  REVISION: { label: 'Approved Revision', className: 'bg-emerald-50 text-[#0E836C]' },
};

export default function SalaryHistoryModal({ employee, onClose }: SalaryHistoryModalProps) {
  const [tab, setTab] = useState<ModalTab>('HISTORY');
  const [data, setData] = useState<SalaryHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // GET /salary-structures/:employeeId -> returns current salary, ledger history, and revisions
  useEffect(() => {
    let active = true;

    apiRequest<SalaryHistoryResponse>(`/salary-structures/${employee.id}`)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load salary history');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [employee.id]);

  const history = data?.history ?? [];
  const revisions = data?.revisions ?? [];

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl my-8 max-h-[85vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Salary History & Audit Trail</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {employee.name} ({employee.employeeCode}) · {employee.designation}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg hover:bg-gray-100 text-gray-500 flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4 border-b border-gray-100 pb-3">
          <button
            type="button"
            onClick={() => setTab('HISTORY')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
              tab === 'HISTORY'
                ? 'bg-[#0E836C] text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Salary History ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('AUDIT')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
              tab === 'AUDIT'
                ? 'bg-[#0E836C] text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Revision Audit Trail ({revisions.length})
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 pr-1">
          {loading ? (
            <p className="py-10 text-center text-xs text-gray-400">
              Loading compensation history...
            </p>
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              {error}
            </div>
          ) : tab === 'HISTORY' ? (
            history.length === 0 ? (
              <p className="py-10 text-center text-xs text-gray-500">
                No salary history entries recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {history.map((entry, idx) => {
                  const badge = SOURCE_STYLE[entry.source] ?? SOURCE_STYLE.DIRECT_UPDATE;
                  const isCurrent = !entry.effectiveTo && idx === 0;
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-4 text-xs ${
                        isCurrent
                          ? 'bg-emerald-50/40 border-[#0E836C]/30'
                          : 'bg-[#F8FAFC] border-gray-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900">
                            {entry.effectiveFrom} ➔ {entry.effectiveTo || 'Present'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0E836C] text-white">
                              Current
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-400">
                          {formatDateTime(entry.createdAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mb-1.5">
                        <p className="text-sm font-bold text-[#0E836C]">
                          {formatINR(entry.netSalary)}{' '}
                          <span className="text-[11px] font-normal text-gray-500">/mo net</span>
                        </p>
                        <p className="text-[11px] text-gray-600">
                          Gross:{' '}
                          <span className="font-semibold">{formatINR(entry.grossSalary)}</span>
                        </p>
                      </div>

                      <p className="text-[11px] text-gray-500">
                        Basic {formatINR(entry.basic)} · HRA {formatINR(entry.hra)} · Allowances{' '}
                        {formatINR(entry.allowances)} · Deductions -{formatINR(entry.deductions)}
                      </p>

                      {entry.note && (
                        <p className="text-[11px] text-gray-700 mt-2 pt-2 border-t border-gray-200/70">
                          <span className="font-semibold">Note:</span> {entry.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : revisions.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-500">
              No salary revision requests submitted for this employee yet.
            </p>
          ) : (
            <div className="space-y-3">
              {revisions.map((rev) => {
                const statusStyle =
                  rev.status === 'APPROVED'
                    ? 'bg-emerald-50 text-[#0E836C]'
                    : rev.status === 'REJECTED'
                      ? 'bg-red-50 text-red-600'
                      : 'bg-amber-50 text-amber-700';

                return (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-gray-200 bg-white p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${statusStyle}`}
                        >
                          {rev.status}
                        </span>
                        {rev.status === 'APPROVED' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700">
                            {rev.appliedToStructure
                              ? 'Applied to Salary'
                              : `Scheduled (${rev.effectiveDate})`}
                          </span>
                        )}
                        <span className="text-[11px] text-gray-500">
                          Effective: <span className="font-semibold">{rev.effectiveDate}</span>
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-400">
                        {formatDateTime(rev.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <p className="text-gray-800">
                        {formatINR(rev.previousSalary.netSalary)} ➔{' '}
                        <span className="font-bold text-[#0E836C]">
                          {formatINR(rev.proposedSalary.netSalary)}
                        </span>
                      </p>
                      <span
                        className={`font-semibold ${
                          rev.netDelta >= 0 ? 'text-[#0E836C]' : 'text-red-600'
                        }`}
                      >
                        {rev.netDelta >= 0 ? '+' : ''}
                        {formatINR(rev.netDelta)} ({rev.netDelta >= 0 ? '+' : ''}
                        {rev.percentageChange}%)
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-600">
                      <span className="font-semibold text-gray-800">HR Reason:</span> {rev.reason}
                    </p>

                    {rev.reviewerComment && (
                      <p
                        className={`text-[11px] mt-2 rounded-lg px-3 py-2 ${
                          rev.status === 'REJECTED'
                            ? 'bg-red-50 text-red-700 border border-red-100'
                            : 'bg-emerald-50 text-[#0D3830] border border-emerald-100'
                        }`}
                      >
                        <span className="font-semibold">
                          {rev.status === 'REJECTED' ? 'Rejection Reason:' : 'Reviewer Note:'}
                        </span>{' '}
                        {rev.reviewerComment}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4 mt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
