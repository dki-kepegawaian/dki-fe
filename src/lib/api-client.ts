import { getAccessToken } from '@/features/auth/utils/session';

export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://dki.aksara.blog').replace(
  /\/+$/,
  ''
);

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'https://api-dki.aksara.blog'
).replace(/\/+$/, '');

export async function apiClient<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url =
    endpoint.startsWith('http://') || endpoint.startsWith('https://')
      ? endpoint
      : `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options?.headers);
  if (!headers.has('Content-Type') && !(options?.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers
  });

  if (!res.ok) {
    const errorBody = (await res.json().catch(() => null)) as {
      error?: unknown;
      message?: unknown;
    } | null;
    const errorMessage =
      typeof errorBody?.error === 'string'
        ? errorBody.error
        : typeof errorBody?.message === 'string'
          ? errorBody.message
          : `API error: ${res.status} ${res.statusText}`;
    throw new Error(errorMessage);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}
