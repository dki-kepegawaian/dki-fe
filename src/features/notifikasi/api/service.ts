import { api, apiPage } from '@/lib/api';
import type { Notifikasi, NotifikasiQuery } from './types';

/** Daftar notifikasi milik akun; respons membawa `belum_dibaca` (jumlah total belum dibaca). */
export async function getNotifikasi(q: NotifikasiQuery) {
  const res = await apiPage<Notifikasi>('/api/notifikasi', { ...q });
  return { ...res, belum_dibaca: Number(res.belum_dibaca ?? 0) };
}

export const bacaNotifikasi = (id: string) => api(`/api/notifikasi/${id}/baca`, { method: 'POST' });

export const bacaSemuaNotifikasi = () => api('/api/notifikasi/baca-semua', { method: 'POST' });
