import { api, apiPage } from '@/lib/api';
import type {
  AjukanPayload,
  DaftarFilter,
  PendidikOpsi,
  Ringkasan,
  SekolahDetail,
  Tiket,
  TinjauPayload
} from './types';

export const getTiketList = (f: DaftarFilter) => apiPage<Tiket>('/api/dapodik', { ...f });

export const getRingkasan = () => api<Ringkasan>('/api/dapodik/ringkasan');

export const getTiket = (id: string) => api<Tiket>(`/api/dapodik/${id}`);

export function ajukanTiket(p: AjukanPayload) {
  const fd = new FormData();
  fd.append('jenis', p.jenis);
  fd.append('uraian', p.uraian);
  if (p.pendidik_id) fd.append('pendidik_id', p.pendidik_id);
  fd.append('isian', JSON.stringify(p.isian));
  p.lampiran.forEach((f) => fd.append('lampiran', f));
  return api<Tiket>('/api/dapodik', { method: 'POST', body: fd });
}

export function lengkapiTiket(id: string, balasan: string, lampiran: File[]) {
  const fd = new FormData();
  fd.append('balasan', balasan);
  lampiran.forEach((f) => fd.append('lampiran', f));
  return api<Tiket>(`/api/dapodik/${id}/lengkapi`, { method: 'POST', body: fd });
}

export const batalkanTiket = (id: string, alasan: string) =>
  api<Tiket>(`/api/dapodik/${id}/batalkan`, { method: 'POST', body: { alasan } });

export const tinjauTiket = (id: string, body: TinjauPayload) =>
  api<Tiket>(`/api/dapodik/${id}/tinjau`, { method: 'POST', body });

export const getSekolah = (id: string) => api<SekolahDetail>(`/api/sekolah/${id}`);

/** PTK di sekolah operator (pilihan untuk "Perbaikan data PTK"). */
export const getPendidikSekolah = () =>
  apiPage<PendidikOpsi>('/api/pendidik', { per_page: 1000 }).then((r) => r.data);
