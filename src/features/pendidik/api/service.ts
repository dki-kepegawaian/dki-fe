import { api, apiPage } from '@/lib/api';
import type { AnjabGuru, Pendidik, PendidikPayload, PendidikQuery, PengajuanItem } from './types';

export const getPendidikList = (q: PendidikQuery) => apiPage<Pendidik>('/api/pendidik', { ...q });

export const getPendidik = (id: string) => api<Pendidik>(`/api/pendidik/${id}`);

export const tambahPendidik = (body: PendidikPayload) =>
  api<Pendidik>('/api/pendidik', { method: 'POST', body });

export const ubahPendidik = (id: string, body: PendidikPayload) =>
  api<Pendidik>(`/api/pendidik/${id}`, { method: 'PUT', body });

/** Jumlah per status kepegawaian untuk chip filter (per_page=1, baca total). */
export async function getPendidikCounts(q: Omit<PendidikQuery, 'status_kepegawaian'>) {
  const statuses = ['', 'PNS', 'PPPK', 'PPPK_PW', 'KKI'];
  const res = await Promise.all(
    statuses.map((s) => apiPage('/api/pendidik', { ...q, status_kepegawaian: s, per_page: 1 }))
  );
  return Object.fromEntries(
    statuses.map((s, i) => [s || 'semua', res[i].pagination.total])
  ) as Record<string, number>;
}

/** Riwayat layanan seorang pendidik: daftar pengajuan dicari dengan NIP/nama. */
export const getRiwayatLayanan = (search: string) =>
  apiPage<PengajuanItem>('/api/dasbor/pengajuan', { search, per_page: 5 });

/** Mapel SK/riil dari data Anjab terbaru sekolah operator (null bila belum ada). */
export async function getMapelAnjab(): Promise<AnjabGuru[] | null> {
  const list = await apiPage<{ id: string; tahun_ajaran: string }>('/api/anjab/sekolah', {
    per_page: 50
  });
  const latest = [...list.data].sort((a, b) => b.tahun_ajaran.localeCompare(a.tahun_ajaran))[0];
  if (!latest) return null;
  const detail = await api<{ guru?: AnjabGuru[] }>(`/api/anjab/sekolah/${latest.id}`);
  return detail.guru ?? [];
}
