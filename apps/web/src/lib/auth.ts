export interface AuthUser {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'COMPANY_ADMIN' | 'HR_MANAGER' | 'FINANCE_MANAGER' | 'EMPLOYEE';
}

export interface AuthSession {
  token: string;
  refreshToken?: string;
  user: AuthUser;
}

export function getRoleHomePath(role: AuthUser['role']): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return '/super-admin';
    case 'COMPANY_ADMIN':
      return '/admin';
    case 'HR_MANAGER':
      return '/hr';
    case 'FINANCE_MANAGER':
      return '/finance';
    case 'EMPLOYEE':
      return '/employee';
  }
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

export async function logoutSession(): Promise<void> {
  const session = loadStoredSession();
  if (session?.token) {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
    }).catch(() => {});
  }
  saveStoredSession(null);
}
