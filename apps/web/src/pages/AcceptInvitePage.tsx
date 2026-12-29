import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { saveStoredSession, type AuthSession } from '../lib/auth';
import { PasswordInput } from '../components/PasswordInput';

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activated, setActivated] = useState<AuthSession | null>(null);

  // POST /auth/accept-invite -> verifies invite otp and sets user's password
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const session = await apiRequest<AuthSession>('/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify({ email, otp, password }),
      });
      saveStoredSession(session);
      setActivated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate account');
    } finally {
      setSubmitting(false);
    }
  };

  if (activated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0E836C] mb-4">
            Invitation Accepted · Account Active
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Welcome, {activated.user.name}!</h1>
          <p className="text-sm text-gray-500 mb-6">
            Your PayPilot AI account is now active. You can sign in anytime using your new password.
          </p>
          <div className="space-y-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-700 mb-6">
            <p>
              <strong>Email:</strong> {activated.user.email}
            </p>
            <p>
              <strong>Role:</strong> {activated.user.role}
            </p>
            <p>
              <strong>Company ID:</strong> {activated.user.companyId}
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center py-2.5 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-sm font-semibold transition-colors"
          >
            Go to Sign In →
          </Link>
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

        <div className="relative z-10 my-12 lg:my-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#4CD4B0] uppercase mb-4">
            TEAM INVITATION
          </p>
          <h1 className="text-4xl sm:text-[42px] font-bold leading-[1.15] tracking-tight mb-5">
            Activate your
            <br />
            team
            <br />
            workspace.
          </h1>
          <p className="text-sm sm:text-[15px] text-gray-300 leading-relaxed max-w-sm">
            Verify your 6-digit invite code and create your personal password to join your
            organization on PayPilot AI.
          </p>
        </div>

        <div className="relative z-10 text-xs text-gray-400">
          © 2026 PayPilot AI. All rights reserved.
        </div>
      </aside>

      {/* Right Container */}
      <main className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-20 xl:px-28">
        <div className="w-full max-w-md mx-auto">
          <div className="text-xs sm:text-sm text-gray-500 mb-6">
            Already activated?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#0E836C] hover:text-[#0B6B58] ml-2 transition-colors"
            >
              Sign in
            </Link>
          </div>

          <h2 className="text-2xl sm:text-[28px] font-bold text-gray-900 tracking-tight">
            Accept your invitation
          </h2>
          <p className="text-sm text-gray-500 mt-1.5 mb-8">
            Enter your work email, 6-digit invite code, and choose a strong password.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-gray-700 mb-1.5">
                Work Email <span className="text-gray-500">*</span>
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@company.com"
                className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
              />
            </div>

            <div>
              <label htmlFor="otp" className="block text-xs font-semibold text-gray-700 mb-1.5">
                6-Digit Invite Code <span className="text-gray-500">*</span>
              </label>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 text-center text-lg tracking-[0.35em] font-semibold text-gray-900 placeholder-gray-300 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Create Password (8+ chars) <span className="text-gray-500">*</span>
              </label>
              <PasswordInput
                id="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create your password"
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Confirm Password <span className="text-gray-500">*</span>
              </label>
              <PasswordInput
                id="confirmPassword"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || otp.length !== 6}
              className="w-full py-3 px-4 bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Activating account...' : 'Activate Account →'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
