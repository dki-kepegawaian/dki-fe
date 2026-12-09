import { api, apiPage } from '@/lib/api';
import type {
  DaftarFilter,
  Nilai,
  Pegawai,
  PendidikDetail,
  Penilaian,
  Periode,
  Ringkasan,
  SekolahDetail
} from './types';

export const getPenilaianList = (f: DaftarFilter) =>
  apiPage<Penilaian>('/api/kinerja-p3k', { ...f });

export const getRingkasan = (p?: Partial<Periode>) =>
  api<Ringkasan>('/api/kinerja-p3k/ringkasan', { query: { ...p } });

export const getPegawai = (p: Periode & { page?: number; search?: string }) =>
  apiPage<Pegawai>('/api/kinerja-p3k/pegawai', { per_page: 50, ...p });

export const getPenilaian = (id: string) => api<Penilaian>(`/api/kinerja-p3k/${id}`);

export const buatDraf = (body: Periode & { pendidik_id: string; nilai: Partial<Nilai> }) =>
  api<Penilaian>('/api/kinerja-p3k', { method: 'POST', body });

export const ubahNilai = (id: string, nilai: Partial<Nilai>) =>
  api<Penilaian>(`/api/kinerja-p3k/${id}`, { method: 'PUT', body: { nilai } });

export const buatDokumen = (id: string) =>
  api<Penilaian>(`/api/kinerja-p3k/${id}/dokumen`, { method: 'POST' });

export function tetapkanFinal(id: string, berkas: File, ttdJelas: boolean, dataSesuai: boolean) {
  const fd = new FormData();
  fd.append('berkas', berkas);
  fd.append('ttd_jelas', String(ttdJelas));
  fd.append('data_sesuai', String(dataSesuai));
  return api<Penilaian>(`/api/kinerja-p3k/${id}/final`, { method: 'POST', body: fd });
}

export const getPendidik = (id: string) => api<PendidikDetail>(`/api/pendidik/${id}`);

export const getSekolah = (id: string) => api<SekolahDetail>(`/api/sekolah/${id}`);
