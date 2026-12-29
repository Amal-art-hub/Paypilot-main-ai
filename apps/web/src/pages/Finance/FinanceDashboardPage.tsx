import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import type { SalaryRevisionItem } from '../../components/SalaryRevisionModal';

interface SalaryStructureSummary {
  id: string;
  netSalary: number;
}

// formats numbers as INR without decimal paise
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function FinanceDashboardPage() {
  const [revisions, setRevisions] = useState<SalaryRevisionItem[]>([]);
  const [salaries, setSalaries] = useState<SalaryStructureSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // loads revision requests and salary totals together from payroll-service
  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest<{ revisions: SalaryRevisionItem[] }>('/salary-revisions'),
      apiRequest<{ salaryStructures: SalaryStructureSummary[] }>('/salary-structures'),
    ])
      .then(([revRes, salRes]) => {
        if (!active) return;
        setRevisions(Array.isArray(revRes?.revisions) ? revRes.revisions : []);
        setSalaries(Array.isArray(salRes?.salaryStructures) ? salRes.salaryStructures : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load finance metrics');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const pendingCount = revisions.filter((r) => r.status === 'PENDING').length;
  const approvedCount = revisions.filter((r) => r.status === 'APPROVED').length;
  const totalNetPayroll = salaries.reduce((sum, s) => sum + s.netSalary, 0);

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Finance Overview</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review HR salary revision requests, verify compensation budgets, and govern payroll.
          </p>
        </div>
        <Link
          to="/finance/revisions"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold transition"
        >
          Review Salary Approvals ({loading ? '—' : pendingCount})
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Pending Approvals</p>
          <p className="text-2xl font-bold text-amber-600 mt-2">{loading ? '—' : pendingCount}</p>
          <p className="text-[11px] text-gray-400 mt-1">Awaiting your review</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Approved Revisions</p>
          <p className="text-2xl font-bold text-[#0E836C] mt-2">{loading ? '—' : approvedCount}</p>
          <p className="text-[11px] text-gray-400 mt-1">Approved compensation changes</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Monthly Net Payroll</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : formatINR(totalNetPayroll)}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            Across {salaries.length} assigned employees
          </p>
        </div>
      </div>
    </div>
  );
}
