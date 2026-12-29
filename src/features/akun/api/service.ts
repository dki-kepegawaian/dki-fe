import { api, apiPage } from '@/lib/api';
import type { Akun, AkunBaru, AkunQuery, TambahAkunPayload, UbahAkunPayload } from './types';

export const getAkunList = (q: AkunQuery) => apiPage<Akun>('/api/akun', { ...q });

export const tambahAkun = (body: TambahAkunPayload) =>
  api<Akun>('/api/akun', { method: 'POST', body });

/** Buat akun operator untuk setiap sekolah yang belum punya. */
export const buatOperatorMassal = () =>
  api<AkunBaru[]>('/api/akun/operator-massal', { method: 'POST' });

export const ubahAkun = (id: string, body: UbahAkunPayload) =>
  api<Akun>(`/api/akun/${id}`, { method: 'PUT', body });

export const resetPasswordAkun = (id: string, password_baru: string) =>
  api(`/api/akun/${id}/password`, { method: 'PUT', body: { password_baru } });

export const nonaktifkanAkun = (id: string) => api(`/api/akun/${id}`, { method: 'DELETE' });

/** Jumlah akun per peran untuk chip filter. */
export async function getAkunCounts(q: Omit<AkunQuery, 'role'>, roles: string[]) {
  const keys = ['', ...roles];
  const res = await Promise.all(
    keys.map((role) => apiPage('/api/akun', { ...q, role, per_page: 1 }))
  );
  return Object.fromEntries(keys.map((k, i) => [k || 'semua', res[i].pagination.total])) as Record<
    string,
    number
  >;
}
