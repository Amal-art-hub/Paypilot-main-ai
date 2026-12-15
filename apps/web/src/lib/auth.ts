export interface AuthUser {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: 'COMPANY_ADMIN' | 'HR_MANAGER' | 'FINANCE_MANAGER' | 'EMPLOYEE';
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

const STORAGE_KEY = 'paypilot_auth';

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    return typeof parsed.token === 'string' && parsed.user?.id ? (parsed as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (!session) localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}
