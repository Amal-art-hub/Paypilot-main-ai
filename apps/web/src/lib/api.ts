import { loadStoredSession } from './auth';

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = loadStoredSession();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (session?.token && !headers.has('Authorization'))
    headers.set('Authorization', `Bearer ${session.token}`);

  const response = await fetch(`/api${path}`, { ...options, headers });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (payload as { error?: { message?: string } } | null)?.error?.message ||
      `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload as T;
}
