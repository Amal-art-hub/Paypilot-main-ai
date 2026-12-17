import { Navigate, useNavigate } from 'react-router-dom';
import { loadStoredSession, logoutSession } from '../lib/auth';

interface RoleWorkspacePageProps {
  portalLabel: string;
  title: string;
  subtitle: string;
  responsibilities: string[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function RoleWorkspacePage({
  portalLabel,
  title,
  subtitle,
  responsibilities,
}: RoleWorkspacePageProps) {
  const navigate = useNavigate();
  const session = loadStoredSession();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  const handleSignOut = async () => {
    await logoutSession();
    navigate('/login', { replace: true });
  };

  const initials = getInitials(session.user.name || 'User');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F9FB] font-sans text-gray-900">
      {/* Left Sidebar */}
      <aside className="lg:w-64 bg-[#0D3830] text-white flex flex-col justify-between shrink-0">
        <div className="py-5">
          <div className="flex items-center gap-3 mb-8 px-5">
            <div className="w-9 h-9 rounded-xl bg-[#1EA88A] flex items-center justify-center shadow-sm">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight block leading-none">
                PayPilot AI
              </span>
              <span className="text-[11px] text-[#4CD4B0] font-medium">{portalLabel}</span>
            </div>
          </div>

          <p className="px-5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-2.5">
            Workspace
          </p>
          <nav className="space-y-1 px-3">
            <button
              type="button"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium bg-[#165347] text-white border-l-[3px] border-[#1EA88A] shadow-xs cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
              </svg>
              <span>Dashboard</span>
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{session.user.name}</p>
              <p className="text-[11px] text-gray-300 truncate">{session.user.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-400">{portalLabel}</span>
            <span className="text-gray-300">/</span>
            <span className="font-semibold text-gray-800">Dashboard</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-semibold text-gray-900">{session.user.name}</p>
                <p className="text-[11px] text-gray-400">{session.user.role}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="text-xs font-medium text-gray-500 hover:text-gray-800 pl-3 border-l border-gray-200 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Welcome, {session.user.name}!</h1>
                <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
              </div>
              <span className="inline-flex items-center self-start rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-xs font-semibold text-[#0E836C]">
                {title}
              </span>
            </div>

            {/* 3 Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <p className="text-xs font-medium text-gray-500">Signed-in Account</p>
                <p className="text-sm font-semibold text-gray-900 mt-2 break-all">
                  {session.user.email}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <p className="text-xs font-medium text-gray-500">Assigned Role</p>
                <p className="text-sm font-bold text-[#0E836C] mt-2">{session.user.role}</p>
              </div>

              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <p className="text-xs font-medium text-gray-500">Company Tenant ID</p>
                <p className="text-xs font-mono text-gray-700 mt-2 break-all">
                  {session.user.companyId}
                </p>
              </div>
            </div>

            {/* Authorized Capabilities Card */}
            <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
              <h2 className="text-sm font-bold text-gray-900 mb-1">Authorized Capabilities</h2>
              <p className="text-xs text-gray-500 mb-5">
                Actions permitted for your role inside this company tenant
              </p>

              <ul className="space-y-3">
                {responsibilities.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-gray-700">
                    <span className="w-5 h-5 rounded-full bg-emerald-50 text-[#0E836C] flex items-center justify-center shrink-0 mt-0.5">
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
