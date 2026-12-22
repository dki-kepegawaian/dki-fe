import { api, apiDownload, apiPage, toFormData } from '@/lib/api';
import type {
  AcuanJP,
  AnjabSekolah,
  ImporHasil,
  Kelompok,
  Monitoring,
  PendidikRingkas,
  Periode,
  PeriodePayload,
  Rombel,
  SekolahFilter
} from './types';

const P = '/api/anjab/periode';
const S = '/api/anjab/sekolah';

/* ---------------------------------------------------------------- Periode (A1–A3, A6) */

export const getAcuanJP = () => api<AcuanJP>('/api/anjab/acuan-jp');
export const getPeriodeList = () => apiPage<Periode>(P, { per_page: 50 });
export const getPeriode = (id: string) => api<Periode>(`${P}/${id}`);
export const createPeriode = (body: PeriodePayload) => api<Periode>(P, { method: 'POST', body });
export const updatePeriode = (id: string, body: PeriodePayload) =>
  api<Periode>(`${P}/${id}`, { method: 'PUT', body });

export const downloadTemplat = (id: string, tahun: string) =>
  apiDownload(`${P}/${id}/templat`, `templat_anjab_${tahun.replace('/', '-')}.xlsx`);

export const imporMaster = (id: string, berkas: File, simpan: boolean) =>
  api<ImporHasil>(`${P}/${id}/impor`, {
    method: 'POST',
    body: toFormData({ berkas, simpan: simpan ? 'true' : undefined })
  });

export const bukaPembaruan = (id: string) => api<Periode>(`${P}/${id}/buka`, { method: 'POST' });
export const perpanjangTenggat = (id: string, tanggal_tutup: string) =>
  api<Periode>(`${P}/${id}/tenggat`, {
    method: 'PUT',
    body: { tanggal_tutup }
  });
export const kirimPengingat = (id: string) =>
  api<{ jumlah_sekolah: number }>(`${P}/${id}/pengingat`, { method: 'POST' });

export const getMonitoring = (id: string) => api<Monitoring>(`${P}/${id}/monitoring`);
export const downloadMonitoringExcel = (id: string, tahun: string) =>
  apiDownload(`${P}/${id}/monitoring/excel`, `rekap_anjab_${tahun.replace('/', '-')}.xlsx`);
export const downloadLaporanPdf = (id: string, tahun: string) =>
  apiDownload(`${P}/${id}/monitoring/pdf`, `laporan_anjab_${tahun.replace('/', '-')}.pdf`);

/* ---------------------------------------------------------------- Sekolah (A3–A5) */

export const getSekolahList = (f: SekolahFilter) =>
  apiPage<AnjabSekolah>(S, { ...f, per_page: f.per_page ?? 10 });

/** Semua sekolah satu periode (untuk opsi kecamatan dan unduh rekap). */
export async function getSekolahSemua(periodeId: string): Promise<AnjabSekolah[]> {
  const out: AnjabSekolah[] = [];
  for (let page = 1; ; page++) {
    const res = await apiPage<AnjabSekolah>(S, {
      periode_id: periodeId,
      page,
      per_page: 1000
    });
    out.push(...res.data);
    if (page >= res.pagination.max_page) break;
  }
  return out;
}

export const getSekolah = (id: string) => api<AnjabSekolah>(`${S}/${id}`);
export const updateRombel = (id: string, rombel: Rombel[]) =>
  api<AnjabSekolah>(`${S}/${id}/rombel`, { method: 'PUT', body: { rombel } });
export const updateKelompok = (id: string, kelompok: Kelompok[]) =>
  api<AnjabSekolah>(`${S}/${id}/kelompok`, { method: 'PUT', body: { kelompok } });
export const tambahGuru = (
  id: string,
  body: {
    pendidik_id: string;
    mapel_sk: string;
    mapel_riil?: string;
    jp_riil?: number;
  }
) => api<AnjabSekolah>(`${S}/${id}/guru`, { method: 'POST', body });
export const ubahGuru = (
  id: string,
  guruId: string,
  body: { mapel_riil: string; jp_riil: number }
) => api<AnjabSekolah>(`${S}/${id}/guru/${guruId}`, { method: 'PUT', body });
export const hapusGuru = (id: string, guruId: string) =>
  api<AnjabSekolah>(`${S}/${id}/guru/${guruId}`, { method: 'DELETE' });
export const kirimPembaruan = (id: string) =>
  api<AnjabSekolah>(`${S}/${id}/kirim`, { method: 'POST' });
export const tinjauSekolah = (
  id: string,
  body: { keputusan: 'ditetapkan' | 'dikembalikan'; catatan?: string }
) => api<AnjabSekolah>(`${S}/${id}/tinjau`, { method: 'POST', body });

/* ---------------------------------------------------------------- Pendidik sekolah (Tambah guru) */

export const cariPendidik = (sekolahId: string, search: string) =>
  apiPage<PendidikRingkas>('/api/pendidik', {
    sekolah_id: sekolahId,
    search,
    per_page: 20
  });
