import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { saveStoredSession, type AuthSession } from '../lib/auth';
const RESEND_COOLDOWN_SECONDS = 30;

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

interface CompanyRegistrationForm {
  companyName: string;
  industry: string;
  companySize: string;
  companyEmail: string;
  businessPhone: string;
  adminFullName: string;
  password: string;
  agreeToTerms: boolean;
}

export default function RegisterCompany() {
  const [formData, setFormData] = useState<CompanyRegistrationForm>({
    companyName: '',
    industry: '',
    companySize: '',
    companyEmail: '',
    businessPhone: '',
    adminFullName: '',
    password: '',
    agreeToTerms: false,
  });

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState<AuthSession | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (!pendingEmail) return undefined;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [pendingEmail]);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{
        message: string;
        email: string;
        expiresInSeconds?: number;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          companyName: formData.companyName,
          industry: formData.industry,
          companySize: formData.companySize,
          businessPhone: formData.businessPhone,
          adminName: formData.adminFullName,
          email: formData.companyEmail,
          password: formData.password,
        }),
      });
      setPendingEmail(res.email);
      setOtp('');
      setSecondsLeft(res.expiresInSeconds ?? 600);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingEmail || secondsLeft <= 0) return;
    setError(null);
    setSubmitting(true);

    try {
      const session = await apiRequest<AuthSession>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: pendingEmail, otp }),
      });
      saveStoredSession(session);
      setRegistered(session);
      setPendingEmail(null);
      setOtp('');
      setInfo(null);
      setSecondsLeft(0);
      setResendCooldown(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingEmail) return;
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ message: string; expiresInSeconds?: number }>(
        '/auth/resend-otp',
        {
          method: 'POST',
          body: JSON.stringify({ email: pendingEmail }),
        },
      );
      setOtp('');
      setSecondsLeft(res.expiresInSeconds ?? 600);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend OTP');
    } finally {
      setSubmitting(false);
    }
  };

  if (registered) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-lg rounded-2xl bg-white border border-gray-200 p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0E836C] mb-4">
            Verified &amp; Saved in MongoDB (paypilot_identity)
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Company Registered Successfully!
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            Your email is verified and your Company Admin JWT session is ready.
          </p>
          <div className="space-y-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-700 mb-6">
            <p>
              <strong>Admin Name:</strong> {registered.user.name}
            </p>
            <p>
              <strong>Email:</strong> {registered.user.email}
            </p>
            <p>
              <strong>Role:</strong> {registered.user.role}
            </p>
            <p>
              <strong>Company ID:</strong> {registered.user.companyId}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              saveStoredSession(null);
              setRegistered(null);
              setPendingEmail(null);
              setOtp('');
              setInfo(null);
              setError(null);
              setSecondsLeft(0);
              setResendCooldown(0);
            }}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-sm font-semibold cursor-pointer"
          >
            Register Another Company
          </button>
        </div>
      </div>
    );
  }

  if (pendingEmail) {
    const isExpired = secondsLeft <= 0;

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0E836C]">
              Step 2 of 2 · Email Verification
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                isExpired ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'
              }`}
            >
              {isExpired ? 'OTP Expired' : `Expires in ${formatCountdown(secondsLeft)}`}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Verify your email</h1>
          <p className="text-sm text-gray-500 mb-6">
            Enter the 6-digit OTP sent to <strong className="text-gray-800">{pendingEmail}</strong>.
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
              Your OTP has expired. Please click <strong>Resend OTP</strong> to get a new code.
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

          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label htmlFor="otp" className="block text-xs font-semibold text-gray-700 mb-1.5">
                6-Digit OTP Code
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

            <button
              type="submit"
              disabled={submitting || isExpired || otp.length !== 6}
              className="w-full py-3 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              {submitting
                ? 'Verifying...'
                : isExpired
                  ? 'OTP Expired'
                  : 'Verify & Complete Registration'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-gray-500">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={submitting || resendCooldown > 0}
              className="font-semibold text-[#0E836C] hover:text-[#0B6B58] disabled:opacity-60 cursor-pointer"
            >
              {resendCooldown > 0 ? `Resend OTP (${resendCooldown}s)` : 'Resend OTP'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingEmail(null);
                setOtp('');
                setInfo(null);
                setError(null);
                setSecondsLeft(0);
                setResendCooldown(0);
              }}
              className="text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              Back to registration
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row font-sans bg-white">
      {/* Left Sidebar */}
      <aside className="relative lg:w-[36%] xl:w-[35%] bg-[#0F3D34] text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden">
        {/* Decorative Subtle Background Circles */}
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

        {/* Middle Value Proposition & Feature Cards */}
        <div className="relative z-10 my-12 lg:my-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#4CD4B0] uppercase mb-4">
            INTELLIGENT WORKFORCE MANAGEMENT
          </p>
          <h1 className="text-4xl sm:text-[42px] font-bold leading-[1.15] tracking-tight mb-5">
            Make better
            <br />
            workforce
            <br />
            decisions.
          </h1>
          <p className="text-sm sm:text-[15px] text-gray-300 leading-relaxed max-w-sm mb-10">
            Bring payroll intelligence, workforce analytics and AI-powered risk detection into one
            platform.
          </p>

          {/* Feature Cards */}
          <div className="space-y-4 max-w-md">
            {/* Card 1 */}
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
                <h3 className="text-sm font-semibold text-white">AI-powered payroll insights</h3>
                <p className="text-xs text-gray-300 mt-0.5">
                  Identify anomalies before payroll processing.
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="flex items-start gap-4 p-4 rounded-xl bg-white/[0.07] border border-white/[0.08] backdrop-blur-sm">
              <div className="w-8 h-8 rounded-full bg-[#1EA88A]/25 text-[#4CD4B0] flex items-center justify-center shrink-0 mt-0.5">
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
              <div>
                <h3 className="text-sm font-semibold text-white">Workforce intelligence</h3>
                <p className="text-xs text-gray-300 mt-0.5">
                  Understand employee performance trends.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Copyright */}
        <div className="relative z-10 text-xs text-gray-400">
          © 2026 PayPilot AI. All rights reserved.
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-20 xl:px-28">
        <div className="w-full max-w-2xl mx-auto">
          {/* Top Sign-in Prompt */}
          <div className="text-xs sm:text-sm text-gray-500 mb-6">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#0E836C] hover:text-[#0B6B58] ml-2 transition-colors"
            >
              Sign in
            </Link>
          </div>

          {/* Page Title */}
          <h2 className="text-2xl sm:text-[28px] font-bold text-gray-900 tracking-tight">
            Register your company
          </h2>
          <p className="text-sm text-gray-500 mt-1.5 mb-8">
            Create your organization account to get started with PayPilot AI.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Company Information */}
            <div>
              <h3 className="text-xs font-semibold text-gray-800 pb-2.5 border-b border-gray-100 mb-5">
                Company Information
              </h3>

              <div className="space-y-5">
                {/* Company Name */}
                <div>
                  <label
                    htmlFor="companyName"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Company Name <span className="text-gray-500">*</span>
                  </label>
                  <input
                    id="companyName"
                    name="companyName"
                    type="text"
                    required
                    value={formData.companyName}
                    onChange={handleChange}
                    placeholder="Enter your registered company name"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>

                {/* Industry & Company Size Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Industry */}
                  <div>
                    <label
                      htmlFor="industry"
                      className="block text-xs font-semibold text-gray-700 mb-1.5"
                    >
                      Industry <span className="text-gray-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="industry"
                        name="industry"
                        required
                        value={formData.industry}
                        onChange={handleChange}
                        className={`w-full appearance-none px-3.5 py-2.5 pr-10 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition ${
                          formData.industry === '' ? 'text-gray-400' : 'text-gray-900'
                        }`}
                      >
                        <option value="" disabled>
                          Select industry
                        </option>
                        <option value="technology">Information Technology</option>
                        <option value="finance">Finance & Banking</option>
                        <option value="healthcare">Healthcare</option>
                        <option value="retail">Retail & E-Commerce</option>
                        <option value="manufacturing">Manufacturing</option>
                        <option value="education">Education</option>
                        <option value="other">Other</option>
                      </select>
                      <svg
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>

                  {/* Company Size */}
                  <div>
                    <label
                      htmlFor="companySize"
                      className="block text-xs font-semibold text-gray-700 mb-1.5"
                    >
                      Company Size <span className="text-gray-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="companySize"
                        name="companySize"
                        required
                        value={formData.companySize}
                        onChange={handleChange}
                        className={`w-full appearance-none px-3.5 py-2.5 pr-10 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition ${
                          formData.companySize === '' ? 'text-gray-400' : 'text-gray-900'
                        }`}
                      >
                        <option value="" disabled>
                          Select employee range
                        </option>
                        <option value="1-10">1 – 10 employees</option>
                        <option value="11-50">11 – 50 employees</option>
                        <option value="51-200">51 – 200 employees</option>
                        <option value="201-500">201 – 500 employees</option>
                        <option value="500+">500+ employees</option>
                      </select>
                      <svg
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Company Email */}
                <div>
                  <label
                    htmlFor="companyEmail"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Company Email <span className="text-gray-500">*</span>
                  </label>
                  <input
                    id="companyEmail"
                    name="companyEmail"
                    type="email"
                    required
                    value={formData.companyEmail}
                    onChange={handleChange}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>

                {/* Business Phone Number */}
                <div>
                  <label
                    htmlFor="businessPhone"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Business Phone Number <span className="text-gray-500">*</span>
                  </label>
                  <input
                    id="businessPhone"
                    name="businessPhone"
                    type="tel"
                    required
                    value={formData.businessPhone}
                    onChange={handleChange}
                    placeholder="+91 Enter phone number"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Primary Administrator */}
            <div className="pt-1">
              <h3 className="text-xs font-semibold text-gray-800 pb-2.5 border-b border-gray-100 mb-5">
                Primary Administrator
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Administrator Full Name */}
                <div>
                  <label
                    htmlFor="adminFullName"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Administrator Full Name <span className="text-gray-500">*</span>
                  </label>
                  <input
                    id="adminFullName"
                    name="adminFullName"
                    type="text"
                    required
                    value={formData.adminFullName}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    Password <span className="text-gray-500">*</span>
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Create a strong password"
                    className="w-full px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C] transition"
                  />
                </div>
              </div>
            </div>

            {/* Terms Checkbox */}
            <div className="flex items-center gap-2.5 pt-1">
              <input
                id="agreeToTerms"
                name="agreeToTerms"
                type="checkbox"
                required
                checked={formData.agreeToTerms}
                onChange={handleChange}
                className="w-4 h-4 rounded border-gray-300 text-[#0E836C] focus:ring-[#0E836C]"
              />
              <label htmlFor="agreeToTerms" className="text-xs text-gray-500 select-none">
                I agree to the{' '}
                <a href="/terms" className="text-gray-700 hover:underline">
                  Terms of Service
                </a>{' '}
                and{' '}
                <a href="/privacy" className="text-gray-700 hover:underline">
                  Privacy Policy
                </a>
                .
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#0E836C] hover:bg-[#0B6B58] active:bg-[#095848] disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{submitting ? 'Creating workspace...' : 'Create Company Account'}</span>
              <span aria-hidden="true">→</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
