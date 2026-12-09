import { api, apiBlob, apiPage, toFormData } from '@/lib/api';
import type {
  JenisSurat,
  PendidikCari,
  Surat,
  SuratBuatPayload,
  SuratFilter,
  SuratUbahPayload
} from './types';

export const getJenisSurat = () => api<JenisSurat[]>('/api/surat/jenis');

export const getSuratList = (f: SuratFilter) => apiPage<Surat>('/api/surat', { ...f });

export const getSurat = (id: string) => api<Surat>(`/api/surat/${id}`);

/** PDF pratinjau dirender langsung dari isian (tidak disimpan). */
export const getPratinjau = (id: string) => apiBlob(`/api/surat/${id}/pratinjau`);

export const buatSurat = (body: SuratBuatPayload) =>
  api<Surat>('/api/surat', { method: 'POST', body });

export const ubahSurat = (id: string, body: SuratUbahPayload) =>
  api<Surat>(`/api/surat/${id}`, { method: 'PUT', body });

export const buatDokumen = (id: string) =>
  api<Surat>(`/api/surat/${id}/buat-dokumen`, { method: 'POST' });

export const tetapkanFinal = (id: string, berkas: File) =>
  api<Surat>(`/api/surat/${id}/final`, {
    method: 'POST',
    body: toFormData({ berkas })
  });

export const batalkanSurat = (id: string, alasan: string) =>
  api<Surat>(`/api/surat/${id}/batal`, { method: 'POST', body: { alasan } });

export const serahkanSurat = (id: string) =>
  api<Surat>(`/api/surat/${id}/serahkan`, { method: 'POST' });

/** Cari guru dari NIP (spasi diabaikan). Mengutamakan NIP yang persis sama. */
export async function cariGuruNip(nip: string): Promise<PendidikCari | null> {
  const q = nip.replace(/\s/g, '');
  const res = await apiPage<PendidikCari>('/api/pendidik', {
    search: q,
    per_page: 5
  });
  return res.data.find((p) => p.nip === q) ?? (res.data.length === 1 ? res.data[0] : null);
}
