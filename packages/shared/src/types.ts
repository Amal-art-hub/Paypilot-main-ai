export const ROLES = ['COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'] as const;
export type Role = (typeof ROLES)[number];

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
