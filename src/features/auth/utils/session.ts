// Access token di cookie supaya proxy (src/proxy.ts) bisa menjaga /dashboard.
// Refresh token di localStorage, dipakai api.ts saat access token (15 menit) habis.

export const ACCESS_TOKEN_COOKIE = 'access_token';
const REFRESH_KEY = 'teralur_refresh';
const ROLE_KEY = 'teralur_role';

// Cookie hidup lebih lama dari token: token kedaluwarsa diperbarui lewat refresh.
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export type Role = 'staf_sudin' | 'operator_sekolah' | 'pimpinan' | 'admin';

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
  role: Role;
}

export function getAccessToken(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${ACCESS_TOKEN_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function getRole(): Role | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ROLE_KEY) as Role | null;
}

export function saveSession(t: SessionTokens): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${ACCESS_TOKEN_COOKIE}=${encodeURIComponent(t.access_token)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  if (t.refresh_token) localStorage.setItem(REFRESH_KEY, t.refresh_token);
  if (t.role) localStorage.setItem(ROLE_KEY, t.role);
}

export function clearSession(): void {
  document.cookie = `${ACCESS_TOKEN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(ROLE_KEY);
}
