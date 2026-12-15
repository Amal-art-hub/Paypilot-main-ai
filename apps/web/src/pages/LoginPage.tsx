import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { saveStoredSession, type AuthSession } from '../lib/auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loggedIn, setLoggedIn] = useState<AuthSession | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const session = await apiRequest<AuthSession>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveStoredSession(session);
      setLoggedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loggedIn) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-lg rounded-2xl bg-white border border-gray-200 p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0E836C] mb-4">
            Authenticated · JWT Saved in localStorage
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Welcome back, {loggedIn.user.name}!
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            You are signed in to your PayPilot AI organization workspace.
          </p>
          <div className="space-y-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-700 mb-6">
            <p>
              <strong>Name:</strong> {loggedIn.user.name}
            </p>
            <p>
              <strong>Email:</strong> {loggedIn.user.email}
            </p>
            <p>
              <strong>Role:</strong> {loggedIn.user.role}
            </p>
            <p>
              <strong>Company ID:</strong> {loggedIn.user.companyId}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              saveStoredSession(null);
              setLoggedIn(null);
              setPassword('');
            }}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row font-sans bg-white">
      {/* Left Sidebar */}
      <aside className="relative lg:w-[36%] xl:w-[35%] bg-[#0F3D34] text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/[0.04]" />
        <div className="pointer-events-none absolute -bottom-32 right-[-20%] w-[28rem] h-[28rem] rounded-full bg-white/[0.04]" />

        {/* Top Brand Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1EA88A] flex items-center justify-center shadow-sm">
            <svg
              className="w-6 h-6 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight">PayPilot AI</span>
        </div>

        {/* Middle Value Proposition */}
        <div className="relative z-10 my-12 lg:my-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#4CD4B0] uppercase mb-4">
            INTELLIGENT WORKFORCE MANAGEMENT
          </p>
          <h1 className="text-4xl sm:text-[42px] font-bold leading-[1.15] tracking-tight mb-5">
            Welcome back
            <br />
            to your
            <br />
            workspace.
          </h1>
          <p className="text-sm sm:text-[15px] text-gray-300 leading-relaxed max-w-sm mb-10">
            Sign in to manage employees, track attendance, run payroll, and review AI-powered audit
            insights.
          </p>

          <div className="space-y-4 max-w-md">
            <div className="flex items-start gap-4 p-4 rounded-xl bg-white/[0.07] border border-white/[0.08] backdrop-blur-sm">
              <div className="w-8 h-8 rounded-full bg-[#1EA88A]/25 text-[#4CD4B0] flex items-center justify-center shrink-0 mt-0.5">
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
              <div>
                <h3 className="text-sm font-semibold text-white">Role-based security</h3>
                <p className="text-xs text-gray-300 mt-0.5">
                  Isolated multi-tenant access for Admin, HR, Finance, and Employees.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-gray-400">
          © 2026 PayPilot AI. All rights reserved.
        </div>
      </aside>

      {/* Right Sign-in Form */}
      <main className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-20 xl:px-28">
        <div className="w-full max-w-md mx-auto">
          <div className="text-xs sm:text-sm text-gray-500 mb-6">
            New to PayPilot AI?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#0E836C] hover:text-[#0B6B58] ml-2 transition-colors"
            >
              Register your company
            </Link>
          </div>

          <h2 className="text-2xl sm:text-[28px] font-bold text-gray-900 tracking-tight">
            Sign in to your account
          </h2>
          <p className="text-sm text-gray-500 mt-1.5 mb-8">
            Enter your verified work email and password to continue.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-gray-700 mb-1.5">
                Work Email <span className="text-gray-500">*</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-semibold text-gray-700">
                  Password <span className="text-gray-500">*</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#0E836C] hover:text-[#0B6B58] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#0E836C] hover:bg-[#0B6B58] active:bg-[#095848] disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              <span aria-hidden="true">→</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
