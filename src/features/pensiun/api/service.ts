import { api, apiPage, toFormData } from '@/lib/api';
import type {
  AjukanBody,
  Dokumen,
  JenisBerkas,
  KirimBkdBody,
  PendidikCari,
  Penilaian,
  Pensiun,
  PensiunFilter,
  Perkiraan,
  RingkasanPensiun,
  SkBody,
  StatusNikah
} from './types';

const P = '/api/pensiun';

export const getPensiunList = (f: PensiunFilter) =>
  apiPage<Pensiun>(P, {
    status: f.status,
    search: f.search,
    page: f.page,
    per_page: f.per_page
  });

export const getPensiun = (id: string) => api<Pensiun>(`${P}/${id}`);

export const getRingkasanPensiun = () => api<RingkasanPensiun>(`${P}/ringkasan`);

export const getPersyaratan = (statusNikah: StatusNikah) =>
  api<JenisBerkas[]>(`${P}/persyaratan`, { query: { status_nikah: statusNikah } });

export const getPerkiraan = (pendidikId: string) =>
  api<Perkiraan>(`${P}/perkiraan`, { query: { pendidik_id: pendidikId } });

/** Cari guru di sekolah operator (nama atau awalan NIP). */
export const cariPendidik = async (search: string) =>
  (await apiPage<PendidikCari>('/api/pendidik', { search, per_page: 5 })).data;

export const unggahBerkas = (file: File) =>
  api<Dokumen>(`${P}/berkas`, {
    method: 'POST',
    body: toFormData({ berkas: file })
  });

export const ajukanPensiun = (body: AjukanBody) => api<Pensiun>(P, { method: 'POST', body });

export const perbaikiPensiun = (id: string, berkas: Record<string, string>) =>
  api<Pensiun>(`${P}/${id}/perbaikan`, { method: 'POST', body: { berkas } });

export const batalkanPensiun = (id: string, alasan: string) =>
  api<Pensiun>(`${P}/${id}/batalkan`, { method: 'POST', body: { alasan } });

export const verifikasiPensiun = (id: string, penilaian: Penilaian[]) =>
  api<Pensiun>(`${P}/${id}/verifikasi`, {
    method: 'POST',
    body: { penilaian }
  });

export const kirimBkd = (id: string, b: KirimBkdBody) =>
  api<Pensiun>(`${P}/${id}/kirim-bkd`, {
    method: 'POST',
    body: toFormData({
      nomor_surat_pengantar: b.nomor_surat_pengantar,
      tanggal_kirim: b.tanggal_kirim,
      cara_kirim: b.cara_kirim,
      catatan: b.catatan,
      bukti: b.bukti
    })
  });

export const simpanSk = (id: string, b: SkBody) =>
  api<Pensiun>(`${P}/${id}/sk`, {
    method: 'POST',
    body: toFormData({
      nomor_sk: b.nomor_sk,
      tanggal_sk: b.tanggal_sk,
      tmt_pensiun: b.tmt_pensiun || undefined,
      sk: b.sk
    })
  });
