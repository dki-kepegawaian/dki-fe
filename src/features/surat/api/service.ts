import { api, apiBlob, apiDownload, apiPage, toFormData } from '@/lib/api';
import type {
  JenisSurat,
  JenisSuratPayload,
  Surat,
  SuratBuatPayload,
  SuratFilter,
  SuratUbahPayload
} from './types';

export const getJenisSurat = () => api<JenisSurat[]>('/api/surat/jenis');

/** Tanpa kode = jenis surat baru. */
export const simpanJenisSurat = (kode: string | undefined, body: JenisSuratPayload) =>
  api<JenisSurat>(kode ? `/api/surat/jenis/${kode}` : '/api/surat/jenis', {
    method: kode ? 'PUT' : 'POST',
    body
  });

export const getSuratList = (f: SuratFilter) => apiPage<Surat>('/api/surat', { ...f });

export const getSurat = (id: string) => api<Surat>(`/api/surat/${id}`);

/** PDF pratinjau dirender langsung dari isian (tidak disimpan). */
export const getPratinjau = (id: string) => apiBlob(`/api/surat/${id}/pratinjau`);

/** Unduh surat sebagai Word, isinya sama dengan pratinjau. */
export const unduhWord = (s: Pick<Surat, 'id' | 'nomor' | 'jenis_label'>) =>
  apiDownload(`/api/surat/${s.id}/word`, `${s.jenis_label} ${s.nomor.replaceAll('/', '-')}.docx`);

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
