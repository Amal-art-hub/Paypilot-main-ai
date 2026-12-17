import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { loadStoredSession, logoutSession } from '../lib/auth';

export interface DashboardNavItem {
  label: string;
  to: string;
  end?: boolean;
  icon: ReactNode;
}

interface DashboardLayoutProps {
  portalName: string;
  roleLabel: string;
  navItems: DashboardNavItem[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function DashboardLayout({ portalName, roleLabel, navItems }: DashboardLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const session = loadStoredSession();
  const userName = session?.user.name || roleLabel;
  const initials = getInitials(userName);

  const activeItem = navItems.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );
  const pageTitle = activeItem?.label ?? portalName;

  const handleSignOut = async () => {
    await logoutSession();
    navigate('/login', { replace: true });
  };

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
            <div>
              <span className="block text-base font-bold tracking-tight leading-tight">
                PayPilot AI
              </span>
              <span className="block text-[11px] text-[#4CD4B0] font-medium">{portalName}</span>
            </div>
          </div>

          {/* Navigation Menu */}
          <div>
            <p className="px-5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-2.5">
              Workspace
            </p>
            <nav className="space-y-1 px-3">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }: { isActive: boolean }) =>
                    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition border-l-[3px] ${
                      isActive
                        ? 'bg-[#165347] text-white border-[#1EA88A] shadow-xs'
                        : 'text-gray-300 border-transparent hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        {/* Bottom User Profile & Sign Out */}
        <div className="relative p-4 border-t border-white/10">
          {showProfileMenu && (
            <div className="mb-2.5 rounded-xl bg-[#165347] border border-white/10 p-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => void handleSignOut()}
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
                <p className="text-xs font-semibold text-white truncate">{userName}</p>
                <p className="text-[11px] text-gray-300 truncate">{roleLabel}</p>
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

      {/* Right Column: Topbar + <Outlet /> + Footer */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top White Header */}
        <header className="h-16 bg-white border-b border-gray-200 px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>{portalName}</span>
            <span>/</span>
            <h2 className="text-sm font-semibold text-gray-800">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-xs font-semibold text-gray-900">{userName}</p>
              <p className="text-[11px] text-gray-400">{roleLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>

        {/* Footer */}
        <footer className="px-6 lg:px-8 py-4 border-t border-gray-200/70 flex items-center justify-between text-[11px] text-gray-400">
          <span>© 2026 PayPilot AI. All rights reserved.</span>
          <span>Version 1.0.0</span>
        </footer>
      </div>
    </div>
  );
}
