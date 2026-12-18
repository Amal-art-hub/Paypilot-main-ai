import { loadStoredSession, saveStoredSession, type AuthSession } from './auth';

let refreshInFlight: Promise<AuthSession | null> | null = null;

async function tryRefreshSession(failedToken?: string): Promise<AuthSession | null> {
  const current = loadStoredSession();
  if (current?.token && failedToken && current.token !== failedToken) {
    return current;
  }

  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      if (!current?.refreshToken) {
        saveStoredSession(null);
        return null;
      }

      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });

      if (!res.ok) {
        saveStoredSession(null);
        return null;
      }

      const nextSession = (await res.json()) as AuthSession;
      saveStoredSession(nextSession);
      return nextSession;
    } catch {
      saveStoredSession(null);
      return null;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = loadStoredSession();
  const usedToken = session?.token;
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (usedToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${usedToken}`);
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
    const refreshed = await tryRefreshSession(usedToken);
    if (refreshed?.token) {
      headers.set('Authorization', `Bearer ${refreshed.token}`);
      response = await fetch(`/api${path}`, { ...options, headers });
    } else if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.assign('/login');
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
