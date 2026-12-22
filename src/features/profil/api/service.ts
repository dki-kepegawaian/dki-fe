import { api, apiPage } from '@/lib/api';
import type { KontakSudinPayload, Sekolah, SekolahProfil, Sudin } from './types';

export const getSekolahProfil = (id: string) => api<SekolahProfil>(`/api/sekolah/${id}/profil`);

/** Sekolah dalam lingkup akun (staf: wilayahnya; admin: semua). */
export const getSekolahList = (query?: { search?: string; per_page?: number }) =>
  apiPage<Sekolah>('/api/sekolah', { per_page: 1000, ...query });

/** Tidak ada GET Sudin: kontak dibaca dari relasi `sudin` di daftar sekolah. */
export async function getSudinList(): Promise<Sudin[]> {
  const res = await getSekolahList();
  const map = new Map<string, Sudin>();
  for (const s of res.data) if (s.sudin) map.set(s.sudin.id, s.sudin);
  return [...map.values()].sort((a, b) => a.nama.localeCompare(b.nama));
}

export const ubahKontakSudin = (id: string, body: KontakSudinPayload) =>
  api<Sudin>(`/api/sudin/${id}/kontak`, { method: 'PUT', body });
