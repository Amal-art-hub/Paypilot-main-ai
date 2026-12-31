import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { CompanyPlan } from '@paypilot/shared';
import { apiRequest } from '../lib/api';
import { getRoleHomePath, loadStoredSession } from '../lib/auth';

interface OnboardingRequestResponse {
  message: string;
  request: {
    id: string;
    companyName: string;
    officialEmail: string;
    requestedPlan: CompanyPlan;
    status: string;
  };
}

const FEATURES = [
  {
    title: 'Multi-Tenant Org & Hierarchy',
    description:
      'Strict companyId data isolation across every microservice with department, designation, and reporting manager trees.',
  },
  {
    title: 'Employee Lifecycle & Access Control',
    description:
      'Manage onboarding, offboarding, portal invitations, and role-based access for Admin, HR, Finance, and Employees.',
  },
  {
    title: 'Attendance, Overtime & LOP Sync',
    description:
      'Daily check-in/out tracking, late arrivals, overtime approvals, and approved leave syncing directly into monthly LOP.',
  },
  {
    title: 'Salary Structures & Revision Audit',
    description:
      'Structured compensation components with approval workflows, effective-date scheduling, and immutable salary history.',
  },
  {
    title: 'Automated Payroll & Payslips',
    description:
      'Deterministic monthly payroll runs with duplicate prevention, payment reference tracking, and employee self-service payslips.',
  },
  {
    title: 'AI Payroll Audit & Intelligence',
    description:
      'Rule-based anomaly detection paired with evidence-backed explanations, risk classification, and async Redis + BullMQ workers.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Submit KYB Request',
    description:
      'Share your company profile, official work email, registration number (GSTIN / CIN), and preferred plan.',
  },
  {
    step: '02',
    title: 'Verification & Agreement',
    description:
      'Our team verifies company validity externally and confirms the subscription contract and invoice.',
  },
  {
    step: '03',
    title: 'Platform Provisioning',
    description:
      'The Platform Admin approves your request and provisions an isolated multi-tenant workspace with plan limits.',
  },
  {
    step: '04',
    title: 'Official Onboarding Email',
    description:
      'Receive login credentials with a securely generated temporary password to activate and configure your organization.',
  },
];

const PLANS: {
  id: CompanyPlan;
  name: string;
  seats: string;
  tagline: string;
  popular?: boolean;
  highlights: string[];
}[] = [
  {
    id: 'STARTER',
    name: 'Starter',
    seats: 'Up to 10 employees',
    tagline: 'Core HRMS & attendance for lean teams.',
    highlights: [
      'Multi-tenant isolated workspace',
      'Departments, designations & directory',
      'Daily attendance & leave workflows',
      'Role-based access controls',
    ],
  },
  {
    id: 'GROWTH',
    name: 'Growth',
    seats: 'Up to 100 employees',
    tagline: 'Full compensation, approvals & payroll automation.',
    popular: true,
    highlights: [
      'Everything in Starter',
      'Salary revisions & approval audit trail',
      'Overtime & LOP monthly payroll sync',
      'Async email notifications via BullMQ',
    ],
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    seats: 'Up to 1,000 employees',
    tagline: 'AI audit intelligence, analytics & dedicated governance.',
    highlights: [
      'Everything in Growth',
      'AI payroll anomaly audit & explanations',
      'Executive workforce cost analytics',
      'Priority onboarding & KYB governance',
    ],
  },
];

