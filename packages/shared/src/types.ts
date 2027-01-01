export const ROLES = [
  'SUPER_ADMIN',
  'COMPANY_ADMIN',
  'HR_MANAGER',
  'FINANCE_MANAGER',
  'EMPLOYEE',
] as const;
export type Role = (typeof ROLES)[number];

export const COMPANY_PLANS = ['STARTER', 'GROWTH', 'ENTERPRISE'] as const;
export type CompanyPlan = (typeof COMPANY_PLANS)[number];

export const PLAN_MAX_EMPLOYEES: Record<CompanyPlan, number> = {
  STARTER: 10,
  GROWTH: 100,
  ENTERPRISE: 1000,
};

export const COMPANY_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

export const ONBOARDING_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type OnboardingRequestStatus = (typeof ONBOARDING_REQUEST_STATUSES)[number];

/** Payload stored inside every JWT access token. */
export interface AuthTokenPayload {
  userId: string;
  companyId: string; // tenant id, used for company-level data isolation
  role: Role;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
