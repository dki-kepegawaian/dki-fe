import { api, apiDownload, apiOpen, apiPage, toFormData } from '@/lib/api';
import type {
  CatatKeputusanInput,
  Disiplin,
  DisiplinFilter,
  DisiplinRingkasan,
  KeputusanInput,
  LaporInput,
  PemeriksaanInput,
  PendidikCari,
  RekomendasiInput,
  ResetPinResponse,
  TindakLanjutInput,
  VerifikasiInput
} from './types';

const BASE = '/api/disiplin';

export const getDisiplinList = (f: DisiplinFilter) =>
  apiPage<Disiplin>(BASE, { ...f, page: f.page ?? 1, per_page: f.per_page ?? 20 });

export const getDisiplinRingkasan = () => api<DisiplinRingkasan>(`${BASE}/ringkasan`);

export const getDisiplin = (id: string) => api<Disiplin>(`${BASE}/${id}`);

export const cariPendidik = (search: string) =>
  apiPage<PendidikCari>('/api/pendidik', { search, per_page: 8 });

export const lihatBerkas = (url: string) => apiOpen(url);
export const unduhBerkas = (url: string, nama: string) => apiDownload(url, nama);
export const unduhRekap = () =>
  apiDownload('/api/dasbor/pengajuan/ekspor', 'rekap-sikap-disiplin.csv', { modul: 'disiplin' });

export function laporDisiplin(v: LaporInput) {
  const fd = toFormData({
    pendidik_id: v.pendidik_id,
    jenis_pelanggaran: v.jenis_pelanggaran,
    uraian: v.uraian,
    kronologi: JSON.stringify(v.kronologi),
    pernyataan: v.pernyataan,
    bukti_awal: v.bukti_awal,
    bukti_pendukung: v.bukti_pendukung
  });
  return api<Disiplin>(BASE, { method: 'POST', body: fd });
}

export const verifikasiDisiplin = (id: string, v: VerifikasiInput) =>
  api<Disiplin>(`${BASE}/${id}/verifikasi`, { method: 'POST', body: v });

export const lengkapiDisiplin = (id: string, v: { tanggapan: string; berkas: File[] }) =>
  api<Disiplin>(`${BASE}/${id}/kelengkapan`, { method: 'POST', body: toFormData(v) });

export const simpanPemeriksaan = (id: string, v: PemeriksaanInput) =>
  api<Disiplin>(`${BASE}/${id}/pemeriksaan`, { method: 'POST', body: toFormData({ ...v }) });

export const ajukanRekomendasi = (id: string, v: RekomendasiInput) =>
  api<Disiplin>(`${BASE}/${id}/rekomendasi`, { method: 'POST', body: v });

export const tetapkanKeputusan = (id: string, v: KeputusanInput) =>
  api<Disiplin>(`${BASE}/${id}/keputusan`, { method: 'POST', body: v });

export const catatKeputusan = (id: string, v: CatatKeputusanInput) =>
  api<Disiplin>(`${BASE}/${id}/catat-keputusan`, { method: 'POST', body: toFormData({ ...v }) });

export const simpanTindakLanjut = (id: string, v: TindakLanjutInput) =>
  api<Disiplin>(`${BASE}/${id}/tindak-lanjut`, { method: 'POST', body: toFormData({ ...v }) });

export const kirimLaporanPelaksanaan = (id: string, v: { catatan: string; berkas: File }) =>
  api<Disiplin>(`${BASE}/${id}/laporan-pelaksanaan`, { method: 'POST', body: toFormData(v) });

export const tutupKasus = (id: string, catatan?: string) =>
  api<Disiplin>(`${BASE}/${id}/tutup`, { method: 'POST', body: { catatan: catatan ?? '' } });

export const bukaStatusDisiplin = (id: string, pin: string) =>
  api<Disiplin>(`${BASE}/${id}/buka-status`, { method: 'POST', body: { pin } });

export const resetPinDisiplin = (id: string) =>
  api<ResetPinResponse>(`${BASE}/${id}/reset-pin`, { method: 'POST' });
