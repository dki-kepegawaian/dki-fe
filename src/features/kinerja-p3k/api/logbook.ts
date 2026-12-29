// Logbook harian P3K PW: tipe, service, dan query (dki-be/modules/kinerja, bagian logbook).

import { queryOptions } from '@tanstack/react-query';
import { api, apiPage, toFormData } from '@/lib/api';
import type { DokumenRingkas, PendidikRingkas, SekolahRingkas } from './types';

/** Logbook harian disembunyikan dulu atas permintaan Sudin; ubah ke true untuk menampilkannya lagi. */
export const LOGBOOK_AKTIF: boolean = false;

export type Kehadiran = 'hadir' | 'izin' | 'cuti' | 'sakit' | 'libur';
export type LogbookStatus = 'draf' | 'diajukan' | 'perlu_perbaikan' | 'terverifikasi';

export interface Logbook {
  id: string;
  /** YYYY-MM-DD */
  tanggal: string;
  kehadiran: Kehadiran;
  uraian: string;
  capaian: string;
  status: LogbookStatus;
  bukti: DokumenRingkas | null;
  nilai: number | null;
  catatan: string;
  diperiksa_at: string | null;
  updated_at: string;
}

export interface LogbookBulan {
  pendidik: PendidikRingkas;
  sekolah: SekolahRingkas | null;
  entri: Logbook[];
}

export interface LogbookRekap extends Record<Kehadiran | LogbookStatus, number> {
  pendidik: PendidikRingkas;
  sekolah: SekolahRingkas | null;
  rata_nilai: number | null;
}

export interface LogbookIsian {
  tanggal: string;
  kehadiran: Kehadiran;
  uraian: string;
  capaian: string;
  bukti: File | null;
}

const BASE = '/api/kinerja-p3k/logbook';

export const logbookKeys = { all: ['kinerja-p3k', 'logbook'] as const };

export const logbookBulanQuery = (pendidik_id: string, bulan: string) =>
  queryOptions({
    queryKey: [...logbookKeys.all, 'bulan', pendidik_id, bulan] as const,
    queryFn: () => api<LogbookBulan>(BASE, { query: { pendidik_id, bulan } })
  });

export const logbookRekapQuery = (f: { bulan: string; search?: string; page: number }) =>
  queryOptions({
    queryKey: [...logbookKeys.all, 'rekap', f] as const,
    queryFn: () => apiPage<LogbookRekap>(`${BASE}/rekap`, { ...f, per_page: 20 })
  });

export const buatLogbook = (pendidik_id: string, isian: LogbookIsian) =>
  api<Logbook>(BASE, { method: 'POST', body: toFormData({ pendidik_id, ...isian }) });

export const ubahLogbook = (id: string, isian: LogbookIsian) =>
  api<Logbook>(`${BASE}/${id}`, { method: 'PUT', body: toFormData({ ...isian }) });

export const hapusLogbook = (id: string) => api<null>(`${BASE}/${id}`, { method: 'DELETE' });

export const ajukanLogbook = (pendidik_id: string, bulan: string) =>
  api<{ jumlah: number }>(`${BASE}/ajukan`, { method: 'POST', body: { pendidik_id, bulan } });

export const setujuiLogbook = (id: string, nilai: number | null) =>
  api<Logbook>(`${BASE}/${id}/setujui`, { method: 'POST', body: { nilai } });

export const kembalikanLogbook = (id: string, catatan: string) =>
  api<Logbook>(`${BASE}/${id}/kembalikan`, { method: 'POST', body: { catatan } });
