import { api, apiPage, toFormData } from '@/lib/api';
import type {
  AjukanCutiInput,
  AkunRingkas,
  Cuti,
  CutiFilter,
  KeputusanInput,
  Pendidik,
  PeriksaInput,
  RingkasanCuti,
  SisaTahunan,
  TerimaSuratFisikInput
} from './types';

export const getCutiList = (f: CutiFilter) => apiPage<Cuti>('/api/cuti', { ...f });

export const getCuti = (id: string) => api<Cuti>(`/api/cuti/${id}`);

export const getRingkasanCuti = () => api<RingkasanCuti>('/api/cuti/ringkasan');

export const getSisaTahunan = (pendidikId: string, tahun?: number) =>
  api<SisaTahunan>('/api/cuti/sisa-tahunan', {
    query: { pendidik_id: pendidikId, tahun }
  });

export const ajukanCuti = (v: AjukanCutiInput) =>
  api<Cuti>('/api/cuti', { method: 'POST', body: toFormData({ ...v }) });

export const perbaikiCuti = (
  id: string,
  v: { berkas?: File; surat_dokter?: File; alasan: string }
) =>
  api<Cuti>(`/api/cuti/${id}/perbaikan`, {
    method: 'POST',
    body: toFormData({ ...v })
  });

export const periksaCuti = (id: string, v: PeriksaInput) =>
  api<Cuti>(`/api/cuti/${id}/periksa`, { method: 'POST', body: v });

/** Surat fisik bermasalah: kembalikan ke sekolah dengan catatan. */
export const kembalikanCuti = (id: string, catatan: string) =>
  api<Cuti>(`/api/cuti/${id}/kembalikan`, { method: 'POST', body: { catatan } });

export const batalkanCuti = (id: string, alasan: string) =>
  api<Cuti>(`/api/cuti/${id}/batalkan`, { method: 'POST', body: { alasan } });

export const terimaSuratFisik = (v: TerimaSuratFisikInput) =>
  api<{ diterima: string[] }>('/api/cuti/terima-surat-fisik', {
    method: 'POST',
    body: v
  });

export const catatKeputusan = (id: string, v: KeputusanInput) =>
  api<Cuti>(`/api/cuti/${id}/keputusan`, {
    method: 'POST',
    body: toFormData({ ...v })
  });

export const cariPendidik = (search: string) =>
  apiPage<Pendidik>('/api/pendidik', { search, per_page: 8 });

export const getStafSudin = () =>
  apiPage<AkunRingkas>('/api/akun', {
    role: 'staf_sudin',
    aktif: 'true',
    per_page: 1000
  });
