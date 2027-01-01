import { useEffect, useState, type FormEvent } from 'react';
import type { CompanyPlan, CompanyStatus } from '@paypilot/shared';
import { apiRequest } from '../../lib/api';

interface PlatformCompany {
  id: string;
  name: string;
  officialEmail?: string;
  adminName?: string;
  adminEmail?: string;
  industry?: string;
  companySize?: string;
  businessPhone?: string;
  companyWebsite?: string;
  registrationNumber?: string;
  plan: CompanyPlan;
  maxEmployees: number;
  status: CompanyStatus;
  userCount: number;
  subscriptionExpiresAt?: string;
  createdAt: string;
}

const ITEMS_PER_PAGE = 20;

export default function SuperAdminCompaniesPage() {
  const [companies, setCompanies] = useState<PlatformCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CompanyStatus>('ALL');
  const [page, setPage] = useState(1);

  // modal state for direct company onboarding
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const companySize = '11-50';
  const [plan, setPlan] = useState<CompanyPlan>('GROWTH');
  const [subscriptionDays, setSubscriptionDays] = useState(365);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // GET /auth/platform/companies -> loads all registered tenant workspaces
  useEffect(() => {
    let active = true;
    apiRequest<{ companies: PlatformCompany[] }>('/auth/platform/companies')
      .then((res) => {
        if (active && Array.isArray(res.companies)) {
          setCompanies(res.companies);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load companies');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // POST /auth/platform/companies -> creates tenant + company admin + queues temp password email
  const handleOnboard = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setBanner(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ message: string; company: PlatformCompany }>(
        '/auth/platform/companies',
        {
          method: 'POST',
          body: JSON.stringify({
            companyName,
            officialEmail,
            adminName,
            businessPhone,
            registrationNumber,
            companyWebsite,
            industry,
            companySize,
            plan,
            subscriptionDays: Number(subscriptionDays),
          }),
        },
      );
      setCompanies((prev) => [res.company, ...prev]);
      setBanner(res.message);
      setCompanyName('');
      setOfficialEmail('');
      setAdminName('');
      setBusinessPhone('');
      setRegistrationNumber('');
      setCompanyWebsite('');
      setIndustry('');
      setPlan('GROWTH');
      setSubscriptionDays(365);
      setIsModalOpen(false);
      setPage(1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to onboard company');
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = companies.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (!normalizedSearch) return true;
    return (
      c.name.toLowerCase().includes(normalizedSearch) ||
      (c.officialEmail || '').toLowerCase().includes(normalizedSearch) ||
      (c.adminEmail || '').toLowerCase().includes(normalizedSearch) ||
      (c.registrationNumber || '').toLowerCase().includes(normalizedSearch)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Registered Companies</h1>
          <p className="text-sm text-gray-500 mt-1">
            Provision new client organizations and monitor active SaaS subscriptions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setIsModalOpen(true);
          }}
          className="px-4 py-2.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold shadow-xs cursor-pointer transition self-start"
        >
          + Onboard Company
        </button>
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
      <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by company name, official email, or GSTIN..."
          className="w-full sm:max-w-sm bg-[#F8FAFC] border border-gray-200 rounded-lg px-3.5 py-2 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
        />
        <div className="flex items-center gap-1.5">
          {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                statusFilter === st
                  ? 'bg-[#0D3830] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {st === 'ALL' ? 'All' : st === 'ACTIVE' ? 'Active' : 'Suspended'}
            </button>
          ))}
        </div>
      </div>

      {/* Companies Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Company &amp; KYB</th>
                <th className="py-3 px-4">Primary Admin</th>
                <th className="py-3 px-4">Plan &amp; Seats</th>
                <th className="py-3 px-4">Validity</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    Loading registered companies...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    No companies found. Click &ldquo;+ Onboard Company&rdquo; to register one.
                  </td>
                </tr>
              ) : (
                paginated.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-gray-900">{c.name}</p>
                      <p className="text-[11px] text-gray-500">
                        {c.registrationNumber ? `Reg: ${c.registrationNumber}` : 'No reg no.'}
                        {c.companyWebsite ? ` · ${c.companyWebsite}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-gray-800">{c.adminName || '—'}</p>
                      <p className="text-[11px] text-gray-500">
                        {c.officialEmail || c.adminEmail || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-[#0E836C] border border-emerald-200">
                        {c.plan}
                      </span>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {c.userCount} users · max {c.maxEmployees} seats
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {c.subscriptionExpiresAt
                        ? new Date(c.subscriptionExpiresAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Standard'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-[#0E836C]'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {c.status}
                      </span>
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
            {Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)} of {filtered.length} companies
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

      {/* Direct Onboard Company Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-900">Onboard New Company</h2>
            <p className="text-xs text-gray-500 mt-0.5 mb-5">
              Creates a tenant workspace and emails a securely generated temporary password to the
              company&apos;s official email.
            </p>

            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleOnboard} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Systems Pvt Ltd"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Official Company Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={officialEmail}
                    onChange={(e) => setOfficialEmail(e.target.value)}
                    placeholder="admin@acme.com"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Primary Admin Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="e.g. Meera Krishnan"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Business Phone
                  </label>
                  <input
                    type="tel"
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Registration No. / GSTIN
                  </label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="32AAACT1234F1Z5"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Company Website
                  </label>
                  <input
                    type="text"
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                    placeholder="https://acme.com"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Industry</label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="SaaS / IT"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Plan *</label>
                  <select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value as CompanyPlan)}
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
                    value={subscriptionDays}
                    onChange={(e) => setSubscriptionDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {submitting ? 'Onboarding...' : 'Create & Send Onboarding Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
