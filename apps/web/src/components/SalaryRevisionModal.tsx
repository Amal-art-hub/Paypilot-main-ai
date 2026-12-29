import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';

export interface SalarySnapshot {
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  grossSalary: number;
  netSalary: number;
}

export interface SalaryRevisionItem {
  id: string;
  companyId: string;
  employeeId: string;
  previousSalary: SalarySnapshot;
  proposedSalary: SalarySnapshot;
  netDelta: number;
  percentageChange: number;
  reason: string;
  effectiveDate: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  appliedToStructure: boolean;
  requestedBy: string;
  reviewedBy?: string;
  reviewerComment?: string;
  createdAt: string;
}

interface SalaryRevisionModalProps {
  employee: { id: string; name: string; employeeCode: string; designation: string };
  currentSalary: {
    basic: number;
    hra: number;
    allowances: number;
    deductions: number;
    grossSalary: number;
    netSalary: number;
  };
  onClose: () => void;
  onCreated: (revision: SalaryRevisionItem) => void;
}

// formats currency values as rounded INR
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function SalaryRevisionModal({
  employee,
  currentSalary,
  onClose,
  onCreated,
}: SalaryRevisionModalProps) {
  const [basic, setBasic] = useState(String(currentSalary.basic));
  const [hra, setHra] = useState(String(currentSalary.hra));
  const [allowances, setAllowances] = useState(String(currentSalary.allowances));
  const [deductions, setDeductions] = useState(String(currentSalary.deductions));
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // live preview numbers comparing current vs proposed salary
  const numBasic = Number(basic) || 0;
  const numHra = Number(hra) || 0;
  const numAllowances = Number(allowances) || 0;
  const numDeductions = Number(deductions) || 0;

  const proposedGross = numBasic + numHra + numAllowances;
  const proposedNet = proposedGross - numDeductions;
  const netDiff = proposedNet - currentSalary.netSalary;
  const pctChange =
    currentSalary.netSalary > 0 ? ((netDiff / currentSalary.netSalary) * 100).toFixed(1) : '0.0';

  // POST /salary-revisions -> submits a pending request for finance approval
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (numDeductions > proposedGross) {
      setError('Proposed deductions cannot exceed proposed gross salary.');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Please enter a revision reason (at least 3 characters).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ revision: SalaryRevisionItem }>('/salary-revisions', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: employee.id,
          proposedBasic: numBasic,
          proposedHra: numHra,
          proposedAllowances: numAllowances,
          proposedDeductions: numDeductions,
          effectiveDate,
          reason: reason.trim(),
        }),
      });
      onCreated(res.revision);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit salary revision request');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl my-8">
        <h2 className="text-lg font-bold text-gray-900">Request Salary Revision</h2>
        <p className="text-xs text-gray-500 mt-1 mb-4">
          {employee.name} ({employee.employeeCode}) · {employee.designation}
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-4 py-2.5">Component</th>
                  <th className="px-4 py-2.5 text-right">Current Salary</th>
                  <th className="px-4 py-2.5 text-right">Proposed Salary (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-gray-700">Basic Salary *</td>
                  <td className="px-4 py-2.5 text-right text-gray-500">
                    {formatINR(currentSalary.basic)}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      required
                      aria-label="Proposed Basic Salary"
                      value={basic}
                      onChange={(e) => setBasic(e.target.value)}
                      className="w-full text-right px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-gray-700">HRA *</td>
                  <td className="px-4 py-2.5 text-right text-gray-500">
                    {formatINR(currentSalary.hra)}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      required
                      aria-label="Proposed HRA"
                      value={hra}
                      onChange={(e) => setHra(e.target.value)}
                      className="w-full text-right px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-gray-700">Other Allowances *</td>
                  <td className="px-4 py-2.5 text-right text-gray-500">
                    {formatINR(currentSalary.allowances)}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      required
                      aria-label="Proposed Other Allowances"
                      value={allowances}
                      onChange={(e) => setAllowances(e.target.value)}
                      className="w-full text-right px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-gray-700">Deductions *</td>
                  <td className="px-4 py-2.5 text-right text-red-600">
                    -{formatINR(currentSalary.deductions)}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      required
                      aria-label="Proposed Deductions"
                      value={deductions}
                      onChange={(e) => setDeductions(e.target.value)}
                      className="w-full text-right px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Effective Date *
              </label>
              <input
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Revision Reason *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Promoted to Tech Lead"
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
              />
            </div>
          </div>

          {/* Live Previous vs Proposed Comparison Card */}
          <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-3">
              Previous vs Proposed Comparison
            </p>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg bg-white border border-gray-100 p-3">
                <p className="text-gray-400 text-[11px]">Previous Net Salary</p>
                <p className="text-base font-bold text-gray-700 mt-1">
                  {formatINR(currentSalary.netSalary)}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Gross: {formatINR(currentSalary.grossSalary)}
                </p>
              </div>

              <div className="rounded-lg bg-white border border-[#0E836C]/30 p-3">
                <p className="text-[#0E836C] text-[11px] font-medium">Proposed Net Salary</p>
                <p
                  className={`text-base font-bold mt-1 ${proposedNet < 0 ? 'text-red-600' : 'text-[#0E836C]'}`}
                >
                  {formatINR(proposedNet)}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Gross: {formatINR(proposedGross)}
                </p>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-gray-200 flex items-center justify-between text-xs">
              <span className="text-gray-500">Monthly Net Difference</span>
              <span
                className={`font-bold ${
                  netDiff > 0 ? 'text-[#0E836C]' : netDiff < 0 ? 'text-red-600' : 'text-gray-600'
                }`}
              >
                {netDiff >= 0 ? '+' : ''}
                {formatINR(netDiff)} ({netDiff >= 0 ? '+' : ''}
                {pctChange}%)
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Submitting...' : 'Submit Revision Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
