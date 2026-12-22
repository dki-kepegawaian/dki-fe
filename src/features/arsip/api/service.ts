import { api, apiBlob, apiDownload, apiOpen, apiPage, toFormData } from '@/lib/api';
import type {
  AkunOpsi,
  Arsip,
  ArsipFilter,
  ArsipLog,
  ArsipRingkasan,
  Guru,
  LogFilter,
  SekolahOpsi,
  UnggahPayload,
  VersiPayload
} from './types';

export const getArsipList = (f: ArsipFilter) => apiPage<Arsip>('/api/arsip', { ...f });

export const getArsip = (id: string) => api<Arsip>(`/api/arsip/${id}`);

export const getRingkasan = (pendidikId: string) =>
  api<ArsipRingkasan>('/api/arsip/ringkasan', {
    query: { pendidik_id: pendidikId }
  });

/** Buka lampiran satu versi di tab baru (dicatat "melihat"). */
export const lihatLampiran = (id: string, versi: number) =>
  apiOpen(`/api/arsip/${id}/unduh`, { inline: 1, versi, lampiran: 1 });

/** Unduh lampiran satu versi (dicatat "mengunduh"). */
export const unduhLampiran = (id: string, versi: number, nama: string) =>
  apiDownload(`/api/arsip/${id}/unduh`, nama, { versi, lampiran: 1 });

/** Isi berkas untuk pratinjau (dicatat "melihat"). */
export const getBerkas = (id: string, versi?: number) =>
  apiBlob(`/api/arsip/${id}/unduh`, { inline: 1, versi });

/** Unduh berkas (dicatat "mengunduh"). */
export async function unduhArsip(
  a: Pick<Arsip, 'id' | 'jenis_dokumen'>,
  nama?: string,
  versi?: number
): Promise<void> {
  const blob = await apiBlob(`/api/arsip/${a.id}/unduh`, { versi });
  const ext = blob.type.includes('jpeg') ? '.jpg' : '.pdf';
  const url = URL.createObjectURL(blob);
  const el = document.createElement('a');
  el.href = url;
  el.download = nama || `${a.jenis_dokumen.replace(/[/:*?"<>|\\]/g, '-')}${ext}`;
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const unggahArsip = (p: UnggahPayload) =>
  api<Arsip>('/api/arsip', { method: 'POST', body: toFormData({ ...p }) });

export const versiBaru = (id: string, p: VersiPayload) =>
  api<Arsip>(`/api/arsip/${id}/versi`, {
    method: 'POST',
    body: toFormData({ ...p })
  });

export const getLog = (f: LogFilter) => apiPage<ArsipLog>('/api/arsip/log', { ...f });

export const eksporLog = (f: LogFilter) =>
  apiDownload('/api/arsip/log/ekspor', 'log-arsip.csv', {
    ...f,
    page: undefined,
    per_page: undefined
  });

/* Data pendukung dari modul lain (hanya baca). */

export const cariGuru = (search: string, sekolahId?: string) =>
  apiPage<Guru>('/api/pendidik', {
    search: /^[\d\s]+$/.test(search) ? search.replace(/\s/g, '') : search,
    sekolah_id: sekolahId,
    per_page: 10
  });

export const getGuru = (id: string) => api<Guru>(`/api/pendidik/${id}`);

export const getSekolahOpsi = () =>
  apiPage<SekolahOpsi>('/api/sekolah', { per_page: 1000 }).then((r) => r.data);

export const getAkunOpsi = () =>
  apiPage<AkunOpsi>('/api/akun', { per_page: 1000 }).then((r) => r.data);
