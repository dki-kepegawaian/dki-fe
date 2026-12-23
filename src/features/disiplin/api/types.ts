// Bentuk JSON dari dki-be/modules/disiplin/dto (DisiplinResponse, RingkasanResponse).

export type DisiplinStatus =
  | 'registrasi'
  | 'perlu_kelengkapan'
  | 'pemeriksaan'
  | 'menunggu_keputusan'
  | 'sanksi_ditetapkan'
  | 'tindak_lanjut'
  | 'selesai'
  | 'tidak_dilanjutkan'
  | 'terkunci';

export type Tingkat = 'ringan' | 'sedang' | 'berat';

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

export interface Kontak {
  nama: string;
  email?: string;
}

export type JenisBerkas =
  | 'bukti_awal'
  | 'bukti_pendukung'
  | 'kelengkapan'
  | 'bap'
  | 'tanggapan_pegawai'
  | 'bukti_tambahan'
  | 'salinan_keputusan'
  | 'bukti_penyampaian'
  | 'laporan_pelaksanaan'
  | (string & {});

export interface Berkas {
  id: string;
  jenis: JenisBerkas;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
  url: string;
  created_at: string;
}

export interface Kronologi {
  tanggal: string;
  kejadian: string;
}

export interface Verifikasi {
  keputusan: 'layak' | 'perlu_kelengkapan' | 'tidak_layak';
  catatan: string;
  batas_kelengkapan: string | null;
  identitas_sesuai?: boolean;
  kronologi_jelas?: boolean;
  bukti_memadai?: boolean;
  dalam_kewenangan?: boolean;
  oleh?: Kontak;
  at: string | null;
}

export interface Pemeriksaan {
  nomor_surat_panggilan: string;
  waktu_pemeriksaan: string | null;
  ringkasan_pemeriksaan: string;
}

export interface Rekomendasi {
  ringkasan_fakta: string;
  dugaan_terbukti: string;
  dasar_hukum: string;
  tingkat: Tingkat;
  jenis_hukuman: string;
  jenis_hukuman_label: string;
  justifikasi: string;
  oleh?: Kontak;
  at: string | null;
}

export interface KeputusanPimpinan {
  keputusan: 'setujui' | 'ubah' | 'kembalikan';
  catatan: string;
  oleh?: Kontak;
  at: string | null;
}

export interface Hukuman {
  tingkat: Tingkat;
  jenis_hukuman: string;
  jenis_hukuman_label: string;
  nomor_keputusan: string;
  tanggal_keputusan: string | null;
  masa_mulai: string | null;
  masa_selesai: string | null;
}

export interface TindakLanjut {
  tanggal_diterima_pegawai: string | null;
  dicatat_idis: boolean;
  idis_oleh?: Kontak;
  idis_at: string | null;
  upaya_administratif: '' | 'tidak_ada' | 'ada';
  catatan_upaya: string;
  ditutup_at: string | null;
}

export interface RiwayatHukuman {
  id: string;
  nomor: string;
  tingkat: Tingkat;
  jenis_hukuman_label: string;
  tanggal_keputusan: string | null;
}

export interface Riwayat {
  dari_status: string;
  ke_status: DisiplinStatus;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface Disiplin {
  id: string;
  nomor: string;
  status: DisiplinStatus;
  tahap: string;
  terkunci?: boolean;
  pin?: string;
  tenggat: string | null;
  jenis_pelanggaran: string;
  jenis_pelanggaran_label: string;
  uraian?: string;
  kronologi?: Kronologi[];
  /** Tidak dikirim di daftar untuk pimpinan (B1). */
  pendidik?: PendidikRingkas;
  sekolah?: SekolahRingkas;
  pelapor?: Kontak;
  berkas?: Berkas[];
  verifikasi?: Verifikasi;
  tanggapan_sekolah?: string;
  dilengkapi_at?: string;
  pemeriksaan?: Pemeriksaan;
  rekomendasi?: Rekomendasi;
  keputusan_pimpinan?: KeputusanPimpinan;
  hukuman?: Hukuman;
  tindak_lanjut?: TindakLanjut;
  catatan_pelaksanaan?: string;
  pelaksanaan_at?: string;
  petugas_sudin?: Kontak;
  riwayat_hukuman?: RiwayatHukuman[];
  riwayat?: Riwayat[];
  created_at: string;
  updated_at: string;
}

export interface ResetPinResponse {
  id: string;
  nomor: string;
  pin: string;
}

export interface DisiplinRingkasan {
  per_status: Partial<Record<DisiplinStatus, number>>;
  perlu_tindakan: number;
  menunggu_keputusan: number;
  /** Tenggat hari ini sampai 5 hari kerja lagi. */
  tenggat_dekat: string[];
  tenggat_lewat: string[];
  /** Bagian dari tenggat_lewat yang lewat lebih dari 5 hari kerja. */
  tenggat_lewat_5: string[];
}

export interface DisiplinFilter {
  status?: string;
  /** dekat | lewat | lewat_5 */
  tenggat?: string;
  search?: string;
  tahun?: number;
  page?: number;
  per_page?: number;
}

/** Pendidik dari GET /api/pendidik (field yang dipakai DS1). */
export interface PendidikCari {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
}

export interface LaporInput {
  pendidik_id: string;
  jenis_pelanggaran: string;
  uraian: string;
  kronologi: Kronologi[];
  pernyataan: boolean;
  bukti_awal: File;
  bukti_pendukung: File[];
}

export interface VerifikasiInput {
  keputusan: Verifikasi['keputusan'];
  identitas_sesuai: boolean;
  kronologi_jelas: boolean;
  bukti_memadai: boolean;
  dalam_kewenangan: boolean;
  catatan?: string;
  batas_kelengkapan?: string;
}

export interface PemeriksaanInput {
  nomor_surat_panggilan: string;
  waktu_pemeriksaan: string;
  ringkasan_pemeriksaan?: string;
  bap?: File | null;
  tanggapan_pegawai?: File | null;
  bukti_tambahan?: File | null;
}

export interface RekomendasiInput {
  ringkasan_fakta: string;
  dugaan_terbukti: string;
  dasar_hukum: string;
  tingkat: Tingkat;
  jenis_hukuman: string;
  justifikasi: string;
}

export interface KeputusanInput {
  keputusan: KeputusanPimpinan['keputusan'];
  tingkat?: Tingkat;
  jenis_hukuman?: string;
  catatan?: string;
}

export interface CatatKeputusanInput {
  nomor_keputusan: string;
  tanggal_keputusan: string;
  masa_mulai?: string;
  salinan_keputusan: File;
}

export interface TindakLanjutInput {
  tanggal_diterima_pegawai?: string;
  bukti_penyampaian?: File | null;
  dicatat_idis?: boolean;
  upaya_administratif?: 'tidak_ada' | 'ada';
  catatan_upaya?: string;
}
