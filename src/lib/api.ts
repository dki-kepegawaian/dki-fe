// Klien HTTP ke backend Teralur (dki-be). Browser memanggil backend langsung.
// - Access token di cookie (dibaca proxy untuk menjaga /dashboard), refresh token di localStorage.
// - 401 → coba refresh sekali; gagal → kembali ke halaman masuk dengan ?sesi=berakhir.
// - Respons tunggal: { status, message, data }. Respons daftar: { data, pagination }.

import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession
} from '@/features/auth/utils/session';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8888';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Pagination {
  page: number;
  per_page: number;
  max_page: number;
  total: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
  [extra: string]: unknown;
}

type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  /** Objek biasa dikirim sebagai JSON; FormData dikirim apa adanya (multipart). */
  body?: unknown;
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${API_URL}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

let refreshing: Promise<boolean> | null = null;

async function refreshToken(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: rt })
      });
      if (!res.ok) return false;
      const body = await res.json();
      if (!body?.data?.access_token) return false;
      saveSession(body.data);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

function sessionExpired(): never {
  clearSession();
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth')) {
    window.location.href = '/auth/sign-in?sesi=berakhir';
  }
  throw new ApiError(401, 'Sesi berakhir. Masuk lagi untuk melanjutkan.');
}

async function rawFetch(path: string, opts: RequestOptions = {}, retry = true): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      body
    });
  } catch {
    throw new ApiError(0, 'Koneksi ke server terputus. Data Anda tidak hilang.');
  }

  if (res.status === 401 && retry) {
    if (await refreshToken()) return rawFetch(path, opts, false);
    sessionExpired();
  }

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    const msg =
      (typeof err?.error === 'string' && err.error) ||
      (typeof err?.message === 'string' && err.message) ||
      `Permintaan gagal (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return res;
}

/** Endpoint yang mengembalikan { data } tunggal. */
export async function api<T>(path: string, opts?: RequestOptions): Promise<T> {
  const res = await rawFetch(path, opts);
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  return (body?.data ?? body) as T;
}

/** Endpoint daftar berhalaman. */
export async function apiPage<T>(path: string, query?: Query): Promise<Paginated<T>> {
  const res = await rawFetch(path, { query });
  const body = await res.json();
  return {
    ...body,
    data: body?.data ?? [],
    pagination: body?.pagination ?? { page: 1, per_page: 10, max_page: 1, total: 0 }
  } as Paginated<T>;
}

/** Ambil berkas (PDF/CSV/XLSX) dengan token, kembalikan Blob. */
export async function apiBlob(path: string, query?: Query): Promise<Blob> {
  const res = await rawFetch(path, { query });
  return res.blob();
}

/** Unduh berkas ke perangkat. */
export async function apiDownload(path: string, filename: string, query?: Query): Promise<void> {
  const blob = await apiBlob(path, query);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Buka berkas di tab baru (pratinjau PDF). */
export async function apiOpen(path: string, query?: Query): Promise<void> {
  const win = window.open('', '_blank');
  const blob = await apiBlob(path, query);
  const url = URL.createObjectURL(blob);
  if (win) win.location.href = url;
  else window.open(url, '_blank');
}

/** Bantu susun FormData dari objek (abaikan undefined/null, File apa adanya). */
export function toFormData(values: Record<string, unknown>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v))
      v.forEach((item) => fd.append(k, item instanceof Blob ? item : String(item)));
    else fd.append(k, v instanceof Blob ? v : String(v));
  }
  return fd;
}
