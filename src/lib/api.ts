import { useAuthStore } from '@/store';

/**
 * fetch wrapper for authenticated API calls.
 *
 * Adds the persisted Bearer session token (and the admin token for
 * administrator accounts) as an Authorization header when available.
 * Cookies remain the primary credential — this fallback keeps the
 * authenticated flows working in embedded preview iframes and any other
 * context where the browser blocks cookie storage, so authenticated
 * requests never silently fail with 401 after a successful login.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const user = useAuthStore.getState().user;
  const token = user?.adminToken || user?.sessionToken;

  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers, credentials: 'same-origin' });
}
