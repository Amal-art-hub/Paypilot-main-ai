import { useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { loadStoredSession, saveStoredSession } from '../lib/auth';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const session = loadStoredSession();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  const handleSignOut = () => {
    saveStoredSession(null);
    navigate('/login', { replace: true });
  };

  if (session.user.role !== 'COMPANY_ADMIN') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-8 shadow-sm text-center">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Access Restricted</h1>
          <p className="text-sm text-gray-500 mb-6">
            This workspace is only accessible to <strong>COMPANY_ADMIN</strong> accounts.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-sm font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const userInitial = (session.user.name || 'A').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F9FB] font-sans text-gray-900">
      {/* Left Sidebar */}
      <aside className="lg:w-64 bg-[#0D3830] text-white flex flex-col justify-between shrink-0">
        <div className="py-5">
          {/* Brand Logo */}
          <div className="flex items-center gap-3 mb-7 px-5">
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
            <span className="text-lg font-bold tracking-tight">PayPilot AI</span>
          </div>

          {/* WORKSPACE Section */}
          <div className="mb-5">
            <p className="px-5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-2">
              Workspace
            </p>
            <nav className="space-y-0.5 px-2.5">
              <SidebarItem
                label="Dashboard"
                active
                icon={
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
                }
              />
              <SidebarItem
                label="Organization"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                    />
                  </svg>
                }
              />
              <SidebarItem
                label="Users & Roles"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                }
              />
            </nav>
          </div>

          {/* Organization Sub-Group */}
          <div className="mb-5 pt-4 border-t border-white/10">
            <nav className="space-y-0.5 px-2.5">
              <SidebarItem
                label="Departments"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 6h16M4 10h16M4 14h16M4 18h16"
                    />
                  </svg>
                }
              />
              <SidebarItem
                label="Designations"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <rect x="4" y="4" width="16" height="16" rx="2" />
                    <circle cx="12" cy="12" r="2" />
                  </svg>
                }
              />
            </nav>
          </div>

          {/* ADMINISTRATION Section */}
          <div className="pt-4 border-t border-white/10">
            <p className="px-5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-2">
              Administration
            </p>
            <nav className="space-y-0.5 px-2.5">
              <SidebarItem
                label="Audit Logs"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                }
              />
              <SidebarItem
                label="Company Settings"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                }
              />
              <SidebarItem
                label="Notifications"
                icon={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                    />
                  </svg>
                }
              />
            </nav>
          </div>
        </div>

        {/* Bottom Admin Profile Footer */}
        <div className="relative p-4 border-t border-white/10">
          {showProfileMenu && (
            <div className="mb-2.5 rounded-xl bg-[#165347] border border-white/10 p-1.5 shadow-lg">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-sm flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{session.user.name}</p>
                <p className="text-[11px] text-gray-300 truncate">Company Admin</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Account menu"
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="p-1.5 rounded-lg text-gray-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <circle cx="4" cy="10" r="1.5" />
                <circle cx="10" cy="10" r="1.5" />
                <circle cx="16" cy="10" r="1.5" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Right Column: Top Header + Admin Dashboard */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-400">Workspace</span>
            <span className="text-gray-300">/</span>
            <span className="font-semibold text-gray-800">Dashboard</span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="relative hidden sm:block">
              <svg
                className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search anything..."
                className="w-52 bg-[#F8FAFC] border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
              />
            </div>

            <button
              type="button"
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-600 transition cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
            </button>

            <div className="flex items-center gap-2.5 pl-1">
              <div className="w-8 h-8 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-xs flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-semibold text-gray-900">{session.user.name}</p>
                <p className="text-[11px] text-gray-400">Administrator</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs font-medium text-gray-500 hover:text-gray-800 pl-2 border-l border-gray-200 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Overview of your company workspace, roles, and organization setup.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0E836C] px-4 py-2.5 text-xs font-semibold text-white shadow-xs">
                Workspace Active
              </span>
            </div>

            {/* 4 Metric KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-6">
              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0E836C] flex items-center justify-center mb-4">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <p className="text-xs font-medium text-gray-500">Company Status</p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl font-bold text-gray-900">Active</span>
                  <span className="text-[11px] font-semibold text-[#0E836C]">Verified tenant</span>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17 20h5v-2a4 4 0 00-4-4h-1m-4 6H2v-2a4 4 0 014-4h7a4 4 0 014 4v2zm-5-10a4 4 0 100-8 4 4 0 000 8z"
                    />
                  </svg>
                </div>
                <p className="text-xs font-medium text-gray-500">Team Accounts</p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl font-bold text-gray-900">01</span>
                  <span className="text-[11px] font-semibold text-[#0E836C]">Company Admin</span>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <path d="M9 4v16M15 4v16M3 10h18M3 15h18" />
                  </svg>
                </div>
                <p className="text-xs font-medium text-gray-500">Departments</p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl font-bold text-gray-900">00</span>
                  <span className="text-[11px] font-semibold text-[#0E836C]">
                    Not configured yet
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                </div>
                <p className="text-xs font-medium text-gray-500">Security &amp; Auth</p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl font-bold text-gray-900">OTP + JWT</span>
                  <span className="text-[11px] font-semibold text-[#0E836C]">Protected</span>
                </div>
              </div>
            </div>

            {/* Workspace Overview Card */}
            <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs mb-6">
              <h2 className="text-sm font-bold text-gray-900">Workspace Overview</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Verified organization identity and tenant session details
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
                <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-4">
                  <p className="text-[11px] font-semibold text-gray-400 uppercase">Admin Name</p>
                  <p className="text-sm font-semibold text-gray-900 mt-1">{session.user.name}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-4">
                  <p className="text-[11px] font-semibold text-gray-400 uppercase">Work Email</p>
                  <p className="text-sm font-semibold text-gray-900 mt-1">{session.user.email}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-4">
                  <p className="text-[11px] font-semibold text-gray-400 uppercase">Assigned Role</p>
                  <p className="text-sm font-semibold text-[#0E836C] mt-1">{session.user.role}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-4">
                  <p className="text-[11px] font-semibold text-gray-400 uppercase">
                    Company Tenant ID
                  </p>
                  <p className="text-xs font-mono text-gray-700 mt-1 break-all">
                    {session.user.companyId}
                  </p>
                </div>
              </div>
            </div>

            {/* Workspace Administrators Table Card */}
            <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Workspace Access</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Active users currently registered inside your organization tenant.
                </p>
              </div>

              <div className="overflow-x-auto mt-5">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-gray-100 bg-[#F8FAFC] text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    <tr className="hover:bg-gray-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#0E836C] font-semibold text-xs flex items-center justify-center shrink-0">
                            {userInitial}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{session.user.name}</p>
                            <p className="text-[11px] text-gray-400">Primary Administrator</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-gray-700">{session.user.email}</td>
                      <td className="py-3.5 px-4 font-medium text-gray-800">{session.user.role}</td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C]">
                          Active
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function SidebarItem({
  label,
  active = false,
  icon,
}: {
  label: string;
  active?: boolean;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition border-l-[3px] cursor-pointer ${
        active
          ? 'bg-[#165347] text-white border-[#1EA88A] shadow-xs'
          : 'text-gray-300 border-transparent hover:bg-white/10 hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
