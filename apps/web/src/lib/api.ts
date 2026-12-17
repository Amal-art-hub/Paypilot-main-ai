import { loadStoredSession, saveStoredSession, type AuthSession } from './auth';

async function tryRefreshSession(): Promise<AuthSession | null> {
  const session = loadStoredSession();
  if (!session?.refreshToken) return null;

  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });

  if (!res.ok) {
    saveStoredSession(null);
    return null;
  }

  const nextSession = (await res.json()) as AuthSession;
  saveStoredSession(nextSession);
  return nextSession;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = loadStoredSession();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (session?.token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${session.token}`);
  }

  let response = await fetch(`/api${path}`, { ...options, headers });

  const isPublicAuth = [
    '/auth/login',
    '/auth/register',
    '/auth/verify-otp',
    '/auth/resend-otp',
    '/auth/refresh',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/accept-invite',
  ].includes(path);

  if (response.status === 401 && !isPublicAuth) {
    const refreshed = await tryRefreshSession();
    if (refreshed?.token) {
      headers.set('Authorization', `Bearer ${refreshed.token}`);
      response = await fetch(`/api${path}`, { ...options, headers });
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (payload as { error?: { message?: string } } | null)?.error?.message ||
      `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload as T;
}
