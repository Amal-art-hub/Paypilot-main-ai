import type { ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getRoleHomePath, loadStoredSession, logoutSession, type AuthUser } from '../lib/auth';

interface ProtectedRouteProps {
  allowedRoles?: AuthUser['role'][];
  children: ReactNode;
}

// ui-side route guard (real auth and rbac are enforced on the backend)
export default function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const navigate = useNavigate();
  const session = loadStoredSession();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    // calls POST /auth/logout and clears local storage
    const handleSignOut = async () => {
      await logoutSession();
      navigate('/login', { replace: true });
    };

    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-8 shadow-sm text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 mb-4">
            403 · Access Restricted
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Role Permission Required</h1>
          <p className="text-sm text-gray-500 mb-6">
            You are signed in as <strong>{session.user.role}</strong>. This route requires{' '}
            <strong>{allowedRoles.join(', ')}</strong>.
          </p>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => navigate(getRoleHomePath(session.user.role), { replace: true })}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Go to My Workspace →
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full py-2.5 px-4 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-semibold cursor-pointer transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
