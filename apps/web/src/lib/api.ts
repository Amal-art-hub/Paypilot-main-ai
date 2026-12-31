import { loadStoredSession, saveStoredSession, type AuthSession } from './auth';

// shared promise so parallel 401s only trigger one refresh call
let refreshInFlight: Promise<AuthSession | null> | null = null;

// exchanges the stored refresh token for a fresh session
async function tryRefreshSession(failedToken?: string): Promise<AuthSession | null> {
  const current = loadStoredSession();
  // another request already refreshed the token while this one was in flight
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

      // hits identity-service via vite proxy and api-gateway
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

// wrapper around fetch that attaches the jwt and retries once on 401
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = loadStoredSession();
  const usedToken = session?.token;
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (usedToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${usedToken}`);
  }

  let response = await fetch(`/api${path}`, { ...options, headers });

  // skip silent refresh for public auth endpoints so wrong passwords don't loop
  const isPublicAuth = [
    '/auth/login',
    '/auth/register',
    '/auth/verify-otp',
    '/auth/resend-otp',
    '/auth/refresh',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/accept-invite',
    '/auth/accept-invite',
    '/auth/onboarding-requests',
  ].includes(path);

  // access token likely expired - try refreshing once before kicking back to login
  if (response.status === 401 && !isPublicAuth) {
    const refreshed = await tryRefreshSession(usedToken);
    if (refreshed?.token) {
      headers.set('Authorization', `Bearer ${refreshed.token}`);
      response = await fetch(`/api${path}`, { ...options, headers });
    } else if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
  }

  // pull backend error.message out when the request fails
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (payload as { error?: { message?: string } } | null)?.error?.message ||
      `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload as T;
}
