import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { loadStoredSession, logoutSession } from '../lib/auth';

interface EmployeeSummary {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  createdAt?: string;
}

interface ManagedUser {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: 'COMPANY_ADMIN' | 'HR_MANAGER' | 'FINANCE_MANAGER' | 'EMPLOYEE';
  isVerified: boolean;
}

const BAR_SHADES = ['bg-[#0E836C]', 'bg-[#3B9B87]', 'bg-[#63B4A3]', 'bg-[#89C9BB]', 'bg-[#A8D8CE]'];

// picks up to two initials for the avatar badge
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

// returns greeting text based on local hour
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'HR_MANAGER' | 'FINANCE_MANAGER' | 'EMPLOYEE'>(
    'HR_MANAGER',
  );
  const [inviteBanner, setInviteBanner] = useState<string | null>(null);
  const [addUserError, setAddUserError] = useState<string | null>(null);
  const [addingUser, setAddingUser] = useState(false);

  const session = loadStoredSession();
  const isCompanyAdmin = session?.user.role === 'COMPANY_ADMIN';

  // loads employees (workforce-service) and invited users (identity-service)
  useEffect(() => {
    if (!isCompanyAdmin) return undefined;

    let active = true;
    apiRequest<{ employees: EmployeeSummary[] }>('/employees')
      .then((res) => {
        if (active && Array.isArray(res.employees)) {
          setEmployees(res.employees);
        }
      })
      .catch(() => {
        // Keep dashboard visible if workforce-service is offline
      });

    apiRequest<{ users: ManagedUser[] }>('/auth/users')
      .then((res) => {
        if (active && Array.isArray(res.users)) {
          setUsers(res.users);
        }
      })
      .catch(() => {
        // Keep dashboard visible if identity-service is offline
      });

    return () => {
      active = false;
    };
  }, [isCompanyAdmin]);

  // groups employees by department name for the headcount chart
  const departmentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const emp of employees) {
      const dept = emp.department?.trim() || 'General';
      counts.set(dept, (counts.get(dept) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [employees]);

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // POST /auth/logout -> clears tokens and sends back to login
  const handleSignOut = async () => {
    await logoutSession();
    navigate('/login', { replace: true });
  };

  // POST /auth/users -> creates an invited account and queues the invite email
  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setAddUserError(null);
    setInviteBanner(null);
    setAddingUser(true);

    try {
      const res = await apiRequest<{ user: ManagedUser }>('/auth/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          role: newUserRole,
        }),
      });
      setUsers((prev) => [res.user, ...prev]);
      setInviteBanner(
        `Invitation sent to ${res.user.email} (${res.user.role}). Check your terminal for the 6-digit invite code.`,
      );
      setNewUserName('');
      setNewUserEmail('');
      setNewUserRole('HR_MANAGER');
      setIsAddUserOpen(false);
    } catch (err) {
      setAddUserError(err instanceof Error ? err.message : 'Failed to send invitation');
    } finally {
      setAddingUser(false);
    }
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

  const initials = getInitials(session.user.name || 'Admin');
  const firstName = (session.user.name || 'Admin').trim().split(/\s+/)[0];
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: '2-digit',
    year: 'numeric',
  });
  const maxDeptCount = Math.max(1, ...departmentCounts.map((d) => d.count));
  const activeUsersCount = Math.max(1, users.filter((u) => u.isVerified).length);
  const pendingInvitesCount = users.filter((u) => !u.isVerified).length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F9FB] font-sans text-gray-900">
      {/* Left Sidebar */}
      <aside className="lg:w-64 bg-[#0D3830] text-white flex flex-col justify-between shrink-0">
        <div className="py-5">
          {/* Brand Logo */}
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
            <span className="text-lg font-bold tracking-tight">PayPilot AI</span>
          </div>

          {/* MAIN MENU Section */}
          <div className="mb-7">
            <p className="px-5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-2.5">
              Main Menu
            </p>
            <nav className="space-y-1 px-3">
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
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18m-6-9l6-6 6 6" />
                  </svg>
                }
              />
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
                    <rect x="4" y="4" width="16" height="16" rx="2" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 9h8M8 13h6" />
                  </svg>
                }
              />
            </nav>
          </div>

          {/* SYSTEM Section */}
          <div>
            <p className="px-5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-2.5">
              System
            </p>
            <nav className="space-y-1 px-3">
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
              <div className="w-9 h-9 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{session.user.name}</p>
                <p className="text-[11px] text-gray-300 truncate">Company Admin</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Account options"
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="p-1.5 rounded-lg text-gray-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Right Column: Top Header + Content + Footer */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top White Header Bar */}
        <header className="h-16 bg-white border-b border-gray-200 px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <h2 className="text-sm font-semibold text-gray-800">Dashboard</h2>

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

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowHeaderMenu((prev) => !prev)}
                className="flex items-center gap-2.5 pl-1 py-1 rounded-lg hover:bg-gray-50 transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-[#D8F3EC] text-[#0D3830] font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <p className="text-xs font-semibold text-gray-900">{session.user.name}</p>
                  <p className="text-[11px] text-gray-400">Administrator</p>
                </div>
                <svg
                  className="w-3.5 h-3.5 text-gray-400 hidden md:block"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showHeaderMenu && (
                <div className="absolute right-0 mt-2 w-40 rounded-xl bg-white border border-gray-200 shadow-lg py-1.5 z-30">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {/* Greeting Row */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {getGreeting()}, {firstName}!
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                  Here&apos;s what&apos;s happening across your organization today.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 self-start rounded-lg bg-white border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-600 shadow-xs">
                <svg
                  className="w-4 h-4 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                <span>{todayFormatted}</span>
              </div>
            </div>

            {inviteBanner && (
              <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#0E836C]">
                <span>{inviteBanner}</span>
                <button
                  type="button"
                  onClick={() => setInviteBanner(null)}
                  className="font-semibold hover:underline shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Row 1: 4 Metric KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
              {/* Total Employees */}
              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0E836C] flex items-center justify-center shrink-0">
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
                  </div>
                  <span className="text-xs font-medium text-gray-500">Total Employees</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">{employees.length}</p>
                <p className="text-[11px] font-semibold text-[#0E836C] mt-1.5">
                  Active in directory
                </p>
              </div>

              {/* Departments */}
              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <rect x="4" y="4" width="16" height="16" rx="2" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 9h8M8 13h8M8 17h4" />
                    </svg>
                  </div>
                  <span className="text-xs font-medium text-gray-500">Departments</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">
                  {String(departmentCounts.length).padStart(2, '0')}
                </p>
                <p className="text-[11px] text-gray-500 mt-1.5">Across the organization</p>
              </div>

              {/* Active Users */}
              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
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
                  </div>
                  <span className="text-xs font-medium text-gray-500">Active Users</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">
                  {String(activeUsersCount).padStart(2, '0')}
                </p>
                <p className="text-[11px] font-semibold text-[#0E836C] mt-1.5">
                  Verified workspace accounts
                </p>
              </div>

              {/* Pending Invitations */}
              <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                    </svg>
                  </div>
                  <span className="text-xs font-medium text-gray-500">Pending Invitations</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">
                  {String(pendingInvitesCount).padStart(2, '0')}
                </p>
                <p className="text-[11px] font-medium text-orange-600 mt-1.5">
                  Awaiting account activation
                </p>
              </div>
            </div>

            {/* Row 2: Department Overview (2 cols) + Quick Actions (1 col) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {/* Department Overview */}
              <div className="lg:col-span-2 rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
                <h3 className="text-sm font-bold text-gray-900">Department Overview</h3>
                <p className="text-xs text-gray-500 mt-0.5">Employee distribution by department</p>

                {departmentCounts.length === 0 ? (
                  <div className="mt-8 py-8 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-gray-200">
                    <p className="text-xs font-semibold text-gray-700">
                      No employee departments yet
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1">
                      Distribution bars will appear automatically as employees are added across
                      departments.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 mt-6">
                    {departmentCounts.slice(0, 5).map((dept, index) => {
                      const pct = Math.max(10, Math.round((dept.count / maxDeptCount) * 100));
                      const barColor = BAR_SHADES[index % BAR_SHADES.length];

                      return (
                        <div key={dept.name} className="flex items-center gap-4">
                          <span className="w-36 text-xs font-medium text-gray-700 truncate">
                            {dept.name}
                          </span>
                          <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor} transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-8 text-right text-xs font-semibold text-gray-700">
                            {dept.count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Quick Actions</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Manage your organization efficiently
                  </p>

                  <div className="grid grid-cols-2 gap-3 mt-5">
                    <button
                      type="button"
                      onClick={() => setIsAddUserOpen(true)}
                      className="rounded-xl border border-gray-200/80 hover:border-[#0E836C]/40 hover:bg-gray-50/50 p-3.5 text-left transition cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full bg-emerald-50 text-[#0E836C] flex items-center justify-center mb-2">
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.5}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                      </div>
                      <p className="text-xs font-semibold text-gray-900">Add User</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">Invite a team member</p>
                    </button>

                    <button
                      type="button"
                      className="rounded-xl border border-gray-200/80 hover:border-[#0E836C]/40 hover:bg-gray-50/50 p-3.5 text-left transition cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2">
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 9h8M8 13h5" />
                        </svg>
                      </div>
                      <p className="text-xs font-semibold text-gray-900">Add Department</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">Create a department</p>
                    </button>

                    <button
                      type="button"
                      className="rounded-xl border border-gray-200/80 hover:border-[#0E836C]/40 hover:bg-gray-50/50 p-3.5 text-left transition cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
                        <svg
                          className="w-3.5 h-3.5"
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
                      </div>
                      <p className="text-xs font-semibold text-gray-900">Manage Roles</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">Assign permissions</p>
                    </button>

                    <button
                      type="button"
                      className="rounded-xl border border-gray-200/80 hover:border-[#0E836C]/40 hover:bg-gray-50/50 p-3.5 text-left transition cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center mb-2">
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 9h8M8 13h6" />
                        </svg>
                      </div>
                      <p className="text-xs font-semibold text-gray-900">View Audit Logs</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">Track system activity</p>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="mt-5 text-left text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58] cursor-pointer"
                >
                  View all management options →
                </button>
              </div>
            </div>

            {/* Row 3: Recent Activity (2 cols) + Organization Overview (1 col) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Activity */}
              <div className="lg:col-span-2 rounded-2xl bg-white border border-gray-100 p-6 shadow-xs">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-sm font-bold text-gray-900">Recent Activity</h3>
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58] cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                <div className="divide-y divide-gray-100">
                  {users
                    .filter((u) => u.id !== session.user.id)
                    .slice(0, 2)
                    .map((u) => (
                      <div key={u.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                              u.isVerified
                                ? 'bg-emerald-50 text-[#0E836C]'
                                : 'bg-amber-50 text-amber-600'
                            }`}
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2.5}
                            >
                              {u.isVerified ? (
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M5 13l4 4L19 7"
                                />
                              ) : (
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M12 4v16m8-8H4"
                                />
                              )}
                            </svg>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-gray-900">
                              {u.isVerified ? 'Team account active' : 'User invitation sent'}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {u.isVerified
                                ? `${u.name} activated ${u.role} access.`
                                : `Invitation sent to ${u.name} (${u.email}) as ${u.role}.`}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {u.isVerified ? u.role : 'Pending'}
                        </span>
                      </div>
                    ))}

                  {employees.slice(0, 2).map((emp) => (
                    <div key={emp.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#0E836C] flex items-center justify-center shrink-0">
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2.5}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-900">New employee added</p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {emp.name} was added to {emp.department} ({emp.designation}).
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-gray-400 shrink-0">Directory</span>
                    </div>
                  ))}

                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.5}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-900">
                          Admin workspace active
                        </p>
                        <p className="text-[11px] text-gray-500 truncate">
                          {session.user.name} signed in as {session.user.role}.
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-gray-400 shrink-0">Active now</span>
                  </div>

                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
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
                            d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                          />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-900">
                          Tenant isolation verified
                        </p>
                        <p className="text-[11px] text-gray-500 truncate">
                          Workspace scoped to Company ID {session.user.companyId}.
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-gray-400 shrink-0">JWT Protected</span>
                  </div>
                </div>
              </div>

              {/* Organization Overview */}
              <div className="rounded-2xl bg-white border border-gray-100 p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Organization Overview</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Current organization status</p>

                  <div className="space-y-3 mt-5">
                    <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#0E836C] mt-1.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-900">Organization Status</p>
                          <p className="text-[11px] text-gray-500 truncate">
                            Your company account is active
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C] shrink-0">
                        Active
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] border border-gray-100 p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#0E836C] mt-1.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-900">Account Security</p>
                          <p className="text-[11px] text-gray-500 truncate">
                            Authentication services operational
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C] shrink-0">
                        Secure
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="mt-5 text-left text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58] cursor-pointer"
                >
                  Manage company settings →
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Bottom Footer */}
        <footer className="px-6 lg:px-8 py-4 border-t border-gray-200/70 flex items-center justify-between text-[11px] text-gray-400">
          <span>© 2026 PayPilot AI. All rights reserved.</span>
          <span>Version 1.0.0</span>
        </footer>
      </div>

      {/* Invite Team Member Modal */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900 mb-1">Invite Team Member</h2>
            <p className="text-xs text-gray-500 mb-5">
              Send a 6-digit activation invite to an HR Manager, Finance Manager, or Employee.
            </p>

            {addUserError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {addUserError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g. Priya Menon"
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="priya@company.com"
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Role *</label>
                <select
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(e.target.value as 'HR_MANAGER' | 'FINANCE_MANAGER' | 'EMPLOYEE')
                  }
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                >
                  <option value="HR_MANAGER">HR Manager</option>
                  <option value="FINANCE_MANAGER">Finance Manager</option>
                  <option value="EMPLOYEE">Employee</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddUserOpen(false);
                    setAddUserError(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingUser}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {addingUser ? 'Sending...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