export default function LandingPage() {
  const session = loadStoredSession();
  const [companyName, setCompanyName] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [companySize, setCompanySize] = useState('11-50');
  const [requestedPlan, setRequestedPlan] = useState<CompanyPlan>('GROWTH');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<OnboardingRequestResponse | null>(null);

  // scroll directly to the onboarding section when redirected from /register
  useEffect(() => {
    if (window.location.hash === '#request-onboarding') {
      const target = document.getElementById('request-onboarding');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, []);

  // selects a plan card and scrolls down to the kyb form
  const handleSelectPlan = (plan: CompanyPlan) => {
    setRequestedPlan(plan);
    setSubmitted(null);
    const target = document.getElementById('request-onboarding');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // POST /auth/onboarding-requests -> stores pending kyb request for platform admin review
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<OnboardingRequestResponse>('/auth/onboarding-requests', {
        method: 'POST',
        body: JSON.stringify({
          companyName,
          officialEmail,
          adminName,
          businessPhone,
          registrationNumber,
          companyWebsite,
          industry,
          companySize,
          requestedPlan,
        }),
      });
      setSubmitted(res);
      setCompanyName('');
      setOfficialEmail('');
      setAdminName('');
      setBusinessPhone('');
      setRegistrationNumber('');
      setCompanyWebsite('');
      setIndustry('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit onboarding request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-gray-900 font-sans">
      {/* Sticky SaaS Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-200/80">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#0E836C] flex items-center justify-center shadow-xs">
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
            <span className="text-lg font-bold tracking-tight text-gray-900">PayPilot AI</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-600">
            <a href="#features" className="hover:text-[#0E836C] transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-[#0E836C] transition-colors">
              How It Works
            </a>
            <a href="#plans" className="hover:text-[#0E836C] transition-colors">
              Plans
            </a>
            <a href="#request-onboarding" className="hover:text-[#0E836C] transition-colors">
              Request Access
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {session ? (
              <Link
                to={getRoleHomePath(session.user.role)}
                className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg border border-gray-200 hover:border-gray-300 text-gray-700 text-xs sm:text-sm font-semibold transition-colors"
                >
                  Sign In
                </Link>
                <a
                  href="#request-onboarding"
                  className="hidden sm:inline-flex px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  Request Onboarding
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="relative bg-[#0D3830] text-white overflow-hidden border-b border-[#165347]"
      >
        <div className="pointer-events-none absolute -top-28 -right-28 w-[28rem] h-[28rem] rounded-full bg-[#1EA88A]/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 w-[24rem] h-[24rem] rounded-full bg-white/[0.04]" />

        <div className="relative max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wider text-[#4CD4B0] uppercase mb-6">
              Enterprise Multi-Tenant B2B SaaS
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold leading-[1.12] tracking-tight">
              Intelligent HRMS &amp; Payroll built for growing organizations.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-gray-300 leading-relaxed max-w-2xl">
              Manage employee hierarchies, daily attendance, leave sync, salary revision approvals,
              and AI-assisted payroll auditing from a single isolated multi-tenant platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#request-onboarding"
                className="px-6 py-3 rounded-lg bg-[#1EA88A] hover:bg-[#189176] text-white text-sm font-semibold shadow-sm transition-colors"
              >
                Request Company Onboarding
              </a>
              <Link
                to="/login"
                className="px-6 py-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm font-semibold transition-colors"
              >
                Sign In to Workspace
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-gray-300">
              <span>Strict companyId tenant isolation</span>
              <span className="text-[#4CD4B0]">•</span>
              <span>Role-based access control</span>
              <span className="text-[#4CD4B0]">•</span>
              <span>Redis + BullMQ async queues</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/[0.07] border border-white/15 backdrop-blur-sm p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4CD4B0]">
                    Platform Architecture
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    Dedicated Role Workspaces
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#1EA88A]/20 text-[#4CD4B0] border border-[#4CD4B0]/30">
                  Microservices
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {[
                  {
                    role: 'Company Admin',
                    scope: 'Employees, org hierarchy, roles & workspace access',
                  },
                  {
                    role: 'HR Manager',
                    scope: 'Onboarding, departments, attendance & leave approvals',
                  },
                  {
                    role: 'Finance Manager',
                    scope: 'Salary revision approvals, payroll runs & AI audit',
                  },
                  {
                    role: 'Employee',
                    scope: 'Check-in/out, leave balance, salary & self-service',
                  },
                ].map((item) => (
                  <div
                    key={item.role}
                    className="rounded-xl bg-[#0F3D34]/90 border border-white/10 p-3.5 flex items-start gap-3"
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#1EA88A]/25 text-[#4CD4B0] flex items-center justify-center shrink-0 mt-0.5">
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">{item.role}</p>
                      <p className="text-[11px] text-gray-300 mt-0.5">{item.scope}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key HRMS Features Grid */}
      <section id="features" className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E836C]">
            Platform Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
            Everything your organization needs to run HR and payroll.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-gray-500">
            Built with separate domain microservices, strict tenant isolation, and complete audit
            history for every salary and leave decision.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature, index) => (
            <div
              key={feature.title}
              className="rounded-2xl bg-white border border-gray-200/80 p-6 shadow-xs hover:border-[#0E836C]/40 hover:shadow-md transition"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0E836C] font-bold text-xs flex items-center justify-center mb-4">
                {String(index + 1).padStart(2, '0')}
              </div>
              <h3 className="text-base font-bold text-gray-900">{feature.title}</h3>
              <p className="mt-2 text-sm text-gray-500 leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Enterprise Onboarding Workflow */}
      <section id="workflow" className="bg-white border-y border-gray-200/80">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E836C]">
              Enterprise Governance
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
              How organization onboarding works
            </h2>
            <p className="mt-3 text-sm sm:text-base text-gray-500">
              To prevent impersonation and payroll fraud, every tenant workspace is verified and
              provisioned by our Platform Admin.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-[#F7F9FB] border border-gray-200/80 p-5"
              >
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#0D3830] text-[#4CD4B0]">
                  Step {item.step}
                </span>
                <h3 className="mt-4 text-sm font-bold text-gray-900">{item.title}</h3>
                <p className="mt-2 text-xs text-gray-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subscription Plans */}
      <section id="plans" className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E836C]">
            Subscription Plans
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
            Plans tailored to your team size
          </h2>
          <p className="mt-3 text-sm sm:text-base text-gray-500">
            Select a plan below to pre-fill your onboarding request. Agreements and invoicing are
            finalized during verification.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl bg-white p-7 flex flex-col justify-between shadow-xs border ${
                plan.popular
                  ? 'border-[#0E836C] ring-1 ring-[#0E836C]/20 shadow-md'
                  : 'border-gray-200/80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
                  {plan.popular && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C] border border-emerald-200">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="mt-2 text-2xl font-bold text-[#0D3830]">{plan.seats}</p>
                <p className="mt-1.5 text-xs text-gray-500">{plan.tagline}</p>

                <ul className="mt-6 space-y-2.5">
                  {plan.highlights.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-xs text-gray-700">
                      <svg
                        className="w-4 h-4 text-[#0E836C] shrink-0 mt-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan.id)}
                className={`mt-7 w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  plan.popular
                    ? 'bg-[#0E836C] hover:bg-[#0B6B58] text-white'
                    : 'bg-[#F7F9FB] hover:bg-emerald-50 text-[#0D3830] border border-gray-200 hover:border-[#0E836C]/40'
                }`}
              >
                Request {plan.name} Plan
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Request Company Onboarding Form (KYB) */}
      <section
        id="request-onboarding"
        className="bg-white border-t border-gray-200/80 py-16 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E836C]">
              Company KYB Verification
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
              Request Company Onboarding
            </h2>
            <p className="mt-3 text-sm text-gray-500 leading-relaxed">
              Submit your organization details to begin verification. Once approved by our Platform
              Admin, an onboarding email with a securely generated temporary password is sent to
              your official email address.
            </p>

            <div className="mt-7 rounded-2xl bg-[#F7F9FB] border border-gray-200/80 p-5 space-y-3">
              <p className="text-xs font-bold text-gray-900">What happens after you submit?</p>
              <ul className="space-y-2 text-xs text-gray-600">
                <li>1. Your request is logged with status PENDING verification.</li>
                <li>2. Platform Admin reviews your website and GSTIN / CIN registration.</li>
                <li>3. Subscription terms and invoice are confirmed offline.</li>
                <li>4. Workspace is activated and credentials arrive via official email.</li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-[#F7F9FB] border border-gray-200/80 p-6 sm:p-8 shadow-xs">
              {submitted ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-[#0E836C] text-white flex items-center justify-center shrink-0">
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                        Pending Verification
                      </span>
                      <h3 className="text-base font-bold text-gray-900 mt-0.5">
                        Onboarding Request Submitted
                      </h3>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">{submitted.message}</p>

                  <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white rounded-xl border border-emerald-200/80 p-4">
                    <div>
                      <dt className="text-gray-500">Reference ID</dt>
                      <dd className="font-mono font-semibold text-gray-900 mt-0.5 break-all">
                        {submitted.request.id}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-500">Company</dt>
                      <dd className="font-semibold text-gray-900 mt-0.5">
                        {submitted.request.companyName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-500">Official Email</dt>
                      <dd className="font-semibold text-gray-900 mt-0.5">
                        {submitted.request.officialEmail}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-500">Requested Plan</dt>
                      <dd className="font-semibold text-[#0E836C] mt-0.5">
                        {submitted.request.requestedPlan}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => setSubmitted(null)}
                    className="mt-5 px-4 py-2 rounded-lg border border-[#0E836C] text-[#0E836C] hover:bg-emerald-100 text-xs font-semibold cursor-pointer transition"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                    >
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Company Name *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. TechNova Pvt Ltd"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Official Company Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={officialEmail}
                        onChange={(e) => setOfficialEmail(e.target.value)}
                        placeholder="admin@technova.com"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Primary Admin Name *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="e.g. Arjun Nair"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Business Phone *
                      </label>
                      <input
                        type="tel"
                        required
                        minLength={5}
                        value={businessPhone}
                        onChange={(e) => setBusinessPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Registration No. / GSTIN / CIN *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={registrationNumber}
                        onChange={(e) => setRegistrationNumber(e.target.value)}
                        placeholder="e.g. 32AAACT1234F1Z5"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Company Website
                      </label>
                      <input
                        type="text"
                        value={companyWebsite}
                        onChange={(e) => setCompanyWebsite(e.target.value)}
                        placeholder="https://technova.com"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Industry
                      </label>
                      <input
                        type="text"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        placeholder="IT Services"
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Company Size
                      </label>
                      <select
                        value={companySize}
                        onChange={(e) => setCompanySize(e.target.value)}
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      >
                        <option value="1-10">1–10 employees</option>
                        <option value="11-50">11–50 employees</option>
                        <option value="51-200">51–200 employees</option>
                        <option value="201-1000">201–1000 employees</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Requested Plan *
                      </label>
                      <select
                        value={requestedPlan}
                        onChange={(e) => setRequestedPlan(e.target.value as CompanyPlan)}
                        className="w-full bg-white px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0E836C]/20 focus:border-[#0E836C]"
                      >
                        <option value="STARTER">Starter (up to 10)</option>
                        <option value="GROWTH">Growth (up to 100)</option>
                        <option value="ENTERPRISE">Enterprise (up to 1,000)</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    {submitting ? 'Submitting Request...' : 'Submit Onboarding Request'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0D3830] text-gray-300">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <span>© 2026 PayPilot AI. Multi-Tenant HRMS &amp; Payroll SaaS.</span>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
            <Link to="/accept-invite" className="hover:text-white transition-colors">
              Activate Invite
            </Link>
            <Link to="/forgot-password" className="hover:text-white transition-colors">
              Forgot Password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
