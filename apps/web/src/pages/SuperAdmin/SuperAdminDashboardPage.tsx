import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';

interface PlatformStats {
  totalCompanies: number;
  activeCompanies: number;
  suspendedCompanies: number;
  totalPlatformUsers: number;
  pendingOnboardingRequests: number;
  planBreakdown: {
    STARTER: number;
    GROWTH: number;
    ENTERPRISE: number;
  };
}

export default function SuperAdminDashboardPage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // GET /auth/platform/stats -> loads live tenant, user, and pending request metrics
  useEffect(() => {
    let active = true;
    apiRequest<PlatformStats>('/auth/platform/stats')
      .then((res) => {
        if (active) setStats(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load platform stats');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalPlanCount = Math.max(
    1,
    (stats?.planBreakdown.STARTER ?? 0) +
      (stats?.planBreakdown.GROWTH ?? 0) +
      (stats?.planBreakdown.ENTERPRISE ?? 0),
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C] border border-emerald-200">
          Platform Control Center
        </span>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">Platform Overview</h1>
        <p className="text-sm text-gray-500 mt-1">
          Monitor registered organizations, active subscriptions, and incoming KYB onboarding
          requests.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* 4 Live Platform KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          to="/super-admin/companies"
          className="rounded-2xl bg-white border border-gray-100 hover:border-[#0E836C]/40 hover:shadow-md p-5 shadow-xs transition group block"
        >
          <p className="text-xs font-medium text-gray-500">Total Companies</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {loading ? '—' : String(stats?.totalCompanies ?? 0).padStart(2, '0')}
          </p>
          <p className="text-[11px] font-semibold text-[#0E836C] group-hover:underline mt-1.5">
            View registered workspaces →
          </p>
        </Link>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Active / Suspended</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {loading ? '—' : `${stats?.activeCompanies ?? 0} / ${stats?.suspendedCompanies ?? 0}`}
          </p>
          <p className="text-[11px] text-gray-500 mt-1.5">Live tenant account status</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Platform Users</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {loading ? '—' : String(stats?.totalPlatformUsers ?? 0).padStart(2, '0')}
          </p>
          <p className="text-[11px] text-gray-500 mt-1.5">Across all client organizations</p>
        </div>

        <Link
          to="/super-admin/requests"
          className="rounded-2xl bg-white border border-gray-100 hover:border-orange-300 hover:shadow-md p-5 shadow-xs transition group block"
        >
          <p className="text-xs font-medium text-gray-500">Pending KYB Requests</p>
          <p className="text-3xl font-bold text-orange-600 mt-2">
            {loading ? '—' : String(stats?.pendingOnboardingRequests ?? 0).padStart(2, '0')}
          </p>
          <p className="text-[11px] font-medium text-orange-600 group-hover:underline mt-1.5">
            Review &amp; approve requests →
          </p>
        </Link>
      </div>

      {/* Subscription Plan Breakdown */}
      <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
        <h2 className="text-sm font-bold text-gray-900">Subscription Plan Breakdown</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Distribution of onboarded organizations across SaaS tiers
        </p>

        <div className="space-y-4 mt-6">
          {(
            [
              {
                label: 'Starter (up to 10)',
                count: stats?.planBreakdown.STARTER ?? 0,
                color: 'bg-[#63B4A3]',
              },
              {
                label: 'Growth (up to 100)',
                count: stats?.planBreakdown.GROWTH ?? 0,
                color: 'bg-[#0E836C]',
              },
              {
                label: 'Enterprise (up to 1,000)',
                count: stats?.planBreakdown.ENTERPRISE ?? 0,
                color: 'bg-[#0D3830]',
              },
            ] as const
          ).map((tier) => {
            const pct = stats?.totalCompanies
              ? Math.max(tier.count > 0 ? 8 : 0, Math.round((tier.count / totalPlanCount) * 100))
              : 0;
            return (
              <div key={tier.label} className="flex items-center gap-4">
                <span className="w-44 text-xs font-medium text-gray-700 shrink-0">
                  {tier.label}
                </span>
                <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${tier.color} transition-all`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-xs font-semibold text-gray-700">
                  {loading ? '—' : tier.count}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
