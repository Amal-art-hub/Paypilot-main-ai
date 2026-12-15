import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';

const RESEND_COOLDOWN_SECONDS = 30;

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (step !== 'reset') return undefined;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [step]);

  const handleRequestOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ message: string; expiresInSeconds?: number }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        },
      );
      setStep('reset');
      setOtp('');
      setSecondsLeft(res.expiresInSeconds ?? 600);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (secondsLeft <= 0) return;

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, otp, newPassword }),
      });
      setInfo(res.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-8 shadow-sm text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0E836C] mb-4">
            Password Updated
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Password Reset Successful!</h1>
          <p className="text-sm text-gray-500 mb-6">
            {info || 'Your password has been updated. Sign in with your new password.'}
          </p>
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center py-2.5 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-sm font-semibold transition-colors"
          >
            Back to Sign In →
          </Link>
        </div>
      </div>
    );
  }

  const isExpired = secondsLeft <= 0;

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
            ACCOUNT RECOVERY
          </p>
          <h1 className="text-4xl sm:text-[42px] font-bold leading-[1.15] tracking-tight mb-5">
            Reset your
            <br />
            password
            <br />
            securely.
          </h1>
          <p className="text-sm sm:text-[15px] text-gray-300 leading-relaxed max-w-sm">
            We use a time-limited 6-digit OTP verification code to protect your organization
            account.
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
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#0E836C] hover:text-[#0B6B58] ml-2 transition-colors"
            >
              Back to Sign in
            </Link>
          </div>

          {step === 'request' ? (
            <>
              <h2 className="text-2xl sm:text-[28px] font-bold text-gray-900 tracking-tight">
                Forgot your password?
              </h2>
              <p className="text-sm text-gray-500 mt-1.5 mb-8">
                Enter your registered work email and we will send you a 6-digit reset OTP.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleRequestOtp} className="space-y-5">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Work Email <span className="text-gray-500">*</span>
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  {submitting ? 'Sending OTP...' : 'Send Reset OTP →'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0E836C]">
                  Step 2 of 2 · Verify OTP
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isExpired ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {isExpired ? 'OTP Expired' : `Expires in ${formatCountdown(secondsLeft)}`}
                </span>
              </div>

              <h2 className="text-2xl font-bold text-gray-900 mb-2">Set new password</h2>
              <p className="text-sm text-gray-500 mb-6">
                Enter the 6-digit OTP sent to <strong className="text-gray-800">{email}</strong>.
              </p>

              {info && !isExpired && (
                <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-[#0E836C]">
                  {info}
                </div>
              )}

              {isExpired && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                >
                  Your reset OTP has expired. Click <strong>Resend OTP</strong> below.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label htmlFor="otp" className="block text-xs font-semibold text-gray-700 mb-1.5">
                    6-Digit Reset OTP
                  </label>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    disabled={isExpired}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 text-center text-lg tracking-[0.35em] font-semibold text-gray-900 placeholder-gray-300 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] disabled:bg-gray-50 disabled:text-gray-400 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="newPassword"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    New Password (8+ chars)
                  </label>
                  <input
                    id="newPassword"
                    type="password"
                    required
                    minLength={8}
                    disabled={isExpired}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirmPassword"
                    type="password"
                    required
                    minLength={8}
                    disabled={isExpired}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || isExpired || otp.length !== 6}
                  className="w-full py-3 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  {submitting ? 'Updating...' : isExpired ? 'OTP Expired' : 'Reset Password'}
                </button>
              </form>

              <div className="mt-5 flex items-center justify-between text-xs text-gray-500">
                <button
                  type="button"
                  onClick={() => void handleRequestOtp()}
                  disabled={submitting || resendCooldown > 0}
                  className="font-semibold text-[#0E836C] hover:text-[#0B6B58] disabled:opacity-60 cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend OTP (${resendCooldown}s)` : 'Resend OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('request');
                    setOtp('');
                    setError(null);
                    setInfo(null);
                  }}
                  className="text-gray-500 hover:text-gray-700 cursor-pointer"
                >
                  Change email
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
