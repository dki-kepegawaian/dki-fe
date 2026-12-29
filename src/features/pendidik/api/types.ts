// Bentuk JSON dki-be modul pendidik (dto.PendidikRequest + entitas Pendidik).
import type { Sekolah } from '@/features/profil/api/types';

export type StatusKepegawaian = 'PNS' | 'PPPK' | 'PPPK_PW' | 'KKI';

export const STATUS_KEPEGAWAIAN: Record<StatusKepegawaian, string> = {
  PNS: 'PNS',
  PPPK: 'PPPK',
  PPPK_PW: 'PPPK Paruh Waktu',
  KKI: 'KKI'
};

export type KategoriPendidik = 'pendidik' | 'tendik' | 'kepala_sekolah';

export const KATEGORI_PENDIDIK: Record<KategoriPendidik, string> = {
  pendidik: 'Pendidik',
  tendik: 'Tendik',
  kepala_sekolah: 'Kepala Sekolah'
};

export const statusLabel = (s?: string) =>
  (s && STATUS_KEPEGAWAIAN[s as StatusKepegawaian]) || s || '—';

export interface PendidikPayload {
  sekolah_id: string;
  nama: string;
  nip: string | null;
  nik: string;
  nuptk: string;
  nrk: string;
  nikki: string;
  kategori: KategoriPendidik;
  status_kepegawaian: StatusKepegawaian;
  pangkat: string;
  golongan: string;
  jabatan: string;
  jabatan_dapodik: string;
  program_studi: string;
  sertifikasi: string;
  email: string;
  telepon: string;
  alamat_domisili: string;
  kota_domisili: string;
  /** YYYY-MM-DD */
  tanggal_lahir: string;
  tmt_cpns: string;
  tmt_golongan: string;
}

export interface Pendidik extends Omit<
  PendidikPayload,
  'tanggal_lahir' | 'tmt_cpns' | 'tmt_golongan'
> {
  id: string;
  tanggal_lahir: string | null;
  tmt_cpns: string | null;
  tmt_golongan: string | null;
  sekolah?: Sekolah;
  created_at: string;
  updated_at: string;
}

export interface PendidikQuery {
  page?: number;
  per_page?: number;
  search?: string;
  sekolah_id?: string;
  /** Satu atau beberapa status dipisah koma. */
  status_kepegawaian?: string;
  kategori?: string;
}

/** Item /api/dasbor/pengajuan (riwayat layanan di G02). */
export interface PengajuanItem {
  modul: string;
  modul_label: string;
  id: string;
  nomor: string;
  pegawai: string | null;
  sekolah: string;
  status: string;
  kelompok: string;
  diajukan: string;
  diperbarui: string;
  tautan: string;
}

/** Guru di data Anjab sekolah (mapel SK / riil untuk H3). */
export interface AnjabGuru {
  id: string;
  pendidik_id: string;
  mapel_sk: string;
  mapel_riil: string;
}
