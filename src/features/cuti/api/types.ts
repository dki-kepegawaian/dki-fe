// Bentuk JSON modul Cuti (dki-be/modules/cuti/dto/cuti_dto.go).

export type StatusCuti =
  | 'diajukan'
  | 'perlu_perbaikan'
  | 'menunggu_surat_fisik'
  | 'diproses_sudin'
  | 'disetujui'
  | 'ditolak'
  | 'dibatalkan';

export type JenisCuti =
  | 'tahunan'
  | 'besar'
  | 'sakit'
  | 'melahirkan'
  | 'alasan_penting'
  | 'di_luar_tanggungan_negara';

export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
}

export interface SekolahRingkas {
  id: string;
  npsn: string;
  nama: string;
}

export interface DokumenRingkas {
  id: string;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
  url: string;
}

export interface RiwayatCuti {
  dari_status: string;
  ke_status: string;
  oleh: string;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface Cuti {
  id: string;
  nomor: string;
  status: StatusCuti;
  jenis: JenisCuti;
  tanggal_mulai: string;
  tanggal_selesai: string;
  hari_kerja: number;
  alasan: string;
  disetujui_kepsek: boolean;
  pendidik?: PendidikRingkas;
  sekolah?: SekolahRingkas;
  berkas_permohonan?: DokumenRingkas;
  /** Cuti sakit yang belum dilampiri surat keterangan dokter. */
  tanpa_surat_dokter: boolean;
  surat_dokter?: DokumenRingkas;

  berkas_lengkap: boolean | null;
  berkas_terbaca: boolean | null;
  catatan_perbaikan: string;
  diperiksa_at: string | null;

  surat_fisik_diterima_tanggal: string | null;
  surat_fisik_penerima_nama?: string;
  nota_dinas_ada: boolean | null;
  catatan_penerimaan: string;

  nomor_surat_izin: string;
  tanggal_surat_izin: string | null;
  surat_izin?: DokumenRingkas;
  catatan_keputusan: string;
  diputuskan_at: string | null;

  riwayat?: RiwayatCuti[];
  created_at: string;
  updated_at: string;
}

export type RingkasanCuti = Partial<Record<StatusCuti, number>>;

export interface SisaTahunan {
  pendidik_id: string;
  tahun: number;
  jatah: number;
  terpakai: number;
  sisa: number;
}

export interface CutiFilter {
  page?: number;
  per_page?: number;
  /** Satu atau beberapa status dipisah koma. */
  status?: string;
  jenis?: string;
  sekolah_id?: string;
  /** YYYY-MM; cuti yang berlangsung di bulan itu. */
  bulan?: string;
  search?: string;
}

export interface AjukanCutiInput {
  pendidik_id: string;
  jenis: JenisCuti;
  tanggal_mulai: string;
  tanggal_selesai: string;
  alasan: string;
  disetujui_kepsek: boolean;
  berkas: File;
  /** Opsional, hanya cuti sakit. */
  surat_dokter?: File;
}

export interface PeriksaInput {
  berkas_lengkap: boolean;
  berkas_terbaca: boolean;
  catatan?: string;
}

export interface TerimaSuratFisikInput {
  cuti_ids: string[];
  tanggal_diterima: string;
  penerima_id?: string;
  nota_dinas_ada: boolean;
  catatan?: string;
}

export interface KeputusanInput {
  keputusan: 'disetujui' | 'ditolak';
  /** Nomor, tanggal, dan pindaian wajib untuk 'disetujui', opsional untuk 'ditolak'. */
  nomor_surat_izin?: string;
  tanggal_surat_izin?: string;
  surat_izin?: File;
  /** Alasan penolakan; wajib untuk 'ditolak'. */
  catatan?: string;
}

/** Pendidik dari GET /api/pendidik (hanya kolom yang dipakai layar Cuti). */
export interface Pendidik {
  id: string;
  sekolah_id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
  jabatan_dapodik: string;
  sekolah?: { id: string; nama: string };
}

/** Akun dari GET /api/akun (pilihan penerima surat fisik). */
export interface AkunRingkas {
  id: string;
  name: string;
  role: string;
  is_aktif: boolean;
}
