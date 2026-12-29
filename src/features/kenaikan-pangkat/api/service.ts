import { api, apiPage, toFormData } from '@/lib/api';
import type {
  DaftarFilter,
  DokumenRingkas,
  KenaikanPangkat,
  KirimBKDResponse,
  MemenuhiSyaratKP,
  PendidikData,
  PenilaianBerkas,
  PengaturanKP,
  PerkiraanKP,
  RingkasanKP,
  SekolahData
} from './types';

const P = '/api/kenaikan-pangkat';

export const getDaftarKP = (f: DaftarFilter) =>
  apiPage<KenaikanPangkat>(P, {
    status: f.status,
    page: f.page,
    per_page: f.per_page,
    search: f.search,
    sekolah_id: f.sekolah_id,
    periode: f.periode
  });

export const getRingkasanKP = () => api<RingkasanKP>(`${P}/ringkasan`);
export const getPengaturanKP = () => api<PengaturanKP>(`${P}/pengaturan`);
export const ubahPengaturanKP = (body: PengaturanKP) =>
  api<PengaturanKP>(`${P}/pengaturan`, { method: 'PUT', body });
export const getMemenuhiSyaratKP = () => api<MemenuhiSyaratKP[]>(`${P}/memenuhi-syarat`);
export const getPerkiraanKP = (pendidikId: string) =>
  api<PerkiraanKP>(`${P}/perkiraan`, { query: { pendidik_id: pendidikId } });
export const getDetailKP = (id: string) => api<KenaikanPangkat>(`${P}/${id}`);

export const unggahBerkasKP = (file: File) =>
  api<DokumenRingkas>(`${P}/berkas`, { method: 'POST', body: toFormData({ berkas: file }) });

export const ajukanKP = (body: {
  pendidik_id: string;
  berkas: Record<string, string>;
  isian: Record<string, string>;
}) => api<KenaikanPangkat>(P, { method: 'POST', body });

export const perbaikiKP = (
  id: string,
  body: { berkas: Record<string, string>; isian?: Record<string, string> }
) => api<KenaikanPangkat>(`${P}/${id}/perbaikan`, { method: 'POST', body });

export const batalkanKP = (id: string, alasan: string) =>
  api<KenaikanPangkat>(`${P}/${id}/batalkan`, { method: 'POST', body: { alasan } });

export const tolakBkdKP = (id: string, alasan: string) =>
  api<KenaikanPangkat>(`${P}/${id}/tolak-bkd`, { method: 'POST', body: { alasan } });

export const verifikasiKP = (id: string, penilaian: PenilaianBerkas[]) =>
  api<KenaikanPangkat>(`${P}/${id}/verifikasi`, { method: 'POST', body: { penilaian } });

export const kirimBKD = (v: {
  ids: string[];
  nomor_surat_pengantar: string;
  tanggal_kirim: string;
  bukti?: File | null;
}) => api<KirimBKDResponse>(`${P}/kirim-bkd`, { method: 'POST', body: toFormData(v) });

export const unggahSKKP = (
  id: string,
  v: { nomor_sk: string; tanggal_sk: string; tmt_pangkat: string; sk: File }
) => api<KenaikanPangkat>(`${P}/${id}/sk`, { method: 'POST', body: toFormData(v) });

export const getPendidik = (id: string) => api<PendidikData>(`/api/pendidik/${id}`);
export const getSekolah = (id: string) => api<SekolahData>(`/api/sekolah/${id}`);
